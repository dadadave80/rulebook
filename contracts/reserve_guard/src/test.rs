extern crate std;

use super::*;
use case_freeze::{CaseFreeze, CaseFreezeClient, Policy};
use ed25519_dalek::{Signer, SigningKey};
use rand::{rngs::StdRng, Rng, SeedableRng};
use soroban_sdk::{
    testutils::{
        Address as _, AuthorizedFunction, AuthorizedInvocation, Events as _, IssuerFlags,
        Ledger as _,
    },
    token::{StellarAssetClient, TokenClient},
    vec, IntoVal, Map, Symbol, Val,
};

const NOW: u64 = 1_700_000_000;
const MAX_AGE: u64 = 30;

fn account(env: &Env, n: u8) -> Address {
    Address::from_payload(
        env,
        AddressPayload::AccountIdPublicKeyEd25519(BytesN::from_array(env, &[n; 32])),
    )
}

fn contract_address(env: &Env, n: u8) -> Address {
    Address::from_payload(
        env,
        AddressPayload::ContractIdHash(BytesN::from_array(env, &[n; 32])),
    )
}

struct Setup {
    env: Env,
    guard: ReserveGuardClient<'static>,
    token: TokenClient<'static>,
    case: CaseFreezeClient<'static>,
    holder: Address,
    minter: Address,
    signer: SigningKey,
}

impl Setup {
    fn new(bps: Option<u32>) -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(NOW);
        let asset = env.register_stellar_asset_contract_v2(Address::generate(&env));
        for flag in [
            IssuerFlags::RequiredFlag,
            IssuerFlags::RevocableFlag,
            IssuerFlags::ClawbackEnabledFlag,
        ] {
            asset.issuer().set_flag(flag);
        }
        let governor = account(&env, 1);
        let minter = account(&env, 2);
        let guard_id = Address::generate(&env);
        let hash = BytesN::from_array(&env, &[0x11; 32]);
        let case_id = env.register(
            CaseFreeze,
            (
                &governor,
                asset.address(),
                None::<Address>,
                Some(&guard_id),
                &hash,
                Policy {
                    freeze: None,
                    unfreeze: None,
                    clawback: None,
                    unfreeze_hold_authorities: None,
                    clawback_requires_hold: None,
                },
            ),
        );
        let case = CaseFreezeClient::new(&env, &case_id);
        let signer = SigningKey::from_bytes(&[7; 32]);
        let key = BytesN::from_array(&env, signer.verifying_key().as_bytes());
        env.register_at(
            &guard_id,
            ReserveGuard,
            (
                &governor,
                &minter,
                &case_id,
                asset.address(),
                &hash,
                bps,
                MAX_AGE,
                Some(key),
            ),
        );
        let guard = ReserveGuardClient::new(&env, &guard_id);
        let token = TokenClient::new(&env, &asset.address());
        StellarAssetClient::new(&env, &asset.address()).set_admin(&case_id);
        let officer = account(&env, 3);
        let holder = Address::generate(&env);
        case.set_officer(&officer, &true);
        case.authorize(&officer, &holder);
        Self {
            env,
            guard,
            token,
            case,
            holder,
            minter,
            signer,
        }
    }
    fn signature(&self, amount: i128, observed_at: u64) -> BytesN<64> {
        let bytes = self.guard.reserve_message(&amount, &observed_at);
        BytesN::from_array(
            &self.env,
            &self
                .signer
                .sign(&bytes.iter().collect::<std::vec::Vec<_>>())
                .to_bytes(),
        )
    }
    fn attest(&self, amount: i128, observed_at: u64) {
        self.guard
            .attest_reserves(&amount, &observed_at, &self.signature(amount, observed_at))
    }
    fn assert_totals(&self, issued: i128, balance: i128) {
        assert_eq!(self.guard.issued_upper(), issued);
        assert_eq!(self.token.balance(&self.holder), balance);
    }
}

#[test]
fn signature_bytes_match_approved_vector() {
    let env = Env::default();
    let key = BytesN::from_array(&env, &[1; 32]);
    let id = contract_address(&env, 0xe6);
    env.register_at(
        &id,
        ReserveGuard,
        (
            account(&env, 1),
            account(&env, 2),
            Address::generate(&env),
            contract_address(&env, 0xaa),
            &key,
            Some(1u32),
            1u64,
            Some(&key),
        ),
    );
    let bytes = ReserveGuardClient::new(&env, &id).reserve_message(&123456789, &NOW);
    assert_eq!(bytes.len(), 188);
    let hex: std::string::String = env
        .crypto()
        .sha256(&bytes)
        .to_array()
        .iter()
        .map(|b| std::format!("{b:02x}"))
        .collect();
    assert_eq!(
        hex,
        "450ece86ba717dd75d3e805ee6f83dc4d73810aa599b55ac6cc13b58a45e478d"
    );
}

#[test]
fn ghana_records_reports_and_blocks_all_issuance() {
    let gh: serde_json::Value =
        serde_json::from_str(include_str!("../../../rules/gh.json")).unwrap();
    let value = gh.pointer("/min_reserve_bps/value").unwrap();
    assert!(value.is_null());
    let s = Setup::new(serde_json::from_value(value.clone()).unwrap());
    assert_eq!(s.guard.try_mint(&s.holder, &1), Err(Ok(Error::RulePending)));
    s.attest(i128::MAX, NOW);
    assert_eq!(s.guard.get_reserves().unwrap().amount, i128::MAX);
    assert_eq!(s.guard.try_mint(&s.holder, &1), Err(Ok(Error::RulePending)));
    s.assert_totals(0, 0);
}

#[test]
fn requires_minter_auth_and_uses_actual_case_and_sac() {
    let s = Setup::new(Some(10_000));
    let env = &s.env;
    assert_eq!(
        s.guard.try_mint(&s.holder, &1),
        Err(Ok(Error::MissingReport))
    );
    s.attest(15, NOW);
    for amount in [-1, 0] {
        assert_eq!(
            s.guard.try_mint(&s.holder, &amount),
            Err(Ok(Error::InvalidAmount))
        );
    }
    env.mock_auths(&[]);
    assert!(s.guard.try_mint(&s.holder, &15).is_err());
    assert!(s.case.try_mint_from_guard(&s.holder, &15).is_err());
    s.assert_totals(0, 0);
    env.mock_all_auths();
    s.guard.mint(&s.holder, &15);
    assert_eq!(
        env.auths(),
        std::vec![(
            s.minter.clone(),
            AuthorizedInvocation {
                function: AuthorizedFunction::Contract((
                    s.guard.address.clone(),
                    symbol_short!("mint"),
                    (s.holder.clone(), 15i128).into_val(env)
                )),
                sub_invocations: std::vec![],
            }
        )]
    );
    let topics: soroban_sdk::Vec<Val> = (symbol_short!("minted"), s.holder.clone()).into_val(env);
    let mut data: Map<Symbol, Val> = Map::new(env);
    data.set(symbol_short!("amount"), 15i128.into_val(env));
    data.set(Symbol::new(env, "issued_upper"), 15i128.into_val(env));
    data.set(Symbol::new(env, "observed_at"), NOW.into_val(env));
    assert_eq!(
        env.events().all().filter_by_contract(&s.guard.address),
        vec![env, (s.guard.address.clone(), topics, data.into_val(env))]
    );
    s.assert_totals(15, 15);
    env.mock_all_auths();
    s.token.burn(&s.holder, &1);
    s.assert_totals(15, 14);
    assert_eq!(
        s.guard.try_mint(&s.holder, &1),
        Err(Ok(Error::InsufficientReserves))
    );
    env.ledger().set_timestamp(NOW + 1);
    s.attest(100, NOW + 1);
    assert!(s.guard.try_mint(&Address::generate(env), &5).is_err());
    s.assert_totals(15, 14);
}

#[test]
fn exact_coverage_fractional_boundaries_and_large_products() {
    let s = Setup::new(Some(10_001));
    s.attest(10_000, NOW);
    s.guard.mint(&s.holder, &9_999);
    assert_eq!(
        s.guard.try_mint(&s.holder, &1),
        Err(Ok(Error::InsufficientReserves))
    );
    s.env.ledger().set_timestamp(NOW + 1);
    s.attest(10_001, NOW + 1);
    s.guard.mint(&s.holder, &1);
    s.assert_totals(10_000, 10_000);

    let s = Setup::new(Some(10_000));
    s.attest(i128::MAX, NOW);
    s.guard.mint(&s.holder, &i128::MAX);
    assert_eq!(
        s.guard.try_mint(&s.holder, &1),
        Err(Ok(Error::ArithmeticOverflow))
    );
    s.assert_totals(i128::MAX, i128::MAX);

    let s = Setup::new(Some(u32::MAX));
    s.attest(i128::MAX, NOW);
    assert_eq!(
        s.guard.try_mint(&s.holder, &i128::MAX),
        Err(Ok(Error::InsufficientReserves))
    );
    s.assert_totals(0, 0);
}

#[test]
fn reporting_requires_monotonic_fresh_observations_and_correct_signature() {
    let s = Setup::new(Some(10_000));
    for observed_at in [NOW - MAX_AGE - 1, NOW + 1] {
        assert_eq!(
            s.guard
                .try_attest_reserves(&1, &observed_at, &s.signature(1, observed_at)),
            Err(Ok(Error::InvalidObservationTime))
        );
    }
    assert_eq!(
        s.guard
            .try_attest_reserves(&-1, &NOW, &s.signature(-1, NOW)),
        Err(Ok(Error::InvalidAmount))
    );
    let sig = s.signature(10, NOW);
    assert!(s.guard.try_attest_reserves(&11, &NOW, &sig).is_err());
    assert!(s.guard.try_attest_reserves(&10, &(NOW - 1), &sig).is_err());
    assert!(s.guard.get_reserves().is_none());
    s.attest(8, NOW - MAX_AGE);
    s.guard.mint(&s.holder, &1);
    s.env.ledger().set_timestamp(NOW + 1);
    assert_eq!(s.guard.try_mint(&s.holder, &1), Err(Ok(Error::StaleReport)));
    s.attest(10, NOW);
    for older in [NOW - 1, NOW] {
        assert_eq!(
            s.guard
                .try_attest_reserves(&11, &older, &s.signature(11, older)),
            Err(Ok(Error::ReportNotNewer))
        );
    }
    s.attest(0, NOW + 1);
    assert_eq!(s.guard.get_reserves().unwrap().amount, 0);
    assert_eq!(
        s.guard.try_mint(&s.holder, &1),
        Err(Ok(Error::InsufficientReserves))
    );
    s.assert_totals(1, 1);
}

#[test]
fn custodians_rotate_with_new_epochs_and_retained_history() {
    let s = Setup::new(Some(10_000));
    let key = s.guard.get_custodian().1.unwrap();
    s.attest(10, NOW);
    let old = s.guard.get_reserves();
    s.env.ledger().set_timestamp(NOW + 1);
    let sig = s.signature(20, NOW + 1);
    s.env.mock_auths(&[]);
    assert!(s.guard.try_set_custodian(&None).is_err());
    s.env.mock_all_auths();
    s.guard.set_custodian(&None);
    assert_eq!(s.guard.get_custodian(), (2, None));
    assert_eq!(
        s.guard.try_reserve_message(&20, &(NOW + 1)),
        Err(Ok(Error::CustodianRevoked))
    );
    assert_eq!(
        s.guard.try_attest_reserves(&20, &(NOW + 1), &sig),
        Err(Ok(Error::CustodianRevoked))
    );
    assert_eq!(
        s.guard.try_mint(&s.holder, &1),
        Err(Ok(Error::CustodianRevoked))
    );
    s.guard.set_custodian(&Some(key.clone()));
    assert_eq!(s.guard.get_custodian(), (3, Some(key)));
    assert_eq!(
        s.guard.try_mint(&s.holder, &1),
        Err(Ok(Error::MissingReport))
    );
    assert!(s.guard.try_attest_reserves(&20, &(NOW + 1), &sig).is_err());
    assert_eq!(s.guard.get_reserves(), old);
    assert_eq!(
        s.guard
            .try_attest_reserves(&20, &NOW, &s.signature(20, NOW)),
        Err(Ok(Error::ReportNotNewer))
    );
    s.attest(20, NOW + 1);
    s.guard.mint(&s.holder, &20);
    s.assert_totals(20, 20);
}

#[test]
fn upgrade_requires_governor_hash_and_delay_and_retains_supply_and_report() {
    let s = Setup::new(Some(10_000));
    s.attest(18, NOW);
    s.guard.mint(&s.holder, &15);
    let state = (
        s.guard.policy_hash(),
        s.guard.get_custodian(),
        s.guard.get_reserves(),
    );
    let wasm = s.env.upload(ReserveGuard);
    let unknown = BytesN::from_array(&s.env, &[0xcd; 32]);
    s.env.mock_auths(&[]);
    assert!(s.guard.try_schedule_upgrade(&wasm).is_err());
    s.env.mock_all_auths();
    assert!(s.guard.try_schedule_upgrade(&unknown).is_err());
    assert!(s.guard.pending_upgrade().is_none());
    s.guard.schedule_upgrade(&wasm);
    assert_eq!(
        s.guard.try_schedule_upgrade(&wasm),
        Err(Ok(Error::UpgradePending))
    );
    assert_eq!(
        s.guard.try_execute_upgrade(&unknown),
        Err(Ok(Error::UpgradeNotFound))
    );
    assert_eq!(
        s.guard.try_cancel_upgrade(&unknown),
        Err(Ok(Error::UpgradeNotFound))
    );
    s.env.mock_auths(&[]);
    assert!(s.guard.try_cancel_upgrade(&wasm).is_err());
    s.env.mock_all_auths();
    s.guard.cancel_upgrade(&wasm);
    assert_eq!(
        s.guard.try_execute_upgrade(&wasm),
        Err(Ok(Error::UpgradeNotFound))
    );
    s.guard.schedule_upgrade(&wasm);
    assert_eq!(
        s.guard.pending_upgrade().unwrap().execute_after,
        NOW + UPGRADE_DELAY
    );
    s.env.ledger().set_timestamp(NOW + UPGRADE_DELAY - 1);
    assert_eq!(
        s.guard.try_execute_upgrade(&wasm),
        Err(Ok(Error::UpgradeTooEarly))
    );
    s.env.ledger().set_timestamp(NOW + UPGRADE_DELAY);
    s.env.mock_auths(&[]);
    s.guard.execute_upgrade(&wasm);
    assert_eq!(
        s.guard.try_execute_upgrade(&wasm),
        Err(Ok(Error::UpgradeNotFound))
    );
    assert_eq!(
        state,
        (
            s.guard.policy_hash(),
            s.guard.get_custodian(),
            s.guard.get_reserves()
        )
    );
    s.assert_totals(15, 15);
    s.env.mock_all_auths();
    assert_eq!(s.guard.try_mint(&s.holder, &1), Err(Ok(Error::StaleReport)));
    s.attest(18, NOW + UPGRADE_DELAY);
    s.guard.mint(&s.holder, &3);
    s.assert_totals(18, 18);
}

#[test]
fn random_histories_match_independent_issuance_model() {
    let mut rng = StdRng::seed_from_u64(0x52_42_52_45_53);
    let mut covered_mints = 0;
    let mut rejected_mints = 0;
    let mut adverse_reports = 0;
    for _ in 0..48 {
        let bps = rng.gen_range(1..=25_000u32);
        let s = Setup::new(Some(bps));
        let mut now = NOW;
        let mut issued = 0i128;
        let mut balance = 0i128;
        let mut report = None;
        for _ in 0..48 {
            now += rng.gen_range(1..=12);
            s.env.ledger().set_timestamp(now);
            match rng.gen_range(0..8) {
                0..=2 => {
                    let reserves = rng.gen_range(0..=500i128);
                    s.attest(reserves, now);
                    report = Some((reserves, now));
                    if reserves * 10_000 < issued * i128::from(bps) {
                        adverse_reports += 1;
                    }
                }
                3 if balance > 0 => {
                    let amount = rng.gen_range(1..=balance);
                    s.token.burn(&s.holder, &amount);
                    balance -= amount;
                }
                4 => {
                    let key = s.guard.get_custodian().1;
                    s.guard.set_custodian(&key);
                    report = None;
                }
                _ => {
                    let amount = rng.gen_range(1..=35i128);
                    let post = issued + amount;
                    let required = (post * i128::from(bps) + 9_999) / 10_000;
                    let expected = match report {
                        None => Err(Ok(Error::MissingReport)),
                        Some((_, at)) if now - at > MAX_AGE => Err(Ok(Error::StaleReport)),
                        Some((reserves, _)) if reserves < required => {
                            Err(Ok(Error::InsufficientReserves))
                        }
                        Some((reserves, _)) => {
                            assert!(reserves * 10_000 >= post * i128::from(bps));
                            Ok(Ok(()))
                        }
                    };
                    let result = s.guard.try_mint(&s.holder, &amount);
                    assert_eq!(result, expected);
                    if result.is_ok() {
                        issued = post;
                        balance += amount;
                        covered_mints += 1;
                    } else {
                        rejected_mints += 1;
                    }
                }
            }
            s.assert_totals(issued, balance);
        }
    }
    assert!(covered_mints > 0 && rejected_mints > 0 && adverse_reports > 0);
}

#[test]
fn configuration_separates_roles_and_requires_positive_limits() {
    let env = Env::default();
    let admin = account(&env, 1);
    let minter = account(&env, 2);
    let case = Address::generate(&env);
    let token = Address::generate(&env);
    let id = env.register(
        ReserveGuard,
        (
            &admin,
            &minter,
            &case,
            &token,
            BytesN::from_array(&env, &[1; 32]),
            Some(1u32),
            1u64,
            None::<Key>,
        ),
    );
    let guard = ReserveGuardClient::new(&env, &id);
    assert_eq!(guard.get_custodian(), (0, None));
    assert_eq!(
        guard.try_reserve_message(&1, &NOW),
        Err(Ok(Error::CustodianRevoked))
    );
    env.mock_all_auths();
    let key = BytesN::from_array(&env, &[2; 32]);
    guard.set_custodian(&Some(key.clone()));
    assert_eq!(guard.get_custodian(), (1, Some(key.clone())));
    for (minter_arg, case_arg, ratio, max_age) in [
        (&minter, &case, Some(0), 1),
        (&minter, &case, Some(1), 0),
        (&admin, &case, Some(1), 1),
        (&minter, &token, Some(1), 1),
        (&minter, &id, Some(1), 1),
    ] {
        assert_eq!(
            env.as_contract(&id, || ReserveGuard::__constructor(
                env.clone(),
                admin.clone(),
                minter_arg.clone(),
                case_arg.clone(),
                token.clone(),
                key.clone(),
                ratio,
                max_age,
                None
            )),
            Err(Error::InvalidConfig)
        );
    }
}

#[test]
fn signatures_bind_network_guard_and_asset() {
    let s = Setup::new(Some(10_000));
    let e = &s.env;
    let msg = s.guard.reserve_message(&20, &NOW);
    let sig = s.signature(20, NOW);
    e.ledger().set_network_id([0xfa; 32]);
    assert_ne!(s.guard.reserve_message(&20, &NOW), msg);
    assert!(s.guard.try_attest_reserves(&20, &NOW, &sig).is_err());
    e.ledger().set_network_id([0; 32]);
    for token in [s.token.address.clone(), Address::generate(e)] {
        let id = e.register(
            ReserveGuard,
            (
                account(e, 1),
                account(e, 2),
                s.case.address.clone(),
                token,
                s.guard.policy_hash(),
                Some(10_000u32),
                MAX_AGE,
                s.guard.get_custodian().1,
            ),
        );
        let guard = ReserveGuardClient::new(e, &id);
        assert_ne!(guard.reserve_message(&20, &NOW), msg);
        assert!(guard.try_attest_reserves(&20, &NOW, &sig).is_err());
        assert!(guard.get_reserves().is_none());
    }
    s.guard.attest_reserves(&20, &NOW, &sig);
}

#[test]
fn audit_reads_renew_the_issuance_counter_and_report_together() {
    use soroban_sdk::testutils::storage::Instance;
    let s = Setup::new(Some(10_000));
    s.attest(25, NOW);
    s.guard.mint(&s.holder, &20);
    let ledger = s.env.ledger();
    for check_report in [true, false] {
        ledger.set_sequence_number(ledger.sequence() + 23 * DAY + 1);
        if check_report {
            assert_eq!(s.guard.get_reserves().unwrap().amount, 25);
        } else {
            assert_eq!(s.guard.issued_upper(), 20);
        }
        s.env.as_contract(&s.guard.address, || {
            assert_eq!(s.env.storage().instance().get_ttl(), 30 * DAY)
        });
    }
}

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events as _, IssuerFlags, Ledger as _, MockAuth, MockAuthInvoke},
    vec, Map,
};

struct Fixture {
    env: Env,
    cf: CaseFreezeClient<'static>,
    asset: StellarAssetClient<'static>,
    balances: TokenClient<'static>,
    admin: Address,
    officer: Address,
    holder: Address,
    other: Address,
    escrow: Address,
    guard: Address,
}

fn sym(env: &Env, s: &str) -> Symbol {
    Symbol::new(env, s)
}
fn hash(env: &Env, n: u8) -> BytesN<32> {
    BytesN::from_array(env, &[n; 32])
}
fn account(env: &Env, n: u8) -> Address {
    Address::from_payload(env, AddressPayload::AccountIdPublicKeyEd25519(hash(env, n)))
}

fn mock_policy(env: &Env) -> Policy {
    let a = sym(env, "MockHold");
    let b = sym(env, "MockRelease");
    let c = sym(env, "OtherHold");
    let list = vec![env, a.clone(), c.clone()];
    let mut release = Map::new(env);
    release.set(b.clone(), vec![env, a]);
    Policy {
        freeze: Some(list),
        unfreeze: Some(vec![env, b.clone()]),
        clawback: Some(vec![env, b]),
        unfreeze_hold_authorities: Some(release),
        clawback_requires_hold: Some(true),
    }
}

fn fixture(configure: impl FnOnce(&Env) -> Policy, guarded: bool) -> Fixture {
    let env = Env::default();
    env.mock_all_auths();
    let issuer = env.register_stellar_asset_contract_v2(Address::generate(&env));
    for flag in [
        IssuerFlags::RequiredFlag,
        IssuerFlags::RevocableFlag,
        IssuerFlags::ClawbackEnabledFlag,
    ] {
        issuer.issuer().set_flag(flag);
    }
    let token = issuer.address();
    let admin = account(&env, 1);
    let escrow = Address::generate(&env);
    let guard = Address::generate(&env);
    let policy = configure(&env);
    let id = env.register(
        CaseFreeze,
        (
            &admin,
            &token,
            Some(&escrow),
            guarded.then_some(&guard),
            hash(&env, 8),
            policy,
        ),
    );
    let cf = CaseFreezeClient::new(&env, &id);
    let asset = StellarAssetClient::new(&env, &token);
    asset.set_admin(&id);
    let officer = Address::generate(&env);
    cf.set_officer(&officer, &true);
    let holder = Address::generate(&env);
    let other = Address::generate(&env);
    for a in [&holder, &other] {
        cf.authorize(&officer, a);
    }
    asset.mint(&holder, &1000);
    Fixture {
        balances: TokenClient::new(&env, &token),
        asset,
        admin,
        cf,
        officer,
        holder,
        other,
        escrow,
        guard,
        env,
    }
}

fn open(s: &Fixture, id: u64, authority: &str) {
    s.cf.open_case(
        &s.officer,
        &id,
        &sym(&s.env, authority),
        &hash(&s.env, 7),
        &vec![&s.env, s.holder.clone()],
    );
}

#[test]
fn authorities_are_action_specific_and_unpublished_values_stay_pending() {
    let s = fixture(
        |env| {
            let mut p = mock_policy(env);
            p.unfreeze = None;
            p
        },
        false,
    );
    open(&s, 1, "MockHold");
    assert_eq!(
        s.cf.try_unfreeze(&s.officer, &1, &1, &s.holder),
        Err(Ok(Error::RulePending))
    );
    assert_eq!(
        s.cf.try_clawback(&s.officer, &1, &s.holder, &1),
        Err(Ok(Error::AuthorityNotPermitted))
    );
    assert_eq!(
        s.cf.try_open_case(
            &s.officer,
            &2,
            &sym(&s.env, "Unlisted"),
            &hash(&s.env, 7),
            &vec![&s.env, s.holder.clone()]
        ),
        Err(Ok(Error::RulePending))
    );

    let empty = fixture(
        |env| Policy {
            freeze: Some(Vec::new(env)),
            unfreeze: Some(Vec::new(env)),
            clawback: Some(Vec::new(env)),
            unfreeze_hold_authorities: None,
            clawback_requires_hold: None,
        },
        false,
    );
    assert_eq!(
        empty.cf.try_open_case(
            &empty.officer,
            &1,
            &sym(&empty.env, "MockHold"),
            &hash(&empty.env, 7),
            &vec![&empty.env, empty.holder.clone()]
        ),
        Err(Ok(Error::AuthorityNotPermitted))
    );
}

#[test]
fn no_action_without_an_open_case_covering_the_subject() {
    let s = fixture(mock_policy, false);
    let unknown = 99;
    assert_eq!(
        s.cf.try_freeze(&s.officer, &unknown, &s.holder),
        Err(Ok(Error::CaseNotFound))
    );
    assert_eq!(
        s.cf.try_unfreeze(&s.officer, &unknown, &unknown, &s.holder),
        Err(Ok(Error::CaseNotFound))
    );
    assert_eq!(
        s.cf.try_clawback(&s.officer, &unknown, &s.holder, &1),
        Err(Ok(Error::CaseNotFound))
    );
    open(&s, 1, "MockHold");
    for res in [
        s.cf.try_freeze(&s.officer, &1, &s.other),
        s.cf.try_unfreeze(&s.officer, &1, &1, &s.other),
        s.cf.try_clawback(&s.officer, &1, &s.other, &1),
    ] {
        assert_eq!(res, Err(Ok(Error::SubjectNotInCase)));
    }
    let before = s.cf.get_case(&1).unwrap();
    s.cf.close_case(&s.officer, &1);
    let after = s.cf.get_case(&1).unwrap();
    assert_eq!(
        after,
        Case {
            open: false,
            ..before.clone()
        }
    );
    for res in [
        s.cf.try_close_case(&s.officer, &1),
        s.cf.try_freeze(&s.officer, &1, &s.holder),
        s.cf.try_unfreeze(&s.officer, &1, &1, &s.holder),
        s.cf.try_clawback(&s.officer, &1, &s.holder, &1),
    ] {
        assert_eq!(res, Err(Ok(Error::CaseNotOpen)));
    }
    assert_eq!(
        s.cf.try_open_case(
            &s.officer,
            &1,
            &before.authority,
            &hash(&s.env, 9),
            &before.subjects
        ),
        Err(Ok(Error::CaseExists))
    );
    assert_eq!(s.cf.get_case(&1).unwrap(), after);
}

#[test]
fn order_relationship_and_active_hold_are_independent_of_officer_role() {
    let s = fixture(mock_policy, false);
    open(&s, 1, "MockHold");
    open(&s, 2, "OtherHold");
    open(&s, 3, "MockRelease");
    assert_eq!(
        s.cf.try_clawback(&s.officer, &3, &s.holder, &12),
        Err(Ok(Error::ActiveHoldRequired))
    );
    s.cf.freeze(&s.officer, &2, &s.holder);
    assert_eq!(
        s.cf.try_unfreeze(&s.officer, &3, &2, &s.holder),
        Err(Ok(Error::HoldAuthorityNotPermitted))
    );
    s.cf.freeze(&s.officer, &1, &s.holder);
    s.cf.unfreeze(&s.officer, &3, &1, &s.holder);
    assert_eq!(s.cf.hold_count(&s.holder), 1);
    assert!(s.cf.has_hold(&2, &s.holder));
    assert!(!s.asset.authorized(&s.holder));
    assert_eq!(
        s.cf.try_clawback(&s.officer, &3, &s.holder, &0),
        Err(Ok(Error::InvalidAmount))
    );
    assert!(s.cf.try_clawback(&s.officer, &3, &s.holder, &1001).is_err());
    s.cf.clawback(&s.officer, &3, &s.holder, &12);
    assert_eq!(s.balances.balance(&s.holder), 988);
}

#[test]
fn qualifiers_distinguish_unknown_from_verified_permission() {
    for (empty_map, missing_rule) in [(false, false), (true, false), (false, true)] {
        let s = fixture(
            |env| {
                let mut p = mock_policy(env);
                if missing_rule {
                    p.unfreeze_hold_authorities = None;
                } else if empty_map {
                    p.unfreeze_hold_authorities = Some(Map::new(env));
                }
                p.clawback_requires_hold = if missing_rule { None } else { Some(false) };
                p
            },
            false,
        );
        open(&s, 1, "MockHold");
        open(&s, 2, "MockRelease");
        if missing_rule {
            assert_eq!(
                s.cf.try_clawback(&s.officer, &2, &s.holder, &1),
                Err(Ok(Error::RulePending))
            );
        } else {
            s.cf.clawback(&s.officer, &2, &s.holder, &1);
        }
        s.cf.freeze(&s.officer, &1, &s.holder);
        if empty_map || missing_rule {
            assert_eq!(
                s.cf.try_unfreeze(&s.officer, &2, &1, &s.holder),
                Err(Ok(Error::RulePending))
            );
            assert_eq!(s.cf.hold_count(&s.holder), 1);
        } else {
            s.cf.unfreeze(&s.officer, &2, &1, &s.holder);
        }
    }
}

// Exhaust every add/remove operation in every reachable two-order hold state.
#[test]
fn hold_state_machine_preserves_counts_authorization_and_case_attribution() {
    for state in 0..4_u32 {
        for id in 1..=2u64 {
            for add in [false, true] {
                let s = fixture(mock_policy, false);
                open(&s, 1, "MockHold");
                open(&s, 2, "MockHold");
                open(&s, 3, "MockRelease");
                for i in 1..=2 {
                    if state & (1 << (i - 1)) != 0 {
                        s.cf.freeze(&s.officer, &i, &s.holder);
                    }
                }
                let bit = 1 << (id - 1);
                let already_held = state & bit != 0;
                let result = if add {
                    s.cf.try_freeze(&s.officer, &id, &s.holder)
                } else {
                    s.cf.try_unfreeze(&s.officer, &3, &id, &s.holder)
                };
                let expected = if add { state | bit } else { state & !bit };
                if add == already_held {
                    assert_eq!(
                        result,
                        Err(Ok(if add {
                            Error::HoldExists
                        } else {
                            Error::HoldNotFound
                        }))
                    );
                } else {
                    assert_eq!(result, Ok(Ok(())));
                }
                assert_eq!(s.cf.hold_count(&s.holder), expected.count_ones());
                assert_eq!(s.asset.authorized(&s.holder), expected == 0);
                assert_eq!(
                    s.balances.try_transfer(&s.holder, &s.other, &1).is_ok(),
                    expected == 0
                );
                for i in 1..=2 {
                    let active = expected & (1 << (i - 1)) != 0;
                    assert_eq!(s.cf.has_hold(&i, &s.holder), active);
                    if active {
                        assert_eq!(
                            s.cf.try_close_case(&s.officer, &i),
                            Err(Ok(Error::OutstandingHolds))
                        );
                        assert_eq!(
                            s.cf.try_authorize(&s.officer, &s.holder),
                            Err(Ok(Error::AccountFrozen))
                        );
                    } else {
                        s.cf.close_case(&s.officer, &i);
                    }
                }
            }
        }
    }
}

#[test]
fn pending_onboarding_and_missing_classic_trustline() {
    let s = fixture(mock_policy, false);
    let missing = account(&s.env, 4);
    let unapproved = Address::generate(&s.env);
    let subjects = vec![&s.env, missing.clone(), unapproved.clone()];
    s.cf.open_case_and_freeze(
        &s.officer,
        &1,
        &sym(&s.env, "MockHold"),
        &hash(&s.env, 7),
        &subjects,
    );
    s.cf.open_case(
        &s.officer,
        &2,
        &sym(&s.env, "MockRelease"),
        &hash(&s.env, 9),
        &subjects,
    );
    for a in subjects.iter() {
        assert!(s.cf.has_hold(&1, &a));
        assert_eq!(
            s.cf.try_authorize(&s.officer, &a),
            Err(Ok(Error::AccountFrozen))
        );
        s.cf.unfreeze(&s.officer, &2, &1, &a);
        assert!(!s.cf.has_hold(&1, &a));
    }
    assert!(!s.asset.authorized(&unapproved));
}

#[test]
fn batch_validates_every_subject_and_keeps_the_escrow_protected() {
    let s = fixture(mock_policy, false);
    let r = hash(&s.env, 7);
    let a = sym(&s.env, "MockHold");
    for (list, error) in [
        (Vec::new(&s.env), Error::InvalidAccountCount),
        (
            vec![&s.env, s.holder.clone(), s.holder.clone()],
            Error::InvalidAccountCount,
        ),
        (
            vec![&s.env, s.holder.clone(), s.escrow.clone()],
            Error::ProtectedAccount,
        ),
    ] {
        assert_eq!(
            s.cf.try_open_case_and_freeze(&s.officer, &1, &a, &r, &list),
            Err(Ok(error))
        );
        assert!(s.cf.get_case(&1).is_none());
        assert!(!s.cf.has_hold(&1, &s.holder));
    }
    open(&s, 2, "MockRelease");
    assert_eq!(
        s.cf.try_clawback(&s.officer, &2, &s.escrow, &1),
        Err(Ok(Error::ProtectedAccount))
    );
    assert_eq!(
        s.cf.try_freeze(&s.officer, &2, &s.escrow),
        Err(Ok(Error::ProtectedAccount))
    );
    assert_eq!(
        s.cf.try_open_case_and_freeze(
            &s.officer,
            &1,
            &sym(&s.env, "MockRelease"),
            &r,
            &vec![&s.env, s.holder.clone()]
        ),
        Err(Ok(Error::AuthorityNotPermitted))
    );
    assert!(s.cf.get_case(&1).is_none());
}

#[test]
fn max_batch_and_overflowing_subject_count() {
    let s = fixture(mock_policy, false);
    let mut subjects = Vec::new(&s.env);
    for n in 2..22 {
        subjects.push_back(account(&s.env, n));
    }
    let mut over = subjects.clone();
    over.push_back(s.other.clone());
    assert_eq!(
        s.cf.try_open_case_and_freeze(
            &s.officer,
            &1,
            &sym(&s.env, "MockHold"),
            &hash(&s.env, 7),
            &over
        ),
        Err(Ok(Error::InvalidAccountCount))
    );
    // Testutils records all nested auth calls in its native harness in addition to contract cost.
    s.env.cost_estimate().budget().reset_unlimited();
    s.cf.open_case_and_freeze(
        &s.officer,
        &1,
        &sym(&s.env, "MockHold"),
        &hash(&s.env, 7),
        &subjects,
    );
    for a in subjects {
        assert!(s.cf.has_hold(&1, &a));
    }
}

#[test]
fn authenticated_roles_and_guard() {
    let s = fixture(mock_policy, true);
    open(&s, 1, "MockHold");
    assert_eq!(
        s.cf.try_set_officer(&s.admin, &true),
        Err(Ok(Error::AdminCannotBeOfficer))
    );
    s.env.mock_auths(&[]);
    assert!(s.cf.try_set_officer(&s.other, &true).is_err());
    assert!(s.cf.try_freeze(&s.officer, &1, &s.holder).is_err());
    assert!(s.cf.try_mint_from_guard(&s.holder, &100).is_err());
    s.env.mock_auths(&[MockAuth {
        address: &s.guard,
        invoke: &MockAuthInvoke {
            contract: &s.cf.address,
            fn_name: "mint_from_guard",
            args: (s.holder.clone(), 100i128).into_val(&s.env),
            sub_invokes: &[],
        },
    }]);
    s.cf.mint_from_guard(&s.holder, &100);
    assert_eq!(s.balances.balance(&s.holder), 1100);
    s.env.mock_all_auths();
    s.cf.freeze(&s.officer, &1, &s.holder);
    assert_eq!(
        s.cf.try_mint_from_guard(&s.holder, &1),
        Err(Ok(Error::AccountFrozen))
    );
    assert!(s
        .cf
        .try_mint_from_guard(&Address::generate(&s.env), &1)
        .is_err());
    s.cf.set_officer(&s.officer, &false);
    assert_eq!(
        s.cf.try_freeze(&s.officer, &1, &s.holder),
        Err(Ok(Error::NotOfficer))
    );
    let fixed = fixture(mock_policy, false);
    assert_eq!(
        fixed.cf.try_mint_from_guard(&fixed.holder, &1),
        Err(Ok(Error::GuardDisabled))
    );
}

#[test]
fn upgrades_bind_the_uploaded_hash_and_preserve_live_state() {
    let s = fixture(mock_policy, false);
    let uploaded = s.env.upload(CaseFreeze);
    let missing = hash(&s.env, 6);
    assert!(s.cf.try_schedule_upgrade(&missing).is_err());
    assert!(s.cf.pending_upgrade().is_none());
    open(&s, 1, "MockHold");
    open(&s, 2, "MockHold");
    open(&s, 3, "MockRelease");
    open(&s, 4, "MockRelease");
    s.cf.freeze(&s.officer, &1, &s.holder);
    s.cf.freeze(&s.officer, &2, &s.holder);
    s.cf.close_case(&s.officer, &4);
    s.cf.set_officer(&s.other, &true);
    s.cf.set_officer(&s.other, &false);
    s.env.mock_auths(&[]);
    assert!(s.cf.try_schedule_upgrade(&uploaded).is_err());
    s.env.mock_all_auths();
    s.cf.schedule_upgrade(&uploaded);
    let first = s.cf.pending_upgrade().unwrap();
    assert_eq!(first.execute_after, s.env.ledger().timestamp() + 172800);
    assert_eq!(
        s.cf.try_schedule_upgrade(&uploaded),
        Err(Ok(Error::UpgradePending))
    );
    assert_eq!(
        s.cf.try_cancel_upgrade(&missing),
        Err(Ok(Error::UpgradeNotFound))
    );
    assert_eq!(
        s.cf.try_execute_upgrade(&missing),
        Err(Ok(Error::UpgradeNotFound))
    );
    s.env.mock_auths(&[]);
    assert!(s.cf.try_cancel_upgrade(&uploaded).is_err());
    s.env.mock_all_auths();
    s.cf.cancel_upgrade(&uploaded);
    assert_eq!(
        s.cf.try_execute_upgrade(&uploaded),
        Err(Ok(Error::UpgradeNotFound))
    );
    s.env.ledger().set_timestamp(first.execute_after);
    s.cf.schedule_upgrade(&uploaded);
    let p = s.cf.pending_upgrade().unwrap();
    s.env.ledger().set_timestamp(p.execute_after - 1);
    assert_eq!(
        s.cf.try_execute_upgrade(&uploaded),
        Err(Ok(Error::UpgradeTooEarly))
    );
    assert_eq!(s.cf.pending_upgrade(), Some(p.clone()));
    s.env.ledger().set_timestamp(p.execute_after);
    s.env.mock_auths(&[]);
    s.cf.execute_upgrade(&uploaded);
    assert_eq!(s.cf.pending_upgrade(), None);
    assert_eq!(
        s.cf.try_execute_upgrade(&uploaded),
        Err(Ok(Error::UpgradeNotFound))
    );
    assert_eq!(s.cf.policy_hash(), hash(&s.env, 8));
    assert!(!s.cf.is_officer(&s.other));
    assert_eq!(s.cf.hold_count(&s.holder), 2);
    assert!(s.cf.get_case(&1).unwrap().open);
    assert!(!s.cf.get_case(&4).unwrap().open);
    s.env.mock_all_auths();
    s.cf.unfreeze(&s.officer, &3, &1, &s.holder);
    s.cf.unfreeze(&s.officer, &3, &2, &s.holder);
    assert!(s.asset.authorized(&s.holder));
}

#[test]
fn unfreeze_event_identifies_both_cases_and_remaining_holds() {
    let s = fixture(mock_policy, false);
    let env = &s.env;
    open(&s, 1, "MockHold");
    open(&s, 2, "MockHold");
    open(&s, 3, "MockRelease");
    s.cf.freeze(&s.officer, &1, &s.holder);
    s.cf.freeze(&s.officer, &2, &s.holder);
    s.cf.unfreeze(&s.officer, &3, &2, &s.holder);
    let events = env.events().all().filter_by_contract(&s.cf.address);
    let topics: Vec<Val> = (sym(env, "unfrozen"), 3u64, s.holder.clone()).into_val(env);
    let mut data = Map::<Symbol, Val>::new(env);
    data.set(sym(env, "officer"), s.officer.into_val(env));
    data.set(sym(env, "authority"), sym(env, "MockRelease").into_val(env));
    data.set(sym(env, "reference_hash"), hash(env, 7).into_val(env));
    data.set(sym(env, "hold_case_id"), 2u64.into_val(env));
    data.set(sym(env, "remaining_holds"), 1u32.into_val(env));
    assert_eq!(
        events,
        vec![env, (s.cf.address.clone(), topics, data.into_val(env))]
    );
}

#[test]
fn audit_reads_renew_the_closed_case_and_its_instance_together() {
    use soroban_sdk::testutils::storage::{Instance, Persistent};
    let s = fixture(mock_policy, false);
    open(&s, 41, "MockHold");
    s.cf.close_case(&s.officer, &41);
    let ledger = s.env.ledger();
    ledger.set_sequence_number(ledger.sequence() + BUMP_TO - BUMP_THRESHOLD + 1);
    assert!(!s.cf.get_case(&41).unwrap().open);
    s.env.as_contract(&s.cf.address, || {
        let storage = s.env.storage();
        assert_eq!(storage.persistent().get_ttl(&Key::Case(41)), BUMP_TO);
        assert_eq!(storage.persistent().get_ttl(&Key::Closed(41)), BUMP_TO);
        assert_eq!(storage.instance().get_ttl(), BUMP_TO);
    });
}

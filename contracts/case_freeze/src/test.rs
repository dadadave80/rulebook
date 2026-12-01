use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events, IssuerFlags, MockAuth, MockAuthInvoke},
    vec, IntoVal, Map, Symbol, Val,
};

struct Setup {
    env: Env,
    cf: CaseFreezeClient<'static>,
    token: TokenClient<'static>,
    officer: Address,
    holder: Address,
    other: Address,
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();

    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    sac.issuer().set_flag(IssuerFlags::RevocableFlag);
    sac.issuer().set_flag(IssuerFlags::ClawbackEnabledFlag);

    let holder = Address::generate(&env);
    let other = Address::generate(&env);
    let asset = StellarAssetClient::new(&env, &sac.address());
    asset.mint(&holder, &1000);

    let admin = Address::generate(&env);
    let freeze_all = vec![
        &env,
        Authority::CourtOrder,
        Authority::RegulatoryDirective,
        Authority::FiuInstruction,
        Authority::SanctionsDesignation,
    ];
    let clawback_court_reg = vec![&env, Authority::CourtOrder, Authority::RegulatoryDirective];
    let cf_id = env.register(CaseFreeze, (admin, sac.address(), freeze_all, clawback_court_reg));
    asset.set_admin(&cf_id);

    let cf = CaseFreezeClient::new(&env, &cf_id);
    let officer = Address::generate(&env);
    cf.set_officer(&officer, &true);

    let token = TokenClient::new(&env, &sac.address());
    Setup { env, cf, token, officer, holder, other }
}

fn reference(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[7; 32])
}

fn open(s: &Setup, case_id: u64, authority: Authority) {
    s.cf.open_case(&s.officer, &case_id, &authority, &reference(&s.env));
}

#[test]
fn freeze_blocks_transfer() {
    let s = setup();
    open(&s, 1, Authority::CourtOrder);
    s.cf.freeze(&s.officer, &1, &s.holder);
    assert!(!StellarAssetClient::new(&s.env, &s.token.address).authorized(&s.holder));
    assert!(s.token.try_transfer(&s.holder, &s.other, &1).is_err());
}

#[test]
fn clawback_on_frozen_balance() {
    let s = setup();
    open(&s, 1, Authority::CourtOrder);
    s.cf.freeze(&s.officer, &1, &s.holder);
    s.cf.clawback(&s.officer, &1, &s.holder, &400);
    assert_eq!(s.token.balance(&s.holder), 600);
}

#[test]
fn clawback_wrong_authority_rejected() {
    let s = setup();
    open(&s, 1, Authority::FiuInstruction);
    s.cf.freeze(&s.officer, &1, &s.holder);
    assert_eq!(
        s.cf.try_clawback(&s.officer, &1, &s.holder, &100),
        Err(Ok(Error::AuthorityNotPermitted))
    );
    assert_eq!(s.token.balance(&s.holder), 1000);
}

#[test]
fn non_officer_rejected() {
    let s = setup();
    open(&s, 1, Authority::CourtOrder);
    let stranger = Address::generate(&s.env);
    let r = reference(&s.env);
    let e = Err(Ok(Error::NotOfficer));
    assert_eq!(s.cf.try_open_case(&stranger, &2, &Authority::CourtOrder, &r), e);
    assert_eq!(s.cf.try_freeze(&stranger, &1, &s.holder), e);
    assert_eq!(s.cf.try_unfreeze(&stranger, &1, &s.holder), e);
    assert_eq!(s.cf.try_clawback(&stranger, &1, &s.holder, &1), e);
    assert_eq!(s.cf.try_close_case(&stranger, &1), e);
}

#[test]
fn strict_auth_officer_only() {
    let s = setup();
    open(&s, 1, Authority::CourtOrder);
    let env = &s.env;
    env.mock_auths(&[MockAuth {
        address: &s.officer,
        invoke: &MockAuthInvoke {
            contract: &s.cf.address,
            fn_name: "freeze",
            args: (s.officer.clone(), 1u64, s.holder.clone()).into_val(env),
            sub_invokes: &[],
        },
    }]);
    s.cf.freeze(&s.officer, &1, &s.holder);

    // Without the officer's signature the call fails.
    env.mock_auths(&[]);
    assert!(s.cf.try_unfreeze(&s.officer, &1, &s.holder).is_err());
}

#[test]
fn events_shape() {
    let s = setup();
    open(&s, 1, Authority::CourtOrder);
    s.cf.freeze(&s.officer, &1, &s.holder);
    // events().all() only holds the last invocation, so check before any other call.
    let events = s.env.events().all().filter_by_contract(&s.cf.address);
    let env = &s.env;
    let topics: soroban_sdk::Vec<Val> =
        (Symbol::new(env, "frozen"), 1u64, s.holder.clone()).into_val(env);
    let mut data: Map<Symbol, Val> = Map::new(env);
    data.set(Symbol::new(env, "authority"), Authority::CourtOrder.into_val(env));
    data.set(Symbol::new(env, "balance"), 1000i128.into_val(env));
    data.set(Symbol::new(env, "officer"), s.officer.into_val(env));
    data.set(Symbol::new(env, "reference_hash"), reference(env).into_val(env));
    assert_eq!(events, vec![env, (s.cf.address.clone(), topics, data.into_val(env))]);
}

#[test]
fn unfreeze_restores_transfer() {
    let s = setup();
    open(&s, 1, Authority::FiuInstruction);
    s.cf.freeze(&s.officer, &1, &s.holder);
    s.cf.unfreeze(&s.officer, &1, &s.holder);
    s.token.transfer(&s.holder, &s.other, &10);
    assert_eq!(s.token.balance(&s.other), 10);
}

#[test]
fn each_case_releases_only_its_own_holds() {
    let s = setup();
    for id in 1..=3 {
        open(&s, id, Authority::CourtOrder);
    }
    let asset = StellarAssetClient::new(&s.env, &s.token.address);
    s.cf.freeze(&s.officer, &1, &s.holder);
    s.cf.freeze(&s.officer, &1, &s.holder);
    s.cf.freeze(&s.officer, &1, &s.other);
    s.cf.freeze(&s.officer, &2, &s.holder);
    assert!(s.cf.has_hold(&1, &s.holder));
    assert!(s.cf.has_hold(&2, &s.holder));
    assert_eq!(s.cf.try_unfreeze(&s.officer, &3, &s.holder), Err(Ok(Error::HoldNotFound)));
    s.cf.unfreeze(&s.officer, &2, &s.holder);
    let events = s.env.events().all().filter_by_contract(&s.cf.address);
    let [event] = events.events() else { panic!("expected exactly one hold release") };
    let soroban_sdk::xdr::ContractEventBody::V0(body) = &event.body;
    assert_eq!(body.topics[0], soroban_sdk::xdr::ScVal::Symbol("hold_released".try_into().unwrap()));
    s.cf.close_case(&s.officer, &2);
    assert_eq!(s.cf.frozen_by(&s.holder), Some(1));
    assert!(!asset.authorized(&s.holder));
    s.cf.unfreeze(&s.officer, &1, &s.holder);
    assert!(asset.authorized(&s.holder));
    assert_eq!(s.cf.try_close_case(&s.officer, &1), Err(Ok(Error::OutstandingHolds)));
    s.cf.unfreeze(&s.officer, &1, &s.other);
    s.cf.close_case(&s.officer, &1);
}

#[test]
fn case_id_not_reusable_and_closed_case_blocks_actions() {
    let s = setup();
    open(&s, 1, Authority::CourtOrder);
    s.cf.close_case(&s.officer, &1);
    let r = reference(&s.env);
    assert_eq!(s.cf.try_open_case(&s.officer, &1, &Authority::CourtOrder, &r), Err(Ok(Error::CaseExists)));
    assert_eq!(s.cf.try_freeze(&s.officer, &1, &s.holder), Err(Ok(Error::CaseNotOpen)));
    assert_eq!(s.cf.try_freeze(&s.officer, &9, &s.holder), Err(Ok(Error::CaseNotFound)));
}

#[test]
fn clawback_nonpositive_rejected() {
    let s = setup();
    open(&s, 1, Authority::CourtOrder);
    assert_eq!(s.cf.try_clawback(&s.officer, &1, &s.holder, &0), Err(Ok(Error::InvalidAmount)));
}

#[test]
fn revoked_officer_rejected() {
    let s = setup();
    s.cf.set_officer(&s.officer, &false);
    let r = reference(&s.env);
    assert_eq!(s.cf.try_open_case(&s.officer, &1, &Authority::CourtOrder, &r), Err(Ok(Error::NotOfficer)));
}

fn accounts(s: &Setup, n: u32) -> soroban_sdk::Vec<Address> {
    let asset = StellarAssetClient::new(&s.env, &s.token.address);
    let mut v = soroban_sdk::Vec::new(&s.env);
    for _ in 0..n {
        let a = Address::generate(&s.env);
        asset.mint(&a, &5);
        v.push_back(a);
    }
    v
}

#[test]
fn open_case_and_freeze_freezes_every_account_in_one_call() {
    let s = setup();
    let list = accounts(&s, MAX_FREEZE_BATCH);
    // The test harness's after-call auth recording exceeds its default budget at this size;
    // the network limit was checked on testnet instead (20 accounts: about 6.5M instructions).
    s.env.cost_estimate().budget().reset_unlimited();
    s.cf.open_case_and_freeze(&s.officer, &1, &Authority::SanctionsDesignation, &reference(&s.env), &list);
    // One case_opened plus one frozen event per account, all from this one invocation.
    assert_eq!(s.env.events().all().filter_by_contract(&s.cf.address).events().len() as u32, 1 + MAX_FREEZE_BATCH);
    let asset = StellarAssetClient::new(&s.env, &s.token.address);
    for a in list.iter() {
        assert!(!asset.authorized(&a));
        assert!(s.token.try_transfer(&a, &s.other, &1).is_err());
    }
    assert!(s.cf.get_case(&1).unwrap().open);
}

#[test]
fn open_case_and_freeze_rejects_bad_account_counts() {
    let s = setup();
    let r = reference(&s.env);
    for n in [0, MAX_FREEZE_BATCH + 1] {
        let res = s.cf.try_open_case_and_freeze(&s.officer, &1, &Authority::CourtOrder, &r, &accounts(&s, n));
        assert_eq!(res, Err(Ok(Error::InvalidAccountCount)));
    }
    assert_eq!(s.cf.get_case(&1), None);
}

#[test]
fn open_case_and_freeze_fails_as_a_whole() {
    let s = setup();
    let r = reference(&s.env);
    let list = soroban_sdk::vec![&s.env, s.holder.clone()];
    open(&s, 1, Authority::CourtOrder);
    assert_eq!(
        s.cf.try_open_case_and_freeze(&s.officer, &1, &Authority::CourtOrder, &r, &list),
        Err(Ok(Error::CaseExists))
    );
    let stranger = Address::generate(&s.env);
    assert_eq!(
        s.cf.try_open_case_and_freeze(&stranger, &2, &Authority::CourtOrder, &r, &list),
        Err(Ok(Error::NotOfficer))
    );
    assert!(StellarAssetClient::new(&s.env, &s.token.address).authorized(&s.holder));
}

#[test]
fn open_case_and_freeze_needs_a_freeze_authority() {
    // A court order may authorize a burn of funds already held under an FIU instruction.
    let env = Env::default();
    env.mock_all_auths();
    let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
    sac.issuer().set_flag(IssuerFlags::RevocableFlag);
    sac.issuer().set_flag(IssuerFlags::ClawbackEnabledFlag);
    let holder = Address::generate(&env);
    let asset = StellarAssetClient::new(&env, &sac.address());
    asset.mint(&holder, &10);
    let admin = Address::generate(&env);
    let cf_id = env.register(
        CaseFreeze,
        (admin, sac.address(), vec![&env, Authority::FiuInstruction], vec![&env, Authority::CourtOrder]),
    );
    let cf = CaseFreezeClient::new(&env, &cf_id);
    asset.set_admin(&cf_id);
    let officer = Address::generate(&env);
    cf.set_officer(&officer, &true);
    let list = vec![&env, holder.clone()];
    assert_eq!(
        cf.try_open_case_and_freeze(&officer, &1, &Authority::CourtOrder, &BytesN::from_array(&env, &[7; 32]), &list),
        Err(Ok(Error::AuthorityNotPermitted))
    );
    assert_eq!(cf.get_case(&1), None);
    cf.open_case(&officer, &1, &Authority::CourtOrder, &reference(&env));
    assert_eq!(cf.try_clawback(&officer, &1, &holder, &1), Err(Ok(Error::HoldNotFound)));
    cf.open_case_and_freeze(&officer, &2, &Authority::FiuInstruction, &reference(&env), &list);
    cf.clawback(&officer, &1, &holder, &4);
    assert_eq!(TokenClient::new(&env, &sac.address()).balance(&holder), 6);
}

#[test]
fn authorize_refuses_a_frozen_account_until_unfreeze() {
    let s = setup();
    open(&s, 1, Authority::CourtOrder);
    s.cf.freeze(&s.officer, &1, &s.holder);
    assert_eq!(s.cf.frozen_by(&s.holder), Some(1));
    assert_eq!(s.cf.try_authorize(&s.officer, &s.holder), Err(Ok(Error::AccountFrozen)));
    s.cf.unfreeze(&s.officer, &1, &s.holder);
    assert_eq!(s.cf.frozen_by(&s.holder), None);
    s.cf.authorize(&s.officer, &s.holder);
    let stranger = Address::generate(&s.env);
    assert_eq!(s.cf.try_authorize(&stranger, &s.other), Err(Ok(Error::NotOfficer)));
}

#[test]
fn auth_required_holder_needs_authorize_before_receiving() {
    let env = Env::default();
    env.mock_all_auths();
    let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
    sac.issuer().set_flag(IssuerFlags::RevocableFlag);
    sac.issuer().set_flag(IssuerFlags::RequiredFlag);
    let all = vec![&env, Authority::CourtOrder];
    let cf_id = env.register(CaseFreeze, (Address::generate(&env), sac.address(), all.clone(), all));
    let asset = StellarAssetClient::new(&env, &sac.address());
    asset.set_admin(&cf_id);
    let cf = CaseFreezeClient::new(&env, &cf_id);
    let officer = Address::generate(&env);
    cf.set_officer(&officer, &true);

    let holder = Address::generate(&env);
    assert!(!asset.authorized(&holder));
    assert!(asset.try_mint(&holder, &10).is_err());
    cf.open_case(&officer, &1, &Authority::CourtOrder, &reference(&env));
    cf.freeze(&officer, &1, &holder);
    cf.unfreeze(&officer, &1, &holder);
    assert!(!asset.authorized(&holder));
    cf.authorize(&officer, &holder);
    asset.mint(&holder, &10);
    assert_eq!(TokenClient::new(&env, &sac.address()).balance(&holder), 10);
}

mod fake_escrow {
    use soroban_sdk::{contract, contractimpl, Address, Env};
    #[contract]
    pub struct FakeEscrow;
    #[contractimpl]
    impl FakeEscrow {
        pub fn __constructor(env: Env, seller: Address) {
            env.storage().instance().set(&0u32, &seller);
        }
        pub fn seize(env: Env, _trade_id: u64) -> (Address, i128) {
            (env.storage().instance().get(&0u32).unwrap(), 40)
        }
    }
}

#[test]
fn seize_needs_a_clawback_authority_and_records_the_seller() {
    let s = setup();
    let esc = s.env.register(fake_escrow::FakeEscrow, (s.holder.clone(),));
    s.cf.register_escrow(&esc);
    open(&s, 1, Authority::FiuInstruction);
    assert_eq!(s.cf.try_seize(&s.officer, &1, &esc, &3), Err(Ok(Error::AuthorityNotPermitted)));
    open(&s, 2, Authority::CourtOrder);
    assert_eq!(s.cf.try_freeze(&s.officer, &2, &esc), Err(Ok(Error::ProtectedEscrow)));
    assert_eq!(s.cf.try_clawback(&s.officer, &2, &esc, &1), Err(Ok(Error::ProtectedEscrow)));
    assert_eq!(s.cf.try_register_escrow(&s.other), Err(Ok(Error::EscrowAlreadySet)));
    assert_eq!(s.cf.try_seize(&s.officer, &2, &s.other, &3), Err(Ok(Error::UnknownEscrow)));
    s.cf.seize(&s.officer, &2, &esc, &3);
    let env = &s.env;
    let events = env.events().all().filter_by_contract(&s.cf.address);
    let topics: soroban_sdk::Vec<Val> = (Symbol::new(env, "seized"), 2u64, s.holder.clone()).into_val(env);
    let mut data: Map<Symbol, Val> = Map::new(env);
    data.set(Symbol::new(env, "amount"), 40i128.into_val(env));
    data.set(Symbol::new(env, "authority"), Authority::CourtOrder.into_val(env));
    data.set(Symbol::new(env, "escrow"), esc.into_val(env));
    data.set(Symbol::new(env, "officer"), s.officer.into_val(env));
    data.set(Symbol::new(env, "reference_hash"), reference(env).into_val(env));
    data.set(Symbol::new(env, "trade_id"), 3u64.into_val(env));
    assert_eq!(events, vec![env, (s.cf.address.clone(), topics, data.into_val(env))]);
}

#[test]
fn freezing_an_account_without_a_trustline_records_it() {
    let s = setup();
    let g = Address::from_str(&s.env, "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF");
    let list = vec![&s.env, g.clone(), s.holder.clone()];
    s.cf.open_case_and_freeze(&s.officer, &1, &Authority::CourtOrder, &reference(&s.env), &list);
    assert_eq!(s.cf.frozen_by(&g), Some(1));
    assert!(!StellarAssetClient::new(&s.env, &s.token.address).authorized(&s.holder));
    assert_eq!(s.cf.try_authorize(&s.officer, &g), Err(Ok(Error::AccountFrozen)));
    s.cf.unfreeze(&s.officer, &1, &g);
    assert_eq!(s.cf.frozen_by(&g), None);
}

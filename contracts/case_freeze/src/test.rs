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

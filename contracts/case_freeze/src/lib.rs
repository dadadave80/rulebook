#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype,
    token::{StellarAssetClient, TokenClient},
    Address, BytesN, Env, IntoVal, Symbol, Vec,
};

#[cfg(test)]
mod test;

const DAY: u32 = 17_280;
const BUMP_THRESHOLD: u32 = 7 * DAY;
const BUMP_TO: u32 = 30 * DAY;
/// Keeps one `open_case_and_freeze` call well inside per-transaction ledger-entry and event-size limits.
const MAX_FREEZE_BATCH: u32 = 20;
/// The Stellar Asset Contract's error for an account without a trustline.
const TRUSTLINE_MISSING: u32 = 13;

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Authority {
    CourtOrder,
    RegulatoryDirective,
    FiuInstruction,
    SanctionsDesignation,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    Token,
    FreezeAuthorities,
    ClawbackAuthorities,
    Officer(Address),
    Case(u64),
    Holds(Address),
    HeldCount(u64),
    Escrow,
}

#[contracttype]
#[derive(Clone)]
struct Holds {
    cases: Vec<u64>,
    was_authorized: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Case {
    pub authority: Authority,
    pub reference_hash: BytesN<32>,
    pub opened_by: Address,
    pub open: bool,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotOfficer = 1,
    CaseExists = 2,
    CaseNotFound = 3,
    CaseNotOpen = 4,
    AuthorityNotPermitted = 5,
    InvalidAmount = 6,
    AdminCannotBeOfficer = 7,
    InvalidAccountCount = 8,
    AccountFrozen = 9,
    HoldNotFound = 10,
    OutstandingHolds = 11,
    ProtectedEscrow = 12,
    UnknownEscrow = 13,
    EscrowAlreadySet = 14,
    AssetLookupFailed = 15,
}

#[contractevent]
pub struct OfficerSet {
    #[topic]
    pub officer: Address,
    pub enabled: bool,
}

#[contractevent]
pub struct TokenAdminSet {
    pub new_admin: Address,
}

#[contractevent]
pub struct CaseOpened {
    #[topic]
    pub case_id: u64,
    pub officer: Address,
    pub authority: Authority,
    pub reference_hash: BytesN<32>,
}

#[contractevent]
pub struct CaseClosed {
    #[topic]
    pub case_id: u64,
    pub officer: Address,
    pub authority: Authority,
    pub reference_hash: BytesN<32>,
}

#[contractevent]
pub struct Frozen {
    #[topic]
    pub case_id: u64,
    #[topic]
    pub account: Address,
    pub officer: Address,
    pub authority: Authority,
    pub reference_hash: BytesN<32>,
    pub balance: i128,
}

#[contractevent]
pub struct Unfrozen {
    #[topic]
    pub case_id: u64,
    #[topic]
    pub account: Address,
    pub officer: Address,
    pub authority: Authority,
    pub reference_hash: BytesN<32>,
}

#[contractevent]
pub struct HoldReleased {
    #[topic]
    pub case_id: u64,
    #[topic]
    pub account: Address,
    pub officer: Address,
    pub authority: Authority,
    pub reference_hash: BytesN<32>,
    pub remaining: u32,
}

#[contractevent]
pub struct ClawedBack {
    #[topic]
    pub case_id: u64,
    #[topic]
    pub account: Address,
    pub officer: Address,
    pub authority: Authority,
    pub reference_hash: BytesN<32>,
    pub amount: i128,
}

#[contractevent]
pub struct Authorized {
    #[topic]
    pub account: Address,
    pub officer: Address,
}

#[contractevent]
pub struct Seized {
    #[topic]
    pub case_id: u64,
    #[topic]
    pub account: Address,
    pub escrow: Address,
    pub trade_id: u64,
    pub officer: Address,
    pub authority: Authority,
    pub reference_hash: BytesN<32>,
    pub amount: i128,
}

fn bump_instance(env: &Env) {
    env.storage().instance().extend_ttl(BUMP_THRESHOLD, BUMP_TO);
}

fn admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).unwrap()
}

fn token(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Token).unwrap()
}

fn authorities(env: &Env, key: &DataKey) -> Vec<Authority> {
    env.storage().instance().get(key).unwrap()
}

fn require_officer(env: &Env, officer: &Address) -> Result<(), Error> {
    officer.require_auth();
    let key = DataKey::Officer(officer.clone());
    if !env.storage().persistent().has(&key) {
        return Err(Error::NotOfficer);
    }
    env.storage().persistent().extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
    bump_instance(env);
    Ok(())
}

fn open_case_of(env: &Env, case_id: u64) -> Result<Case, Error> {
    let key = DataKey::Case(case_id);
    let case: Case = env.storage().persistent().get(&key).ok_or(Error::CaseNotFound)?;
    if !case.open {
        return Err(Error::CaseNotOpen);
    }
    env.storage().persistent().extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
    Ok(case)
}

fn permits(env: &Env, key: &DataKey, case: &Case) -> Result<(), Error> {
    if authorities(env, key).contains(case.authority) {
        Ok(())
    } else {
        Err(Error::AuthorityNotPermitted)
    }
}

fn create_case(
    env: &Env,
    officer: &Address,
    case_id: u64,
    authority: Authority,
    reference_hash: BytesN<32>,
) -> Result<Case, Error> {
    let key = DataKey::Case(case_id);
    if env.storage().persistent().has(&key) {
        return Err(Error::CaseExists);
    }
    let listed = authorities(env, &DataKey::FreezeAuthorities).contains(authority)
        || authorities(env, &DataKey::ClawbackAuthorities).contains(authority);
    if !listed {
        return Err(Error::AuthorityNotPermitted);
    }
    let case = Case { authority, reference_hash: reference_hash.clone(), opened_by: officer.clone(), open: true };
    env.storage().persistent().set(&key, &case);
    env.storage().persistent().extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
    CaseOpened { case_id, officer: officer.clone(), authority, reference_hash }.publish(env);
    Ok(case)
}

fn registered_escrow(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::Escrow)
}

fn change_held_count(env: &Env, case_id: u64, change: i32) {
    let key = DataKey::HeldCount(case_id);
    let store = env.storage().persistent();
    let count: u32 = store.get(&key).unwrap_or(0);
    let count = count.checked_add_signed(change).unwrap();
    if count == 0 {
        store.remove(&key);
    } else {
        store.set(&key, &count);
        store.extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
    }
}

fn authorization(sac: &StellarAssetClient, account: &Address) -> Result<Option<bool>, Error> {
    match sac.try_authorized(account) {
        Ok(Ok(authorized)) => Ok(Some(authorized)),
        Err(Ok(e)) if e == soroban_sdk::Error::from_contract_error(TRUSTLINE_MISSING) => Ok(None),
        _ => Err(Error::AssetLookupFailed),
    }
}

fn freeze_account(env: &Env, officer: &Address, case_id: u64, case: &Case, account: Address) -> Result<(), Error> {
    if registered_escrow(env).as_ref() == Some(&account) {
        return Err(Error::ProtectedEscrow);
    }
    let key = DataKey::Holds(account.clone());
    let store = env.storage().persistent();
    let token = token(env);
    let sac = StellarAssetClient::new(env, &token);
    let authorized = authorization(&sac, &account)?;
    let mut holds = store.get::<_, Holds>(&key).unwrap_or_else(|| Holds {
        cases: Vec::new(env),
        was_authorized: authorized == Some(true),
    });
    let held = holds.cases.contains(case_id);
    if held && authorized != Some(true) {
        return Ok(());
    }
    if authorized == Some(true) {
        sac.set_authorized(&account, &false);
    }
    let balance = if authorized.is_some() {
        TokenClient::new(env, &token).balance(&account)
    } else {
        0
    };
    if !held {
        holds.cases.push_back(case_id);
        store.set(&key, &holds);
        change_held_count(env, case_id, 1);
    }
    store.extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
    Frozen {
        case_id,
        account,
        officer: officer.clone(),
        authority: case.authority,
        reference_hash: case.reference_hash.clone(),
        balance,
    }
    .publish(env);
    Ok(())
}

#[contract]
pub struct CaseFreeze;

#[contractimpl]
impl CaseFreeze {
    /// `freeze_authorities` and `clawback_authorities` come from the jurisdiction's
    /// rule set and decide which authorities can order each action.
    pub fn __constructor(
        env: Env,
        admin: Address,
        token: Address,
        freeze_authorities: Vec<Authority>,
        clawback_authorities: Vec<Authority>,
    ) {
        let s = env.storage().instance();
        s.set(&DataKey::Admin, &admin);
        s.set(&DataKey::Token, &token);
        s.set(&DataKey::FreezeAuthorities, &freeze_authorities);
        s.set(&DataKey::ClawbackAuthorities, &clawback_authorities);
    }

    /// Admin only. Adds or removes an officer.
    pub fn set_officer(env: Env, officer: Address, enabled: bool) -> Result<(), Error> {
        let admin = admin(&env);
        admin.require_auth();
        if officer == admin {
            return Err(Error::AdminCannotBeOfficer);
        }
        let key = DataKey::Officer(officer.clone());
        if enabled {
            env.storage().persistent().set(&key, &());
            env.storage().persistent().extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
        } else {
            env.storage().persistent().remove(&key);
        }
        bump_instance(&env);
        OfficerSet { officer, enabled }.publish(&env);
        Ok(())
    }

    /// Admin only. Hands the token's admin role to another address.
    pub fn set_token_admin(env: Env, new_admin: Address) {
        admin(&env).require_auth();
        StellarAssetClient::new(&env, &token(&env)).set_admin(&new_admin);
        bump_instance(&env);
        TokenAdminSet { new_admin }.publish(&env);
    }

    /// Permanently protects this deployment's pooled escrow; officers seize individual trades.
    pub fn register_escrow(env: Env, escrow: Address) -> Result<(), Error> {
        admin(&env).require_auth();
        let store = env.storage().instance();
        if store.has(&DataKey::Escrow) {
            return Err(Error::EscrowAlreadySet);
        }
        store.set(&DataKey::Escrow, &escrow);
        bump_instance(&env);
        Ok(())
    }

    /// Authorizes a holder's balance, for onboarding when the issuer requires authorization.
    /// Refused for an account that a case has frozen; that needs `unfreeze`.
    pub fn authorize(env: Env, officer: Address, account: Address) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        if env.storage().persistent().has(&DataKey::Holds(account.clone())) {
            return Err(Error::AccountFrozen);
        }
        StellarAssetClient::new(&env, &token(&env)).set_authorized(&account, &true);
        Authorized { account, officer }.publish(&env);
        Ok(())
    }

    pub fn open_case(
        env: Env,
        officer: Address,
        case_id: u64,
        authority: Authority,
        reference_hash: BytesN<32>,
    ) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        create_case(&env, &officer, case_id, authority, reference_hash)?;
        Ok(())
    }

    /// Opens a case and freezes every listed account in one transaction, so the
    /// accounts can't move funds between the case opening and their freeze.
    /// Takes 1 to 20 accounts; the case's authority must be in `freeze_authorities`.
    pub fn open_case_and_freeze(
        env: Env,
        officer: Address,
        case_id: u64,
        authority: Authority,
        reference_hash: BytesN<32>,
        accounts: Vec<Address>,
    ) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        if accounts.is_empty() || accounts.len() > MAX_FREEZE_BATCH {
            return Err(Error::InvalidAccountCount);
        }
        let case = create_case(&env, &officer, case_id, authority, reference_hash)?;
        permits(&env, &DataKey::FreezeAuthorities, &case)?;
        for account in accounts.iter() {
            freeze_account(&env, &officer, case_id, &case, account)?;
        }
        Ok(())
    }

    /// A case may close once all of its own holds are released.
    pub fn close_case(env: Env, officer: Address, case_id: u64) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        let mut case = open_case_of(&env, case_id)?;
        if env.storage().persistent().has(&DataKey::HeldCount(case_id)) {
            return Err(Error::OutstandingHolds);
        }
        case.open = false;
        env.storage().persistent().set(&DataKey::Case(case_id), &case);
        CaseClosed {
            case_id,
            officer,
            authority: case.authority,
            reference_hash: case.reference_hash,
        }
        .publish(&env);
        Ok(())
    }

    /// Fails unless the case is open and its authority is in `freeze_authorities`.
    pub fn freeze(env: Env, officer: Address, case_id: u64, account: Address) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        let case = open_case_of(&env, case_id)?;
        permits(&env, &DataKey::FreezeAuthorities, &case)?;
        freeze_account(&env, &officer, case_id, &case, account)
    }

    /// Releases only this case's hold, restoring prior authorization after the last hold.
    pub fn unfreeze(env: Env, officer: Address, case_id: u64, account: Address) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        let case = open_case_of(&env, case_id)?;
        let store = env.storage().persistent();
        let key = DataKey::Holds(account.clone());
        let mut holds: Holds = store.get(&key).ok_or(Error::HoldNotFound)?;
        let index = holds.cases.first_index_of(case_id).ok_or(Error::HoldNotFound)?;
        holds.cases.remove(index);
        change_held_count(&env, case_id, -1);
        if !holds.cases.is_empty() {
            store.set(&key, &holds);
            store.extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
            HoldReleased {
                case_id, account, officer, authority: case.authority,
                reference_hash: case.reference_hash, remaining: holds.cases.len(),
            }.publish(&env);
            return Ok(());
        }
        if holds.was_authorized {
            let sac = StellarAssetClient::new(&env, &token(&env));
            if authorization(&sac, &account)? == Some(false) {
                sac.set_authorized(&account, &true);
            }
        }
        store.remove(&key);
        Unfrozen {
            case_id,
            account,
            officer,
            authority: case.authority,
            reference_hash: case.reference_hash,
        }
        .publish(&env);
        Ok(())
    }

    /// Burns held funds under an open case with a clawback authority.
    pub fn clawback(
        env: Env,
        officer: Address,
        case_id: u64,
        account: Address,
        amount: i128,
    ) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let case = open_case_of(&env, case_id)?;
        permits(&env, &DataKey::ClawbackAuthorities, &case)?;
        if registered_escrow(&env).as_ref() == Some(&account) {
            return Err(Error::ProtectedEscrow);
        }
        if !env.storage().persistent().has(&DataKey::Holds(account.clone())) {
            return Err(Error::HoldNotFound);
        }
        StellarAssetClient::new(&env, &token(&env)).clawback(&account, &amount);
        ClawedBack {
            case_id,
            account,
            officer,
            authority: case.authority,
            reference_hash: case.reference_hash,
            amount,
        }
        .publish(&env);
        Ok(())
    }

    /// Fails unless the case is open and its authority is in `clawback_authorities`.
    /// Burns one open escrow trade's amount through the escrow's own `seize`, leaving other trades whole.
    pub fn seize(env: Env, officer: Address, case_id: u64, escrow: Address, trade_id: u64) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        let case = open_case_of(&env, case_id)?;
        permits(&env, &DataKey::ClawbackAuthorities, &case)?;
        if registered_escrow(&env).as_ref() != Some(&escrow) {
            return Err(Error::UnknownEscrow);
        }
        let (account, amount): (Address, i128) =
            env.invoke_contract(&escrow, &Symbol::new(&env, "seize"), (trade_id,).into_val(&env));
        Seized {
            case_id,
            account,
            escrow,
            trade_id,
            officer,
            authority: case.authority,
            reference_hash: case.reference_hash,
            amount,
        }
        .publish(&env);
        Ok(())
    }

    /// The most recently added active hold. Use `has_hold` to check a specific case.
    pub fn frozen_by(env: Env, account: Address) -> Option<u64> {
        let holds: Holds = env.storage().persistent().get(&DataKey::Holds(account))?;
        holds.cases.last()
    }

    pub fn has_hold(env: Env, case_id: u64, account: Address) -> bool {
        env.storage().persistent().get::<_, Holds>(&DataKey::Holds(account))
            .is_some_and(|holds| holds.cases.contains(case_id))
    }

    pub fn get_case(env: Env, case_id: u64) -> Option<Case> {
        env.storage().persistent().get(&DataKey::Case(case_id))
    }

    pub fn is_officer(env: Env, officer: Address) -> bool {
        env.storage().persistent().has(&DataKey::Officer(officer))
    }
}

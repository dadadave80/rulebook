#![no_std]
use soroban_sdk::{
    address_payload::AddressPayload,
    contract, contracterror, contractevent, contractimpl, contracttype,
    token::{StellarAssetClient, TokenClient},
    Address, BytesN, ContractExecutable, Env, IntoVal, Map, Symbol, TryFromVal, Val, Vec,
};

#[cfg(test)]
mod test;

const DAY: u32 = 17_280;
const BUMP_THRESHOLD: u32 = 7 * DAY;
const BUMP_TO: u32 = 30 * DAY;
const MAX_SUBJECTS: u32 = 20;
const UPGRADE_DELAY: u64 = 48 * 60 * 60;
const TRUSTLINE_MISSING: u32 = 13;

#[contracttype]
#[derive(Clone)]
pub struct Policy {
    pub freeze: Option<Vec<Symbol>>,
    pub unfreeze: Option<Vec<Symbol>>,
    pub clawback: Option<Vec<Symbol>>,
    pub unfreeze_hold_authorities: Option<Map<Symbol, Vec<Symbol>>>,
    pub clawback_requires_hold: Option<bool>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Case {
    pub authority: Symbol,
    pub reference_hash: BytesN<32>,
    pub opened_by: Address,
    pub subjects: Vec<Address>,
    pub open: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Upgrade {
    pub wasm_hash: BytesN<32>,
    pub execute_after: u64,
}

#[contracttype]
enum Key {
    Admin,
    Token,
    Escrow,
    Guard,
    Policy,
    PolicyHash,
    Upgrade,
    Officer(Address),
    Onboarded(Address),
    Case(u64),
    Closed(u64),
    Holds(u64),
    HoldCount(Address),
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
    RulePending = 10,
    SubjectNotInCase = 11,
    HoldExists = 12,
    HoldNotFound = 13,
    OutstandingHolds = 14,
    ProtectedAccount = 15,
    GuardDisabled = 16,
    HoldAuthorityNotPermitted = 17,
    ActiveHoldRequired = 18,
    UpgradePending = 100,
    UpgradeNotFound = 101,
    UpgradeTooEarly = 102,
    ArithmeticOverflow = 103,
    InvalidConfig = 104,
}

#[contractevent]
pub struct OfficerSet {
    #[topic]
    pub officer: Address,
    pub enabled: bool,
}
#[contractevent]
pub struct Authorized {
    #[topic]
    pub account: Address,
    pub officer: Address,
}
#[contractevent]
pub struct CaseOpened {
    #[topic]
    pub case_id: u64,
    pub officer: Address,
    pub authority: Symbol,
    pub reference_hash: BytesN<32>,
    pub subjects: Vec<Address>,
}
#[contractevent]
pub struct CaseClosed {
    #[topic]
    pub case_id: u64,
    pub officer: Address,
    pub authority: Symbol,
    pub reference_hash: BytesN<32>,
}
#[contractevent]
pub struct Frozen {
    #[topic]
    pub case_id: u64,
    #[topic]
    pub account: Address,
    pub officer: Address,
    pub authority: Symbol,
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
    pub authority: Symbol,
    pub reference_hash: BytesN<32>,
    pub hold_case_id: u64,
    pub remaining_holds: u32,
}
#[contractevent]
pub struct ClawedBack {
    #[topic]
    pub case_id: u64,
    #[topic]
    pub account: Address,
    pub officer: Address,
    pub authority: Symbol,
    pub reference_hash: BytesN<32>,
    pub amount: i128,
}
#[contractevent]
pub struct UpgradeScheduled {
    #[topic]
    pub wasm_hash: BytesN<32>,
    pub execute_after: u64,
}
#[contractevent]
pub struct UpgradeCancelled {
    #[topic]
    pub wasm_hash: BytesN<32>,
    pub execute_after: u64,
}
#[contractevent]
pub struct UpgradeExecuted {
    #[topic]
    pub wasm_hash: BytesN<32>,
    pub execute_after: u64,
}

fn bump_instance(env: &Env) {
    env.storage().instance().extend_ttl(BUMP_THRESHOLD, BUMP_TO);
}

fn read<T: TryFromVal<Env, Val>>(env: &Env, key: &Key) -> Option<T> {
    let storage = env.storage().persistent();
    let value = storage.get(key);
    if value.is_some() {
        storage.extend_ttl(key, BUMP_THRESHOLD, BUMP_TO);
    }
    value
}

fn write<T: IntoVal<Env, Val>>(env: &Env, key: &Key, value: &T) {
    let storage = env.storage().persistent();
    storage.set(key, value);
    storage.extend_ttl(key, BUMP_THRESHOLD, BUMP_TO);
}

fn admin(env: &Env) -> Address {
    env.storage().instance().get(&Key::Admin).unwrap()
}
fn token(env: &Env) -> Address {
    env.storage().instance().get(&Key::Token).unwrap()
}
fn policy(env: &Env) -> Policy {
    env.storage().instance().get(&Key::Policy).unwrap()
}

fn require_officer(env: &Env, officer: &Address) -> Result<(), Error> {
    officer.require_auth();
    bump_instance(env);
    read::<()>(env, &Key::Officer(officer.clone())).ok_or(Error::NotOfficer)
}

fn open_case_of(env: &Env, id: u64) -> Result<Case, Error> {
    let case = read(env, &Key::Case(id)).ok_or(Error::CaseNotFound)?;
    if read::<()>(env, &Key::Closed(id)).is_some() {
        return Err(Error::CaseNotOpen);
    }
    Ok(case)
}

fn permit(list: Option<Vec<Symbol>>, authority: &Symbol) -> Result<(), Error> {
    if list.ok_or(Error::RulePending)?.contains(authority) {
        Ok(())
    } else {
        Err(Error::AuthorityNotPermitted)
    }
}

fn check_subject(env: &Env, account: &Address, case: &Case) -> Result<(), Error> {
    if env
        .storage()
        .instance()
        .get::<_, Address>(&Key::Escrow)
        .as_ref()
        == Some(account)
    {
        return Err(Error::ProtectedAccount);
    }
    if !case.subjects.contains(account) {
        return Err(Error::SubjectNotInCase);
    }
    Ok(())
}

fn open(
    env: &Env,
    officer: &Address,
    id: u64,
    authority: Symbol,
    reference_hash: BytesN<32>,
    subjects: Vec<Address>,
) -> Result<Case, Error> {
    if read::<Case>(env, &Key::Case(id)).is_some() {
        return Err(Error::CaseExists);
    }
    if subjects.is_empty() || subjects.len() > MAX_SUBJECTS {
        return Err(Error::InvalidAccountCount);
    }
    let escrow: Option<Address> = env.storage().instance().get(&Key::Escrow);
    for (i, account) in subjects.iter().enumerate() {
        if Some(&account) == escrow.as_ref() {
            return Err(Error::ProtectedAccount);
        }
        if subjects.first_index_of(&account) != Some(i as u32) {
            return Err(Error::InvalidAccountCount);
        }
    }
    let p = policy(env);
    let lists = [p.freeze, p.unfreeze, p.clawback];
    if !lists.iter().flatten().any(|list| list.contains(&authority)) {
        return Err(if lists.iter().any(Option::is_none) {
            Error::RulePending
        } else {
            Error::AuthorityNotPermitted
        });
    }
    let case = Case {
        authority: authority.clone(),
        reference_hash: reference_hash.clone(),
        opened_by: officer.clone(),
        subjects: subjects.clone(),
        open: true,
    };
    write(env, &Key::Case(id), &case);
    CaseOpened {
        case_id: id,
        officer: officer.clone(),
        authority,
        reference_hash,
        subjects,
    }
    .publish(env);
    Ok(case)
}

fn holds(env: &Env, id: u64) -> Vec<Address> {
    read(env, &Key::Holds(id)).unwrap_or_else(|| Vec::new(env))
}

fn count(env: &Env, account: &Address) -> u32 {
    read(env, &Key::HoldCount(account.clone())).unwrap_or(0)
}

// With AUTH_REQUIRED a future classic trustline starts unauthorized. The on-chain hold still applies.
fn set_if_present(sac: &StellarAssetClient, account: &Address, authorized: bool) -> bool {
    match sac.try_set_authorized(account, &authorized) {
        Ok(Ok(())) => true,
        Err(Ok(e))
            if e == soroban_sdk::Error::from_contract_error(TRUSTLINE_MISSING)
                && matches!(
                    account.to_payload(),
                    Some(AddressPayload::AccountIdPublicKeyEd25519(_))
                ) =>
        {
            false
        }
        _ => {
            sac.set_authorized(account, &authorized);
            unreachable!()
        }
    }
}

fn freeze_account(
    env: &Env,
    officer: &Address,
    id: u64,
    case: &Case,
    account: Address,
) -> Result<(), Error> {
    let mut held = holds(env, id);
    if held.contains(&account) {
        return Err(Error::HoldExists);
    }
    let total = count(env, &account)
        .checked_add(1)
        .ok_or(Error::ArithmeticOverflow)?;
    let token = token(env);
    let present = set_if_present(&StellarAssetClient::new(env, &token), &account, false);
    let balance = if present {
        TokenClient::new(env, &token).balance(&account)
    } else {
        0
    };
    held.push_back(account.clone());
    write(env, &Key::Holds(id), &held);
    write(env, &Key::HoldCount(account.clone()), &total);
    Frozen {
        case_id: id,
        account,
        officer: officer.clone(),
        authority: case.authority.clone(),
        reference_hash: case.reference_hash.clone(),
        balance,
    }
    .publish(env);
    Ok(())
}

fn matching_upgrade(env: &Env, hash: &BytesN<32>) -> Result<Upgrade, Error> {
    env.storage()
        .instance()
        .get::<_, Upgrade>(&Key::Upgrade)
        .filter(|p| &p.wasm_hash == hash)
        .ok_or(Error::UpgradeNotFound)
}

#[contract]
pub struct CaseFreeze;

#[contractimpl]
impl CaseFreeze {
    pub fn __constructor(
        env: Env,
        admin: Address,
        token: Address,
        escrow: Option<Address>,
        guard: Option<Address>,
        policy_hash: BytesN<32>,
        policy: Policy,
    ) -> Result<(), Error> {
        let here = env.current_contract_address();
        let mut roles = soroban_sdk::vec![&env, here];
        if !matches!(
            admin.to_payload(),
            Some(AddressPayload::AccountIdPublicKeyEd25519(_))
        ) {
            return Err(Error::InvalidConfig);
        }
        for a in [Some(&token), escrow.as_ref(), guard.as_ref()]
            .into_iter()
            .flatten()
        {
            if roles.contains(a)
                || !matches!(a.to_payload(), Some(AddressPayload::ContractIdHash(_)))
            {
                return Err(Error::InvalidConfig);
            }
            roles.push_back(a.clone());
        }
        let s = env.storage().instance();
        s.set(&Key::Admin, &admin);
        s.set(&Key::Token, &token);
        if let Some(a) = escrow {
            s.set(&Key::Escrow, &a);
        }
        if let Some(a) = guard {
            s.set(&Key::Guard, &a);
        }
        s.set(&Key::Policy, &policy);
        s.set(&Key::PolicyHash, &policy_hash);
        bump_instance(&env);
        Ok(())
    }

    pub fn policy_hash(env: Env) -> BytesN<32> {
        env.storage().instance().get(&Key::PolicyHash).unwrap()
    }
    pub fn pending_upgrade(env: Env) -> Option<Upgrade> {
        env.storage().instance().get(&Key::Upgrade)
    }
    pub fn schedule_upgrade(env: Env, wasm_hash: BytesN<32>) -> Result<(), Error> {
        admin(&env).require_auth();
        let s = env.storage().instance();
        if s.has(&Key::Upgrade) {
            return Err(Error::UpgradePending);
        }
        env.executable_refs()
            .set(&soroban_sdk::String::from_str(&env, "staged"), &wasm_hash);
        let execute_after = env
            .ledger()
            .timestamp()
            .checked_add(UPGRADE_DELAY)
            .ok_or(Error::ArithmeticOverflow)?;
        s.set(
            &Key::Upgrade,
            &Upgrade {
                wasm_hash: wasm_hash.clone(),
                execute_after,
            },
        );
        bump_instance(&env);
        UpgradeScheduled {
            wasm_hash,
            execute_after,
        }
        .publish(&env);
        Ok(())
    }
    pub fn cancel_upgrade(env: Env, wasm_hash: BytesN<32>) -> Result<(), Error> {
        admin(&env).require_auth();
        let p = matching_upgrade(&env, &wasm_hash)?;
        env.storage().instance().remove(&Key::Upgrade);
        bump_instance(&env);
        UpgradeCancelled {
            wasm_hash,
            execute_after: p.execute_after,
        }
        .publish(&env);
        Ok(())
    }
    pub fn execute_upgrade(env: Env, wasm_hash: BytesN<32>) -> Result<(), Error> {
        let p = matching_upgrade(&env, &wasm_hash)?;
        if env.ledger().timestamp() < p.execute_after {
            return Err(Error::UpgradeTooEarly);
        }
        env.storage().instance().remove(&Key::Upgrade);
        bump_instance(&env);
        env.deployer()
            .update_current_contract(ContractExecutable::Wasm(wasm_hash.clone()));
        UpgradeExecuted {
            wasm_hash,
            execute_after: p.execute_after,
        }
        .publish(&env);
        Ok(())
    }
    pub fn set_officer(env: Env, officer: Address, enabled: bool) -> Result<(), Error> {
        let admin = admin(&env);
        admin.require_auth();
        if officer == admin {
            return Err(Error::AdminCannotBeOfficer);
        }
        let key = Key::Officer(officer.clone());
        if enabled {
            write(&env, &key, &());
        } else {
            env.storage().persistent().remove(&key);
        }
        bump_instance(&env);
        OfficerSet { officer, enabled }.publish(&env);
        Ok(())
    }
    pub fn is_officer(env: Env, officer: Address) -> bool {
        bump_instance(&env);
        read::<()>(&env, &Key::Officer(officer)).is_some()
    }
    pub fn authorize(env: Env, officer: Address, account: Address) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        if count(&env, &account) > 0 {
            return Err(Error::AccountFrozen);
        }
        StellarAssetClient::new(&env, &token(&env)).set_authorized(&account, &true);
        write(&env, &Key::Onboarded(account.clone()), &());
        Authorized { account, officer }.publish(&env);
        Ok(())
    }
    pub fn open_case(
        env: Env,
        officer: Address,
        case_id: u64,
        authority: Symbol,
        reference_hash: BytesN<32>,
        subjects: Vec<Address>,
    ) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        open(&env, &officer, case_id, authority, reference_hash, subjects)?;
        Ok(())
    }
    pub fn open_case_and_freeze(
        env: Env,
        officer: Address,
        case_id: u64,
        authority: Symbol,
        reference_hash: BytesN<32>,
        accounts: Vec<Address>,
    ) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        let case = open(&env, &officer, case_id, authority, reference_hash, accounts)?;
        permit(policy(&env).freeze, &case.authority)?;
        for account in case.subjects.iter() {
            freeze_account(&env, &officer, case_id, &case, account)?;
        }
        Ok(())
    }
    pub fn freeze(env: Env, officer: Address, case_id: u64, account: Address) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        let case = open_case_of(&env, case_id)?;
        check_subject(&env, &account, &case)?;
        permit(policy(&env).freeze, &case.authority)?;
        freeze_account(&env, &officer, case_id, &case, account)
    }
    pub fn unfreeze(
        env: Env,
        officer: Address,
        case_id: u64,
        hold_case_id: u64,
        account: Address,
    ) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        let case = open_case_of(&env, case_id)?;
        check_subject(&env, &account, &case)?;
        let policy = policy(&env);
        permit(policy.unfreeze, &case.authority)?;
        let mut held = holds(&env, hold_case_id);
        let index = held.first_index_of(&account).ok_or(Error::HoldNotFound)?;
        let original: Case = read(&env, &Key::Case(hold_case_id)).ok_or(Error::CaseNotFound)?;
        let allowed = policy
            .unfreeze_hold_authorities
            .and_then(|map| map.get(case.authority.clone()))
            .ok_or(Error::RulePending)?;
        if !allowed.contains(&original.authority) {
            return Err(Error::HoldAuthorityNotPermitted);
        }
        let remaining_holds = count(&env, &account)
            .checked_sub(1)
            .ok_or(Error::ArithmeticOverflow)?;
        held.remove_unchecked(index);
        write(&env, &Key::Holds(hold_case_id), &held);
        write(&env, &Key::HoldCount(account.clone()), &remaining_holds);
        if remaining_holds == 0 && read::<()>(&env, &Key::Onboarded(account.clone())).is_some() {
            set_if_present(&StellarAssetClient::new(&env, &token(&env)), &account, true);
        }
        Unfrozen {
            case_id,
            account,
            officer,
            authority: case.authority,
            reference_hash: case.reference_hash,
            hold_case_id,
            remaining_holds,
        }
        .publish(&env);
        Ok(())
    }
    pub fn clawback(
        env: Env,
        officer: Address,
        case_id: u64,
        account: Address,
        amount: i128,
    ) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        let case = open_case_of(&env, case_id)?;
        check_subject(&env, &account, &case)?;
        let p = policy(&env);
        permit(p.clawback, &case.authority)?;
        if p.clawback_requires_hold.ok_or(Error::RulePending)? && count(&env, &account) == 0 {
            return Err(Error::ActiveHoldRequired);
        }
        if amount <= 0 {
            return Err(Error::InvalidAmount);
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
    pub fn close_case(env: Env, officer: Address, case_id: u64) -> Result<(), Error> {
        require_officer(&env, &officer)?;
        let case = open_case_of(&env, case_id)?;
        if !holds(&env, case_id).is_empty() {
            return Err(Error::OutstandingHolds);
        }
        write(&env, &Key::Closed(case_id), &());
        CaseClosed {
            case_id,
            officer,
            authority: case.authority,
            reference_hash: case.reference_hash,
        }
        .publish(&env);
        Ok(())
    }
    pub fn get_case(env: Env, case_id: u64) -> Option<Case> {
        bump_instance(&env);
        let mut case: Case = read(&env, &Key::Case(case_id))?;
        case.open = read::<()>(&env, &Key::Closed(case_id)).is_none();
        Some(case)
    }
    pub fn has_hold(env: Env, case_id: u64, account: Address) -> bool {
        bump_instance(&env);
        holds(&env, case_id).contains(account)
    }
    pub fn hold_count(env: Env, account: Address) -> u32 {
        bump_instance(&env);
        count(&env, &account)
    }
    pub fn mint_from_guard(env: Env, to: Address, amount: i128) -> Result<(), Error> {
        let guard: Address = env
            .storage()
            .instance()
            .get(&Key::Guard)
            .ok_or(Error::GuardDisabled)?;
        guard.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        if count(&env, &to) > 0 {
            return Err(Error::AccountFrozen);
        }
        bump_instance(&env);
        // The AUTH_REQUIRED SAC also enforces recipient authorization on mint.
        StellarAssetClient::new(&env, &token(&env)).mint(&to, &amount);
        Ok(())
    }
}

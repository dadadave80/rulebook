#![no_std]
use soroban_sdk::{
    address_payload::AddressPayload, contract, contractclient, contracterror, contractevent,
    contractimpl, contracttype, symbol_short, xdr::ToXdr, Address, Bytes, BytesN,
    ContractExecutable, Env, String, I256,
};

#[cfg(test)]
mod test;

const DAY: u32 = 17_280;
const UPGRADE_DELAY: u64 = 48 * 3600;
type Key = BytesN<32>;

#[contractclient(name = "CaseClient")]
pub trait CaseMint {
    fn mint_from_guard(env: Env, to: Address, amount: i128);
}

#[contracttype]
enum DataKey {
    Admin,
    Minter,
    CaseFreeze,
    Token,
    PolicyHash,
    MinReserveBps,
    MaxAgeSecs,
    Custodian,
    Report,
    IssuedUpper,
    PendingUpgrade,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Report {
    pub amount: i128,
    pub observed_at: u64,
    pub epoch: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Upgrade {
    pub wasm_hash: BytesN<32>,
    pub execute_after: u64,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    InvalidAmount = 1,
    InvalidObservationTime = 2,
    ReportNotNewer = 3,
    CustodianRevoked = 4,
    MissingReport = 5,
    StaleReport = 6,
    InsufficientReserves = 7,
    RulePending = 10,
    UpgradePending = 100,
    UpgradeNotFound = 101,
    UpgradeTooEarly = 102,
    ArithmeticOverflow = 103,
    InvalidConfig = 104,
}

#[contractevent]
pub struct CustodianSet {
    #[topic]
    pub epoch: u32,
    pub key: Option<BytesN<32>>,
}

#[contractevent]
pub struct ReservesAttested {
    #[topic]
    pub epoch: u32,
    pub amount: i128,
    pub observed_at: u64,
}

#[contractevent]
pub struct Minted {
    #[topic]
    pub to: Address,
    pub amount: i128,
    pub issued_upper: i128,
    pub observed_at: u64,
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

fn require_admin(env: &Env) {
    let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
    admin.require_auth();
}

fn bump(env: &Env) {
    env.storage().instance().extend_ttl(7 * DAY, 30 * DAY);
}

fn active_custodian(env: &Env) -> Result<(u32, Key), Error> {
    let (epoch, key) = ReserveGuard::get_custodian(env.clone());
    Ok((epoch, key.ok_or(Error::CustodianRevoked)?))
}

fn message(env: &Env, amount: i128, observed_at: u64, epoch: u32) -> Bytes {
    let token: Address = env.storage().instance().get(&DataKey::Token).unwrap();
    (
        symbol_short!("RBRES1"),
        env.ledger().network_id(),
        env.current_contract_address(),
        token,
        amount,
        observed_at,
        epoch,
    )
        .to_xdr(env)
}

fn fresh(env: &Env, observed_at: u64) -> bool {
    let max_age: u64 = env.storage().instance().get(&DataKey::MaxAgeSecs).unwrap();
    env.ledger()
        .timestamp()
        .checked_sub(observed_at)
        .is_some_and(|age| age <= max_age)
}

fn proposal(env: &Env, wasm_hash: &Key) -> Result<Upgrade, Error> {
    ReserveGuard::pending_upgrade(env.clone())
        .filter(|p| p.wasm_hash == *wasm_hash)
        .ok_or(Error::UpgradeNotFound)
}

#[contract]
pub struct ReserveGuard;

#[contractimpl]
impl ReserveGuard {
    #[allow(clippy::too_many_arguments)]
    pub fn __constructor(
        env: Env,
        admin: Address,
        minter: Address,
        case_freeze: Address,
        token: Address,
        policy_hash: BytesN<32>,
        min_reserve_bps: Option<u32>,
        max_age_secs: u64,
        custodian_key: Option<BytesN<32>>,
    ) -> Result<(), Error> {
        let here = env.current_contract_address();
        if max_age_secs == 0
            || min_reserve_bps == Some(0)
            || !matches!(
                admin.to_payload(),
                Some(AddressPayload::AccountIdPublicKeyEd25519(_))
            )
            || !matches!(
                case_freeze.to_payload(),
                Some(AddressPayload::ContractIdHash(_))
            )
            || !matches!(token.to_payload(), Some(AddressPayload::ContractIdHash(_)))
            || here == case_freeze
            || here == token
            || token == case_freeze
            || minter == admin
            || minter == case_freeze
            || minter == token
            || minter == here
        {
            return Err(Error::InvalidConfig);
        }
        let store = env.storage().instance();
        store.set(&DataKey::Admin, &admin);
        store.set(&DataKey::Minter, &minter);
        store.set(&DataKey::CaseFreeze, &case_freeze);
        store.set(&DataKey::Token, &token);
        store.set(&DataKey::PolicyHash, &policy_hash);
        store.set(&DataKey::MinReserveBps, &min_reserve_bps);
        store.set(&DataKey::MaxAgeSecs, &max_age_secs);
        store.set(
            &DataKey::Custodian,
            &(u32::from(custodian_key.is_some()), custodian_key),
        );
        store.set(&DataKey::IssuedUpper, &0i128);
        bump(&env);
        Ok(())
    }

    pub fn policy_hash(env: Env) -> BytesN<32> {
        bump(&env);
        env.storage().instance().get(&DataKey::PolicyHash).unwrap()
    }

    pub fn get_custodian(env: Env) -> (u32, Option<BytesN<32>>) {
        bump(&env);
        env.storage().instance().get(&DataKey::Custodian).unwrap()
    }

    pub fn set_custodian(env: Env, key: Option<BytesN<32>>) -> Result<(), Error> {
        require_admin(&env);
        let epoch = Self::get_custodian(env.clone())
            .0
            .checked_add(1)
            .ok_or(Error::ArithmeticOverflow)?;
        env.storage()
            .instance()
            .set(&DataKey::Custodian, &(epoch, key.clone()));
        CustodianSet { epoch, key }.publish(&env);
        Ok(())
    }

    pub fn reserve_message(env: Env, amount: i128, observed_at: u64) -> Result<Bytes, Error> {
        let (epoch, _) = active_custodian(&env)?;
        Ok(message(&env, amount, observed_at, epoch))
    }

    pub fn attest_reserves(
        env: Env,
        amount: i128,
        observed_at: u64,
        signature: BytesN<64>,
    ) -> Result<(), Error> {
        let (epoch, key) = active_custodian(&env)?;
        if amount < 0 {
            return Err(Error::InvalidAmount);
        }
        if !fresh(&env, observed_at) {
            return Err(Error::InvalidObservationTime);
        }
        if env
            .storage()
            .instance()
            .get::<_, Report>(&DataKey::Report)
            .is_some_and(|r| observed_at <= r.observed_at)
        {
            return Err(Error::ReportNotNewer);
        }
        env.crypto()
            .ed25519_verify(&key, &message(&env, amount, observed_at, epoch), &signature);
        env.storage().instance().set(
            &DataKey::Report,
            &Report {
                amount,
                observed_at,
                epoch,
            },
        );
        ReservesAttested {
            epoch,
            amount,
            observed_at,
        }
        .publish(&env);
        Ok(())
    }

    pub fn get_reserves(env: Env) -> Option<Report> {
        bump(&env);
        env.storage().instance().get(&DataKey::Report)
    }

    pub fn issued_upper(env: Env) -> i128 {
        bump(&env);
        env.storage().instance().get(&DataKey::IssuedUpper).unwrap()
    }

    pub fn mint(env: Env, to: Address, amount: i128) -> Result<(), Error> {
        let store = env.storage().instance();
        let minter: Address = store.get(&DataKey::Minter).unwrap();
        minter.require_auth();
        let ratio: Option<u32> = store.get(&DataKey::MinReserveBps).unwrap();
        let bps = ratio.ok_or(Error::RulePending)?;
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let (epoch, _) = active_custodian(&env)?;
        let report = store
            .get::<_, Report>(&DataKey::Report)
            .filter(|r| r.epoch == epoch)
            .ok_or(Error::MissingReport)?;
        if !fresh(&env, report.observed_at) {
            return Err(Error::StaleReport);
        }
        let post = store
            .get::<_, i128>(&DataKey::IssuedUpper)
            .unwrap()
            .checked_add(amount)
            .ok_or(Error::ArithmeticOverflow)?;
        // Both products fit in 160 bits. Compare exactly, including a fractional base unit of required reserve.
        let reserves = I256::from_i128(&env, report.amount).mul(&I256::from_i32(&env, 10_000));
        let required = I256::from_i128(&env, post).mul(&I256::from_i128(&env, i128::from(bps)));
        if reserves < required {
            return Err(Error::InsufficientReserves);
        }
        let case = store.get(&DataKey::CaseFreeze).unwrap();
        CaseClient::new(&env, &case).mint_from_guard(&to, &amount);
        store.set(&DataKey::IssuedUpper, &post);
        Minted {
            to,
            amount,
            issued_upper: post,
            observed_at: report.observed_at,
        }
        .publish(&env);
        Ok(())
    }

    pub fn schedule_upgrade(env: Env, wasm_hash: BytesN<32>) -> Result<(), Error> {
        require_admin(&env);
        if Self::pending_upgrade(env.clone()).is_some() {
            return Err(Error::UpgradePending);
        }
        let execute_after = env
            .ledger()
            .timestamp()
            .checked_add(UPGRADE_DELAY)
            .ok_or(Error::ArithmeticOverflow)?;
        // The host verifies the candidate Wasm exists. This tag is never the guard's own executable.
        env.executable_refs()
            .set(&String::from_str(&env, "staged"), &wasm_hash);
        env.storage().instance().set(
            &DataKey::PendingUpgrade,
            &Upgrade {
                wasm_hash: wasm_hash.clone(),
                execute_after,
            },
        );
        UpgradeScheduled {
            wasm_hash,
            execute_after,
        }
        .publish(&env);
        Ok(())
    }

    pub fn pending_upgrade(env: Env) -> Option<Upgrade> {
        bump(&env);
        env.storage().instance().get(&DataKey::PendingUpgrade)
    }

    pub fn cancel_upgrade(env: Env, wasm_hash: BytesN<32>) -> Result<(), Error> {
        require_admin(&env);
        let pending = proposal(&env, &wasm_hash)?;
        env.storage().instance().remove(&DataKey::PendingUpgrade);
        UpgradeCancelled {
            wasm_hash,
            execute_after: pending.execute_after,
        }
        .publish(&env);
        Ok(())
    }

    pub fn execute_upgrade(env: Env, wasm_hash: BytesN<32>) -> Result<(), Error> {
        let pending = proposal(&env, &wasm_hash)?;
        if env.ledger().timestamp() < pending.execute_after {
            return Err(Error::UpgradeTooEarly);
        }
        env.storage().instance().remove(&DataKey::PendingUpgrade);
        env.deployer()
            .update_current_contract(ContractExecutable::Wasm(wasm_hash.clone()));
        UpgradeExecuted {
            wasm_hash,
            execute_after: pending.execute_after,
        }
        .publish(&env);
        Ok(())
    }
}

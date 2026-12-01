#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, symbol_short,
    token::{StellarAssetClient, TokenClient},
    xdr::ToXdr,
    Address, Bytes, BytesN, ContractExecutable, Env, String, Symbol,
};

#[cfg(test)]
mod test;

const DAY: u32 = 17_280;
const MAX_TRADE_SECS: u64 = 7 * 86_400;
const UPGRADE_DELAY: u64 = 48 * 3600;
type Key = BytesN<32>;
type Attester = (u32, Option<Key>);

#[contracttype]
enum DataKey {
    Admin,
    Token,
    PolicyHash,
    IdentityEnabled,
    Attester,
    NextTradeId,
    Trade(u64),
    PendingUpgrade,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Trade {
    pub seller: Address,
    pub buyer: Address,
    pub amount: i128,
    pub expiry: u64,
    pub status: Symbol,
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
    InvalidExpiry = 2,
    TradeNotFound = 3,
    TradeNotOpen = 4,
    Expired = 5,
    NotExpired = 6,
    AttestationMismatch = 7,
    SellerFrozen = 8,
    BuyerFrozen = 9,
    RulePending = 10,
    AttesterRevoked = 11,
    SameParty = 12,
    UpgradePending = 100,
    UpgradeNotFound = 101,
    UpgradeTooEarly = 102,
    ArithmeticOverflow = 103,
    InvalidConfig = 104,
}

#[contractevent]
pub struct AttesterSet {
    #[topic]
    pub epoch: u32,
    pub key: Option<BytesN<32>>,
}

#[contractevent]
pub struct TradeOpened {
    #[topic]
    pub trade_id: u64,
    pub seller: Address,
    pub buyer: Address,
    pub amount: i128,
    pub expiry: u64,
}

#[contractevent]
pub struct TradeReleased {
    #[topic]
    pub trade_id: u64,
    pub buyer: Address,
    pub amount: i128,
    pub epoch: u32,
}

#[contractevent]
pub struct TradeRefunded {
    #[topic]
    pub trade_id: u64,
    pub seller: Address,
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

fn token(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Token).unwrap()
}

fn require_admin(env: &Env) {
    let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
    admin.require_auth();
}

fn bump(env: &Env) {
    env.storage().instance().extend_ttl(7 * DAY, 30 * DAY);
}

fn active_attester(env: &Env) -> Result<(u32, Key), Error> {
    let store = env.storage().instance();
    let enabled: bool = store.get(&DataKey::IdentityEnabled).unwrap();
    if !enabled {
        return Err(Error::RulePending);
    }
    let (epoch, key): Attester = store.get(&DataKey::Attester).unwrap();
    Ok((epoch, key.ok_or(Error::AttesterRevoked)?))
}

fn open_trade_of(env: &Env, trade_id: u64) -> Result<Trade, Error> {
    let trade = P2pEscrow::get_trade(env.clone(), trade_id).ok_or(Error::TradeNotFound)?;
    if trade.status != symbol_short!("Open") {
        return Err(Error::TradeNotOpen);
    }
    Ok(trade)
}

fn check_parties(env: &Env, seller: &Address, buyer: &Address) -> Result<(), Error> {
    if buyer == seller || buyer == &env.current_contract_address() {
        return Err(Error::SameParty);
    }
    Ok(())
}

fn message(env: &Env, trade_id: u64, trade: &Trade, token: &Address, epoch: u32) -> Bytes {
    (
        symbol_short!("RBREL2"),
        env.ledger().network_id(),
        env.current_contract_address(),
        trade_id,
        trade.buyer.clone(),
        trade.amount,
        token.clone(),
        trade.expiry,
        epoch,
        true,
    )
        .to_xdr(env)
}

fn proposal(env: &Env, wasm_hash: &Key) -> Result<Upgrade, Error> {
    P2pEscrow::pending_upgrade(env.clone())
        .filter(|p| p.wasm_hash == *wasm_hash)
        .ok_or(Error::UpgradeNotFound)
}

#[contract]
pub struct P2pEscrow;

#[contractimpl]
impl P2pEscrow {
    pub fn __constructor(
        env: Env,
        admin: Address,
        token: Address,
        policy_hash: BytesN<32>,
        identity_enabled: bool,
        attester_key: Option<BytesN<32>>,
    ) -> Result<(), Error> {
        if admin == token
            || admin == env.current_contract_address()
            || token == env.current_contract_address()
        {
            return Err(Error::InvalidConfig);
        }
        let store = env.storage().instance();
        store.set(&DataKey::Admin, &admin);
        store.set(&DataKey::Token, &token);
        store.set(&DataKey::PolicyHash, &policy_hash);
        store.set(&DataKey::IdentityEnabled, &identity_enabled);
        store.set(
            &DataKey::Attester,
            &(u32::from(attester_key.is_some()), attester_key),
        );
        store.set(&DataKey::NextTradeId, &1u64);
        bump(&env);
        Ok(())
    }

    pub fn policy_hash(env: Env) -> BytesN<32> {
        env.storage().instance().get(&DataKey::PolicyHash).unwrap()
    }

    pub fn get_attester(env: Env) -> (u32, Option<BytesN<32>>) {
        env.storage().instance().get(&DataKey::Attester).unwrap()
    }

    pub fn set_attester(env: Env, key: Option<BytesN<32>>) -> Result<(), Error> {
        require_admin(&env);
        let epoch = Self::get_attester(env.clone())
            .0
            .checked_add(1)
            .ok_or(Error::ArithmeticOverflow)?;
        env.storage()
            .instance()
            .set(&DataKey::Attester, &(epoch, key.clone()));
        bump(&env);
        AttesterSet { epoch, key }.publish(&env);
        Ok(())
    }

    pub fn get_trade(env: Env, trade_id: u64) -> Option<Trade> {
        let key = DataKey::Trade(trade_id);
        let store = env.storage().persistent();
        let trade = store.get(&key);
        if trade.is_some() {
            store.extend_ttl(&key, 7 * DAY, 30 * DAY);
        }
        bump(&env);
        trade
    }

    pub fn open_trade(
        env: Env,
        seller: Address,
        buyer: Address,
        amount: i128,
        expiry: u64,
    ) -> Result<u64, Error> {
        seller.require_auth();
        active_attester(&env)?;
        check_parties(&env, &seller, &buyer)?;
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let now = env.ledger().timestamp();
        if expiry <= now || expiry - now > MAX_TRADE_SECS {
            return Err(Error::InvalidExpiry);
        }
        let store = env.storage().instance();
        let trade_id: u64 = store.get(&DataKey::NextTradeId).unwrap();
        let next = trade_id.checked_add(1).ok_or(Error::ArithmeticOverflow)?;
        store.set(&DataKey::NextTradeId, &next);
        TokenClient::new(&env, &token(&env)).transfer(
            &seller,
            env.current_contract_address(),
            &amount,
        );
        let trade = Trade {
            seller: seller.clone(),
            buyer: buyer.clone(),
            amount,
            expiry,
            status: symbol_short!("Open"),
        };
        let key = DataKey::Trade(trade_id);
        env.storage().persistent().set(&key, &trade);
        env.storage()
            .persistent()
            .extend_ttl(&key, 7 * DAY, 30 * DAY);
        bump(&env);
        TradeOpened {
            trade_id,
            seller,
            buyer,
            amount,
            expiry,
        }
        .publish(&env);
        Ok(trade_id)
    }

    pub fn release_message(env: Env, trade_id: u64) -> Result<Bytes, Error> {
        let (epoch, _) = active_attester(&env)?;
        let trade = open_trade_of(&env, trade_id)?;
        check_parties(&env, &trade.seller, &trade.buyer)?;
        Ok(message(&env, trade_id, &trade, &token(&env), epoch))
    }

    pub fn release(
        env: Env,
        trade_id: u64,
        attestation: Bytes,
        signature: BytesN<64>,
    ) -> Result<(), Error> {
        let (epoch, key) = active_attester(&env)?;
        let mut trade = open_trade_of(&env, trade_id)?;
        check_parties(&env, &trade.seller, &trade.buyer)?;
        if env.ledger().timestamp() >= trade.expiry {
            return Err(Error::Expired);
        }
        let token = token(&env);
        let sac = StellarAssetClient::new(&env, &token);
        if !sac.authorized(&trade.seller) {
            return Err(Error::SellerFrozen);
        }
        if !sac.authorized(&trade.buyer) {
            return Err(Error::BuyerFrozen);
        }
        let expected = message(&env, trade_id, &trade, &token, epoch);
        if attestation != expected {
            return Err(Error::AttestationMismatch);
        }
        env.crypto().ed25519_verify(&key, &expected, &signature);
        trade.status = symbol_short!("Released");
        env.storage()
            .persistent()
            .set(&DataKey::Trade(trade_id), &trade);
        TokenClient::new(&env, &token).transfer(
            &env.current_contract_address(),
            &trade.buyer,
            &trade.amount,
        );
        TradeReleased {
            trade_id,
            buyer: trade.buyer,
            amount: trade.amount,
            epoch,
        }
        .publish(&env);
        Ok(())
    }

    pub fn refund(env: Env, trade_id: u64) -> Result<(), Error> {
        let mut trade = open_trade_of(&env, trade_id)?;
        if env.ledger().timestamp() < trade.expiry {
            return Err(Error::NotExpired);
        }
        trade.status = symbol_short!("Refunded");
        env.storage()
            .persistent()
            .set(&DataKey::Trade(trade_id), &trade);
        TokenClient::new(&env, &token(&env)).transfer(
            &env.current_contract_address(),
            &trade.seller,
            &trade.amount,
        );
        TradeRefunded {
            trade_id,
            seller: trade.seller,
            amount: trade.amount,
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
        // The host verifies the candidate Wasm exists. This tag is never the escrow's own executable.
        env.executable_refs()
            .set(&String::from_str(&env, "staged"), &wasm_hash);
        env.storage().instance().set(
            &DataKey::PendingUpgrade,
            &Upgrade {
                wasm_hash: wasm_hash.clone(),
                execute_after,
            },
        );
        bump(&env);
        UpgradeScheduled {
            wasm_hash,
            execute_after,
        }
        .publish(&env);
        Ok(())
    }

    pub fn pending_upgrade(env: Env) -> Option<Upgrade> {
        env.storage().instance().get(&DataKey::PendingUpgrade)
    }

    pub fn cancel_upgrade(env: Env, wasm_hash: BytesN<32>) -> Result<(), Error> {
        require_admin(&env);
        let pending = proposal(&env, &wasm_hash)?;
        env.storage().instance().remove(&DataKey::PendingUpgrade);
        bump(&env);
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
        bump(&env);
        UpgradeExecuted {
            wasm_hash,
            execute_after: pending.execute_after,
        }
        .publish(&env);
        Ok(())
    }
}

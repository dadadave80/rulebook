#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, symbol_short,
    token::{StellarAssetClient, TokenClient},
    xdr::ToXdr,
    Address, Bytes, BytesN, Env, Symbol,
};

#[cfg(test)]
mod test;

const DAY: u32 = 17_280;
const BUMP_THRESHOLD: u32 = 7 * DAY;
const BUMP_TO: u32 = 30 * DAY;
const MAX_TRADE_SECS: u64 = 7 * 86_400;
const RELEASE_TAG: Symbol = symbol_short!("RBREL1");

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    CaseFreeze,
    Token,
    AttesterPublicKey,
    NextTradeId,
    Trade(u64),
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum TradeStatus {
    Open,
    Released,
    Refunded,
    Seized,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Trade {
    pub seller: Address,
    pub buyer: Address,
    pub amount: i128,
    pub expiry: u64,
    pub status: TradeStatus,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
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
}

#[contractevent]
pub struct TradeRefunded {
    #[topic]
    pub trade_id: u64,
    pub seller: Address,
    pub amount: i128,
}

#[contractevent]
pub struct TradeSeized {
    #[topic]
    pub trade_id: u64,
    pub seller: Address,
    pub amount: i128,
}

fn token(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Token).unwrap()
}

fn open_trade_of(env: &Env, trade_id: u64) -> Result<Trade, Error> {
    let key = DataKey::Trade(trade_id);
    let trade: Trade = env.storage().persistent().get(&key).ok_or(Error::TradeNotFound)?;
    if trade.status != TradeStatus::Open {
        return Err(Error::TradeNotOpen);
    }
    env.storage().persistent().extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
    env.storage().instance().extend_ttl(BUMP_THRESHOLD, BUMP_TO);
    Ok(trade)
}

/// The bytes the attester signs: purpose tag, network, this contract, trade ID, buyer and expiry.
fn message(env: &Env, trade_id: u64, buyer: &Address, expiry: u64) -> Bytes {
    (
        RELEASE_TAG,
        env.ledger().network_id(),
        env.current_contract_address(),
        trade_id,
        buyer.clone(),
        expiry,
    )
        .to_xdr(env)
}

fn settle(env: &Env, trade_id: u64, mut trade: Trade, status: TradeStatus) {
    trade.status = status;
    env.storage().persistent().set(&DataKey::Trade(trade_id), &trade);
}

#[contract]
pub struct P2pEscrow;

#[contractimpl]
impl P2pEscrow {
    /// `case_freeze` is the only address allowed to call `seize`.
    pub fn __constructor(env: Env, case_freeze: Address, token: Address, attester_public_key: BytesN<32>) {
        let s = env.storage().instance();
        s.set(&DataKey::CaseFreeze, &case_freeze);
        s.set(&DataKey::Token, &token);
        s.set(&DataKey::AttesterPublicKey, &attester_public_key);
    }

    /// Moves `amount` from the seller into escrow until release or refund.
    pub fn open_trade(env: Env, seller: Address, buyer: Address, amount: i128, expiry: u64) -> Result<u64, Error> {
        seller.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        let now = env.ledger().timestamp();
        if expiry <= now || expiry - now > MAX_TRADE_SECS {
            return Err(Error::InvalidExpiry);
        }
        let s = env.storage().instance();
        let trade_id: u64 = s.get(&DataKey::NextTradeId).unwrap_or(1);
        s.set(&DataKey::NextTradeId, &(trade_id + 1));
        s.extend_ttl(BUMP_THRESHOLD, BUMP_TO);

        TokenClient::new(&env, &token(&env)).transfer(&seller, env.current_contract_address(), &amount);

        let trade = Trade { seller: seller.clone(), buyer: buyer.clone(), amount, expiry, status: TradeStatus::Open };
        let key = DataKey::Trade(trade_id);
        env.storage().persistent().set(&key, &trade);
        env.storage().persistent().extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
        TradeOpened { trade_id, seller, buyer, amount, expiry }.publish(&env);
        Ok(trade_id)
    }

    /// Verifies the attester's ed25519 signature over the trade ID, buyer and expiry before releasing.
    /// The signed bytes are `release_message(trade_id)`. Anyone may submit; the signature is the authorisation.
    pub fn release(env: Env, trade_id: u64, attestation: Bytes, signature: BytesN<64>) -> Result<(), Error> {
        let trade = open_trade_of(&env, trade_id)?;
        if env.ledger().timestamp() >= trade.expiry {
            return Err(Error::Expired);
        }
        let token = token(&env);
        if !StellarAssetClient::new(&env, &token).authorized(&trade.seller) {
            return Err(Error::SellerFrozen);
        }
        let expected = message(&env, trade_id, &trade.buyer, trade.expiry);
        if attestation != expected {
            return Err(Error::AttestationMismatch);
        }
        let pk: BytesN<32> = env.storage().instance().get(&DataKey::AttesterPublicKey).unwrap();
        env.crypto().ed25519_verify(&pk, &expected, &signature);

        let (buyer, amount) = (trade.buyer.clone(), trade.amount);
        settle(&env, trade_id, trade, TradeStatus::Released);
        TokenClient::new(&env, &token).transfer(&env.current_contract_address(), &buyer, &amount);
        TradeReleased { trade_id, buyer, amount }.publish(&env);
        Ok(())
    }

    /// Allowed only after expiry. Pays the stored seller, so anyone may call it.
    pub fn refund(env: Env, trade_id: u64) -> Result<(), Error> {
        let trade = open_trade_of(&env, trade_id)?;
        if env.ledger().timestamp() < trade.expiry {
            return Err(Error::NotExpired);
        }
        let (seller, amount) = (trade.seller.clone(), trade.amount);
        settle(&env, trade_id, trade, TradeStatus::Refunded);
        TokenClient::new(&env, &token(&env)).transfer(&env.current_contract_address(), &seller, &amount);
        TradeRefunded { trade_id, seller, amount }.publish(&env);
        Ok(())
    }

    /// `case_freeze` only, under a case it has checked. Burns the trade's escrowed amount and
    /// closes the trade, so other trades' funds are untouched. Returns the seller and amount.
    pub fn seize(env: Env, trade_id: u64) -> Result<(Address, i128), Error> {
        let cf: Address = env.storage().instance().get(&DataKey::CaseFreeze).unwrap();
        cf.require_auth();
        let trade = open_trade_of(&env, trade_id)?;
        let (seller, amount) = (trade.seller.clone(), trade.amount);
        settle(&env, trade_id, trade, TradeStatus::Seized);
        TokenClient::new(&env, &token(&env)).burn(&env.current_contract_address(), &amount);
        TradeSeized { trade_id, seller: seller.clone(), amount }.publish(&env);
        Ok((seller, amount))
    }

    pub fn get_trade(env: Env, trade_id: u64) -> Option<Trade> {
        env.storage().persistent().get(&DataKey::Trade(trade_id))
    }

    /// The exact bytes the attester must sign to release this trade.
    pub fn release_message(env: Env, trade_id: u64) -> Result<Bytes, Error> {
        let trade: Trade = env.storage().persistent().get(&DataKey::Trade(trade_id)).ok_or(Error::TradeNotFound)?;
        Ok(message(&env, trade_id, &trade.buyer, trade.expiry))
    }
}

#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Bytes, BytesN, Env};

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    Token,
    AttesterPublicKey,
}

#[contract]
pub struct P2pEscrow;

#[contractimpl]
#[allow(unused_variables)]
impl P2pEscrow {
    pub fn __constructor(env: Env, admin: Address, token: Address, attester_public_key: BytesN<32>) {
        let s = env.storage().instance();
        s.set(&DataKey::Admin, &admin);
        s.set(&DataKey::Token, &token);
        s.set(&DataKey::AttesterPublicKey, &attester_public_key);
    }

    pub fn open_trade(seller: Address, buyer: Address, amount: i128, expiry: u64) -> u64 {
        unimplemented!()
    }

    /// Verifies the attester's ed25519 signature over the trade ID, buyer and expiry before releasing.
    pub fn release(trade_id: u64, attestation: Bytes, signature: BytesN<64>) {
        unimplemented!()
    }

    /// Allowed only after expiry.
    pub fn refund(trade_id: u64) {
        unimplemented!()
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::Address as _;

    #[test]
    fn registers() {
        let env = Env::default();
        let key = BytesN::from_array(&env, &[0; 32]);
        env.register(P2pEscrow, (Address::generate(&env), Address::generate(&env), key));
    }
}

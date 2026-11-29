#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, BytesN, Env};

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    Token,
    CustodianPublicKey,
    MinReserveBps,
}

#[contract]
pub struct ReserveGuard;

#[contractimpl]
#[allow(unused_variables)]
impl ReserveGuard {
    /// `min_reserve_bps` is the minimum reserve ratio in basis points of supply
    /// (10_000 = 1:1), taken from the jurisdiction's rule set.
    pub fn __constructor(
        env: Env,
        admin: Address,
        token: Address,
        custodian_public_key: BytesN<32>,
        min_reserve_bps: u32,
    ) {
        let s = env.storage().instance();
        s.set(&DataKey::Admin, &admin);
        s.set(&DataKey::Token, &token);
        s.set(&DataKey::CustodianPublicKey, &custodian_public_key);
        s.set(&DataKey::MinReserveBps, &min_reserve_bps);
    }

    pub fn attest_reserves(amount: i128, timestamp: u64, signature: BytesN<64>) {
        unimplemented!()
    }

    /// Fails unless reserves × 10_000 >= min_reserve_bps × (supply + amount).
    pub fn mint(to: Address, amount: i128) {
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
        env.register(
            ReserveGuard,
            (Address::generate(&env), Address::generate(&env), key, 10_000u32),
        );
    }
}

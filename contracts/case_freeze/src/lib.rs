#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, BytesN, Env, Vec};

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
}

#[contract]
pub struct CaseFreeze;

#[contractimpl]
#[allow(unused_variables)]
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

    /// Admin only. Hands the token's admin role to another contract.
    pub fn set_token_admin(new_admin: Address) {
        unimplemented!()
    }

    pub fn open_case(officer: Address, case_id: u64, authority: Authority, reference_hash: BytesN<32>) {
        unimplemented!()
    }

    pub fn close_case(officer: Address, case_id: u64) {
        unimplemented!()
    }

    /// Fails unless the case is open and its authority is in `freeze_authorities`.
    pub fn freeze(officer: Address, case_id: u64, account: Address) {
        unimplemented!()
    }

    /// Fails unless the case is open.
    pub fn unfreeze(officer: Address, case_id: u64, account: Address) {
        unimplemented!()
    }

    /// Fails unless the case is open and its authority is in `clawback_authorities`.
    pub fn clawback(officer: Address, case_id: u64, account: Address, amount: i128) {
        unimplemented!()
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{testutils::Address as _, vec};

    #[test]
    fn registers() {
        let env = Env::default();
        let freeze = vec![&env, Authority::CourtOrder, Authority::SanctionsDesignation];
        let clawback = vec![&env, Authority::CourtOrder];
        env.register(
            CaseFreeze,
            (Address::generate(&env), Address::generate(&env), freeze, clawback),
        );
    }
}

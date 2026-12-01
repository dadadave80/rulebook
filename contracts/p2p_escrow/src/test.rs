extern crate std;
use super::*;
use ed25519_dalek::{Signer, SigningKey};
use soroban_sdk::{
    testutils::{Address as _, Events, IssuerFlags, Ledger},
    vec, IntoVal, Map, Val,
};

const NOW: u64 = 1_699_990_000;
const EXPIRY: u64 = 1_700_000_000;
const ESCROW: &str = "CDS6LZPF4XS6LZPF4XS6LZPF4XS6LZPF4XS6LZPF4XS6LZPF4XS6KCXD";
const BUYER: &str = "CCYLBMFQWCYLBMFQWCYLBMFQWCYLBMFQWCYLBMFQWCYLBMFQWCYLA6LP";
const TOKEN: &str = "CCVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKVKUD2U";

struct Setup {
    env: Env,
    escrow: P2pEscrowClient<'static>,
    token: TokenClient<'static>,
    sac: StellarAssetClient<'static>,
    seller: Address,
    buyer: Address,
    signer: SigningKey,
}

fn setup(enabled: bool, with_key: bool) -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(NOW);
    let asset = env.register_stellar_asset_contract_v2(Address::generate(&env));
    asset.issuer().set_flag(IssuerFlags::RevocableFlag);
    let sac = StellarAssetClient::new(&env, &asset.address());
    let seller = Address::generate(&env);
    let buyer = Address::from_str(&env, BUYER);
    sac.mint(&seller, &1000);
    let signer = SigningKey::from_bytes(&[7; 32]);
    let key = with_key.then(|| BytesN::from_array(&env, signer.verifying_key().as_bytes()));
    let id = env.register_at(
        &Address::from_str(&env, ESCROW),
        P2pEscrow,
        (
            Address::generate(&env),
            asset.address(),
            BytesN::from_array(&env, &[3; 32]),
            enabled,
            key,
        ),
    );
    let escrow = P2pEscrowClient::new(&env, &id);
    let token = TokenClient::new(&env, &asset.address());
    Setup {
        env,
        escrow,
        token,
        sac,
        seller,
        buyer,
        signer,
    }
}

impl Setup {
    fn open(&self) -> u64 {
        self.escrow
            .open_trade(&self.seller, &self.buyer, &100, &EXPIRY)
    }

    fn signed(&self, id: u64) -> (Bytes, BytesN<64>) {
        let msg = self.escrow.release_message(&id);
        let sig = self
            .signer
            .sign(&msg.iter().collect::<std::vec::Vec<_>>())
            .to_bytes();
        (msg, BytesN::from_array(&self.env, &sig))
    }
}

#[test]
fn canonical_bytes_match_approved_vector() {
    let s = setup(true, true);
    let env = &s.env;
    let trade = Trade {
        seller: s.seller.clone(),
        buyer: s.buyer.clone(),
        amount: 123456789,
        expiry: EXPIRY,
        status: symbol_short!("Open"),
    };
    let bytes = env.as_contract(&s.escrow.address, || {
        message(env, 1, &trade, &Address::from_str(env, TOKEN), 1)
    });
    assert_eq!(bytes.len(), 248);
    let digest = env.crypto().sha256(&bytes).to_array();
    let hex: std::string::String = digest.iter().map(|b| std::format!("{b:02x}")).collect();
    assert_eq!(
        hex,
        "cf3dc17dff13f0b46c0907177a7dd9f3b9ae2c5b40ae808289cf48e9c1b11a22"
    );
}

#[test]
fn release_pays_stored_buyer_once_and_emits_epoch() {
    let s = setup(true, true);
    let id = s.open();
    let (msg, sig) = s.signed(id);
    s.escrow.release(&id, &msg, &sig);
    let env = &s.env;
    let mut data: Map<Symbol, Val> = Map::new(env);
    data.set(symbol_short!("amount"), 100i128.into_val(env));
    data.set(symbol_short!("buyer"), s.buyer.clone().into_val(env));
    data.set(symbol_short!("epoch"), 1u32.into_val(env));
    let topics: soroban_sdk::Vec<Val> = (Symbol::new(env, "trade_released"), id).into_val(env);
    assert_eq!(
        env.events().all().filter_by_contract(&s.escrow.address),
        vec![env, (s.escrow.address.clone(), topics, data.into_val(env))]
    );
    assert_eq!(s.token.balance(&s.buyer), 100);
    assert_eq!(s.token.balance(&s.escrow.address), 0);
    assert_eq!(
        s.escrow.get_trade(&id).unwrap().status,
        symbol_short!("Released")
    );
    assert_eq!(
        s.escrow.try_release(&id, &msg, &sig),
        Err(Ok(Error::TradeNotOpen))
    );
    s.env.ledger().set_timestamp(EXPIRY);
    assert_eq!(s.escrow.try_refund(&id), Err(Ok(Error::TradeNotOpen)));
    assert_eq!(
        s.escrow.try_release_message(&id),
        Err(Ok(Error::TradeNotOpen))
    );
}

#[test]
fn expiry_boundary_and_frozen_refund_preserve_custody() {
    let s = setup(true, true);
    let id = s.open();
    let (msg, sig) = s.signed(id);
    s.env.ledger().set_timestamp(EXPIRY - 1);
    assert_eq!(s.escrow.try_refund(&id), Err(Ok(Error::NotExpired)));
    s.env.ledger().set_timestamp(EXPIRY);
    assert_eq!(
        s.escrow.try_release(&id, &msg, &sig),
        Err(Ok(Error::Expired))
    );
    s.escrow.set_attester(&None);
    s.sac.set_authorized(&s.seller, &false);
    assert!(s.escrow.try_refund(&id).is_err());
    assert_eq!(
        s.escrow.get_trade(&id).unwrap().status,
        symbol_short!("Open")
    );
    s.sac.set_authorized(&s.seller, &true);
    s.escrow.refund(&id);
    assert_eq!(
        s.escrow.get_trade(&id).unwrap().status,
        symbol_short!("Refunded")
    );
    assert_eq!(s.token.balance(&s.seller), 1000);
    assert_eq!(s.token.balance(&s.escrow.address), 0);
}

#[test]
fn signed_message_is_bound_to_trade_contract_and_network() {
    let s = setup(true, true);
    let first = s.open();
    let second = s.open();
    let (msg, sig) = s.signed(first);
    assert_eq!(
        s.escrow.try_release(&second, &msg, &sig),
        Err(Ok(Error::AttestationMismatch))
    );
    let other_id = s.env.register(
        P2pEscrow,
        (
            Address::generate(&s.env),
            s.token.address.clone(),
            s.escrow.policy_hash(),
            true,
            s.escrow.get_attester().1,
        ),
    );
    let other = P2pEscrowClient::new(&s.env, &other_id);
    other.open_trade(&s.seller, &s.buyer, &100, &EXPIRY);
    assert_eq!(
        other.try_release(&first, &msg, &sig),
        Err(Ok(Error::AttestationMismatch))
    );
    s.env.ledger().set_network_id([42; 32]);
    assert_eq!(
        s.escrow.try_release(&first, &msg, &sig),
        Err(Ok(Error::AttestationMismatch))
    );
    assert_eq!(s.token.balance(&s.escrow.address), 200);
    assert_eq!(s.token.balance(&other_id), 100);
}

#[test]
fn wrong_signature_and_frozen_parties_leave_trade_open() {
    let s = setup(true, true);
    let id = s.open();
    let (msg, sig) = s.signed(id);
    assert!(s
        .escrow
        .try_release(&id, &msg, &BytesN::from_array(&s.env, &[0; 64]))
        .is_err());
    s.sac.set_authorized(&s.buyer, &false);
    assert_eq!(
        s.escrow.try_release(&id, &msg, &sig),
        Err(Ok(Error::BuyerFrozen))
    );
    s.sac.set_authorized(&s.buyer, &true);
    s.sac.set_authorized(&s.seller, &false);
    assert_eq!(
        s.escrow.try_release(&id, &msg, &sig),
        Err(Ok(Error::SellerFrozen))
    );
    assert_eq!(
        s.escrow.get_trade(&id).unwrap().status,
        symbol_short!("Open")
    );
    assert_eq!(s.token.balance(&s.escrow.address), 100);
}

#[test]
fn rotation_and_revocation_invalidate_old_signatures_even_for_same_key() {
    let s = setup(true, true);
    let id = s.open();
    let (msg, sig) = s.signed(id);
    let (epoch, key) = s.escrow.get_attester();
    assert_eq!(epoch, 1);
    s.escrow.set_attester(&None);
    assert_eq!(
        s.escrow.try_release(&id, &msg, &sig),
        Err(Ok(Error::AttesterRevoked))
    );
    assert_eq!(
        s.escrow.try_release_message(&id),
        Err(Ok(Error::AttesterRevoked))
    );
    s.escrow.set_attester(&key);
    assert_eq!(s.escrow.get_attester(), (3, key));
    assert_eq!(
        s.escrow.try_release(&id, &msg, &sig),
        Err(Ok(Error::AttestationMismatch))
    );
    let (new_msg, new_sig) = s.signed(id);
    s.escrow.release(&id, &new_msg, &new_sig);
}

#[test]
fn invalid_open_does_not_consume_ids_or_balances() {
    let s = setup(true, true);
    assert_eq!(
        s.escrow.try_open_trade(&s.seller, &s.seller, &100, &EXPIRY),
        Err(Ok(Error::SameParty))
    );
    assert_eq!(
        s.escrow
            .try_open_trade(&s.seller, &s.escrow.address, &100, &EXPIRY),
        Err(Ok(Error::SameParty))
    );
    assert_eq!(s.token.balance(&s.escrow.address), 0);
    assert_eq!(
        s.escrow.try_open_trade(&s.seller, &s.buyer, &0, &EXPIRY),
        Err(Ok(Error::InvalidAmount))
    );
    for expiry in [NOW, NOW + MAX_TRADE_SECS + 1] {
        assert_eq!(
            s.escrow.try_open_trade(&s.seller, &s.buyer, &1, &expiry),
            Err(Ok(Error::InvalidExpiry))
        );
    }
    assert!(s
        .escrow
        .try_open_trade(&s.seller, &s.buyer, &1001, &EXPIRY)
        .is_err());
    assert_eq!(s.token.balance(&s.seller), 1000);
    assert_eq!(
        s.escrow.try_release_message(&1),
        Err(Ok(Error::TradeNotFound))
    );
    assert_eq!(s.open(), 1);
}

#[test]
fn legacy_custody_buyer_can_only_refund() {
    let s = setup(true, true);
    let id = s.open();
    let mut trade = s.escrow.get_trade(&id).unwrap();
    trade.buyer = s.escrow.address.clone();
    s.env.as_contract(&s.escrow.address, || {
        s.env
            .storage()
            .persistent()
            .set(&DataKey::Trade(id), &trade);
    });
    assert_eq!(s.escrow.try_release_message(&id), Err(Ok(Error::SameParty)));
    assert_eq!(
        s.escrow.try_release(
            &id,
            &Bytes::new(&s.env),
            &BytesN::from_array(&s.env, &[0; 64])
        ),
        Err(Ok(Error::SameParty))
    );
    s.env.ledger().set_timestamp(EXPIRY);
    s.escrow.refund(&id);
    assert_eq!(s.token.balance(&s.seller), 1000);
    assert_eq!(s.token.balance(&s.escrow.address), 0);
}

#[test]
fn unknown_identity_policy_and_absent_key_fail_closed() {
    for (enabled, with_key, expected) in [
        (false, true, Error::RulePending),
        (true, false, Error::AttesterRevoked),
    ] {
        let s = setup(enabled, with_key);
        assert_eq!(
            s.escrow.try_open_trade(&s.seller, &s.buyer, &1, &EXPIRY),
            Err(Ok(expected))
        );
        assert_eq!(
            s.escrow.try_release(
                &1,
                &Bytes::new(&s.env),
                &BytesN::from_array(&s.env, &[0; 64])
            ),
            Err(Ok(expected))
        );
        assert_eq!(s.escrow.get_attester().0, u32::from(with_key));
    }
}

#[test]
fn only_admin_changes_keys_or_schedules_and_only_seller_deposits() {
    let s = setup(true, true);
    let wasm = s.env.upload(P2pEscrow);
    s.env.mock_auths(&[]);
    assert!(s.escrow.try_set_attester(&None).is_err());
    assert!(s.escrow.try_schedule_upgrade(&wasm).is_err());
    assert!(s
        .escrow
        .try_open_trade(&s.seller, &s.buyer, &1, &EXPIRY)
        .is_err());
    assert_eq!(s.escrow.get_attester().0, 1);
    assert!(s.escrow.pending_upgrade().is_none());
}

#[test]
fn upgrades_require_exact_hash_delay_and_preserve_funded_trades() {
    let s = setup(true, true);
    let id = s
        .escrow
        .open_trade(&s.seller, &s.buyer, &100, &(NOW + UPGRADE_DELAY + 3600));
    let (msg, sig) = s.signed(id);
    let wasm = s.env.upload(P2pEscrow);
    let unknown = BytesN::from_array(&s.env, &[0x44; 32]);
    assert!(s.escrow.try_schedule_upgrade(&unknown).is_err());
    assert!(s.escrow.pending_upgrade().is_none());
    s.escrow.schedule_upgrade(&wasm);
    assert_eq!(
        s.escrow.try_schedule_upgrade(&wasm),
        Err(Ok(Error::UpgradePending))
    );
    assert_eq!(
        s.escrow.try_cancel_upgrade(&unknown),
        Err(Ok(Error::UpgradeNotFound))
    );
    assert_eq!(
        s.escrow.try_execute_upgrade(&unknown),
        Err(Ok(Error::UpgradeNotFound))
    );
    s.env.mock_auths(&[]);
    assert!(s.escrow.try_cancel_upgrade(&wasm).is_err());
    s.env.mock_all_auths();
    s.escrow.cancel_upgrade(&wasm);
    assert_eq!(
        s.escrow.try_execute_upgrade(&wasm),
        Err(Ok(Error::UpgradeNotFound))
    );
    s.escrow.schedule_upgrade(&wasm);
    s.env.ledger().set_timestamp(NOW + UPGRADE_DELAY - 1);
    assert_eq!(
        s.escrow.try_execute_upgrade(&wasm),
        Err(Ok(Error::UpgradeTooEarly))
    );
    s.env.ledger().set_timestamp(NOW + UPGRADE_DELAY);
    s.env.mock_auths(&[]);
    s.escrow.execute_upgrade(&wasm);
    assert_eq!(
        s.escrow.try_execute_upgrade(&wasm),
        Err(Ok(Error::UpgradeNotFound))
    );
    assert_eq!(s.escrow.policy_hash(), BytesN::from_array(&s.env, &[3; 32]));
    assert_eq!(s.escrow.release_message(&id), msg);
    s.escrow.release(&id, &msg, &sig);
    assert_eq!(s.token.balance(&s.buyer), 100);
}

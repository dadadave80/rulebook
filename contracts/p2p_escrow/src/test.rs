extern crate std;
use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events, IssuerFlags, Ledger},
    vec, IntoVal, Map, Val,
};

// Pinned so the signature vector below stays valid. Never use Address::generate for these.
const ESCROW_C: &str = "CDS6LZPF4XS6LZPF4XS6LZPF4XS6LZPF4XS6LZPF4XS6LZPF4XS6KCXD";
const BUYER_C: &str = "CCYLBMFQWCYLBMFQWCYLBMFQWCYLBMFQWCYLBMFQWCYLBMFQWCYLA6LP";
// Attester key from seed [7; 32]; MSG_HEX and SIG_HEX come from `dump_vector` signed with Node crypto.
const PK_HEX: &str = "ea4a6c63e29c520abef5507b132ec5f9954776aebebe7b92421eea691446d22c";
const MSG_HEX: &str = "0000001000000001000000060000000f00000006524252454c3100000000000d0000002000000000000000000000000000000000000000000000000000000000000000000000001200000001e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e50000000500000000000000010000001200000001b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b000000005000000006553f100";
const SIG_HEX: &str = "b5c1db714519fdbd33809517d467e75fd741290b85fb3c9dd2deb46a43bf873a0f7f70cd6d9bb7b3681f2d626982ebd322ab07b9a791760400d1feeb46d4b600";

const NOW: u64 = 1_699_990_000;
const EXPIRY: u64 = 1_700_000_000;

fn hex<const N: usize>(s: &str) -> [u8; N] {
    let mut out = [0u8; N];
    for (i, b) in out.iter_mut().enumerate() {
        *b = u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap();
    }
    out
}

fn hex_bytes(env: &Env, s: &str) -> Bytes {
    let mut b = Bytes::new(env);
    for i in (0..s.len()).step_by(2) {
        b.push_back(u8::from_str_radix(&s[i..i + 2], 16).unwrap());
    }
    b
}

struct Setup {
    env: Env,
    esc: P2pEscrowClient<'static>,
    token: TokenClient<'static>,
    sac: StellarAssetClient<'static>,
    seller: Address,
    buyer: Address,
    case_freeze: Address,
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(NOW);

    let sac_c = env.register_stellar_asset_contract_v2(Address::generate(&env));
    sac_c.issuer().set_flag(IssuerFlags::RevocableFlag);
    let sac = StellarAssetClient::new(&env, &sac_c.address());
    let seller = Address::generate(&env);
    sac.mint(&seller, &1000);

    let pk = BytesN::from_array(&env, &hex::<32>(PK_HEX));
    let case_freeze = Address::generate(&env);
    let id = env.register_at(
        &Address::from_str(&env, ESCROW_C),
        P2pEscrow,
        (case_freeze.clone(), sac_c.address(), pk),
    );
    let esc = P2pEscrowClient::new(&env, &id);
    let buyer = Address::from_str(&env, BUYER_C);
    let token = TokenClient::new(&env, &sac_c.address());
    esc.open_trade(&seller, &buyer, &500, &EXPIRY);
    Setup { env, esc, token, sac, seller, buyer, case_freeze }
}

fn attestation(s: &Setup) -> (Bytes, BytesN<64>) {
    (hex_bytes(&s.env, MSG_HEX), BytesN::from_array(&s.env, &hex::<64>(SIG_HEX)))
}

#[test]
#[ignore]
fn dump_vector() {
    let s = setup();
    let msg = s.esc.release_message(&1);
    let mut out = std::string::String::new();
    for b in msg.iter() {
        out.push_str(&std::format!("{b:02x}"));
    }
    std::println!("MSG_HEX={out}");
}

#[test]
fn vector_matches() {
    let s = setup();
    assert_eq!(s.esc.release_message(&1), hex_bytes(&s.env, MSG_HEX));
}

#[test]
fn release_happy_path() {
    let s = setup();
    let (msg, sig) = attestation(&s);
    s.esc.release(&1, &msg, &sig);
    let env = &s.env;
    let mut data: Map<Symbol, Val> = Map::new(env);
    data.set(Symbol::new(env, "amount"), 500i128.into_val(env));
    data.set(Symbol::new(env, "buyer"), s.buyer.into_val(env));
    let topics: soroban_sdk::Vec<Val> = (Symbol::new(env, "trade_released"), 1u64).into_val(env);
    assert_eq!(
        env.events().all().filter_by_contract(&s.esc.address),
        vec![env, (s.esc.address.clone(), topics, data.into_val(env))]
    );
    assert_eq!(s.token.balance(&s.buyer), 500);
    assert_eq!(s.token.balance(&s.esc.address), 0);
    assert_eq!(s.esc.get_trade(&1).unwrap().status, TradeStatus::Released);
}

#[test]
fn double_release_rejected() {
    let s = setup();
    let (msg, sig) = attestation(&s);
    s.esc.release(&1, &msg, &sig);
    assert_eq!(s.esc.try_release(&1, &msg, &sig), Err(Ok(Error::TradeNotOpen)));
}

#[test]
fn expiry_boundary() {
    let s = setup();
    let (msg, sig) = attestation(&s);
    s.env.ledger().set_timestamp(EXPIRY - 1);
    assert_eq!(s.esc.try_refund(&1), Err(Ok(Error::NotExpired)));
    s.env.ledger().set_timestamp(EXPIRY);
    assert_eq!(s.esc.try_release(&1, &msg, &sig), Err(Ok(Error::Expired)));
    s.esc.refund(&1);
    assert_eq!(s.token.balance(&s.seller), 1000);
    assert_eq!(s.esc.get_trade(&1).unwrap().status, TradeStatus::Refunded);
}

#[test]
fn tampered_attestation_rejected() {
    let s = setup();
    let (mut msg, sig) = attestation(&s);
    msg.set(msg.len() - 1, msg.get(msg.len() - 1).unwrap() ^ 1);
    assert_eq!(s.esc.try_release(&1, &msg, &sig), Err(Ok(Error::AttestationMismatch)));
}

#[test]
fn bad_signature_rejected() {
    let s = setup();
    let (msg, _) = attestation(&s);
    let sig = BytesN::from_array(&s.env, &[1; 64]);
    assert!(s.esc.try_release(&1, &msg, &sig).is_err());
    assert_eq!(s.esc.get_trade(&1).unwrap().status, TradeStatus::Open);
}

#[test]
fn other_network_rejected() {
    let s = setup();
    let (msg, sig) = attestation(&s);
    s.env.ledger().set_network_id([1; 32]);
    assert_eq!(s.esc.try_release(&1, &msg, &sig), Err(Ok(Error::AttestationMismatch)));
}

#[test]
fn frozen_seller_blocks_release() {
    let s = setup();
    let (msg, sig) = attestation(&s);
    s.sac.set_authorized(&s.seller, &false);
    assert_eq!(s.esc.try_release(&1, &msg, &sig), Err(Ok(Error::SellerFrozen)));
}

#[test]
fn open_validation_and_ids() {
    let s = setup();
    assert_eq!(s.esc.try_open_trade(&s.seller, &s.buyer, &0, &EXPIRY), Err(Ok(Error::InvalidAmount)));
    assert_eq!(s.esc.try_open_trade(&s.seller, &s.buyer, &1, &NOW), Err(Ok(Error::InvalidExpiry)));
    assert_eq!(
        s.esc.try_open_trade(&s.seller, &s.buyer, &1, &(NOW + MAX_TRADE_SECS + 1)),
        Err(Ok(Error::InvalidExpiry))
    );
    assert_eq!(s.esc.open_trade(&s.seller, &s.buyer, &1, &EXPIRY), 2);
    assert_eq!(s.token.balance(&s.esc.address), 501);
}

#[test]
fn seize_burns_only_that_trade_and_needs_case_freeze() {
    let s = setup();
    s.sac.mint(&s.seller, &300);
    let second = s.esc.open_trade(&s.seller, &s.buyer, &300, &EXPIRY);
    s.env.mock_auths(&[]);
    assert!(s.esc.try_seize(&1).is_err());
    s.env.mock_auths(&[soroban_sdk::testutils::MockAuth {
        address: &s.case_freeze,
        invoke: &soroban_sdk::testutils::MockAuthInvoke {
            contract: &s.esc.address,
            fn_name: "seize",
            args: (1u64,).into_val(&s.env),
            sub_invokes: &[],
        },
    }]);
    assert_eq!(s.esc.seize(&1), (s.seller.clone(), 500));
    assert_eq!(s.esc.get_trade(&1).unwrap().status, TradeStatus::Seized);
    assert_eq!(s.token.balance(&s.esc.address), 300);
    s.env.mock_all_auths();
    assert_eq!(s.esc.try_seize(&1), Err(Ok(Error::TradeNotOpen)));
    s.env.ledger().set_timestamp(EXPIRY);
    s.esc.refund(&second);
    assert_eq!(s.token.balance(&s.seller), 1000 - 500 + 300 - 300 + 300);
}

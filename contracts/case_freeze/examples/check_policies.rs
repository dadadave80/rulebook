//! Run after `stellar contract build --locked --package case-freeze`:
//! cargo run --locked -p case-freeze --example check_policies -- <wasm> <rule-file> <rule-file> ...
use case_freeze::{CaseFreezeClient, Error, Policy};
use serde_json::Value;
use soroban_sdk::{
    address_payload::AddressPayload,
    testutils::{Address as _, IssuerFlags},
    token::StellarAssetClient,
    vec, Address, Bytes, BytesN, Env, Map, Symbol, Vec,
};
use std::{collections::BTreeSet, env, fs};

fn list(env: &Env, value: &Value) -> Option<Vec<Symbol>> {
    if value.is_null() {
        return None;
    }
    Some(Vec::from_iter(
        env,
        value
            .as_array()
            .unwrap()
            .iter()
            .map(|v| Symbol::new(env, v.as_str().unwrap())),
    ))
}

fn permission(value: &Value, authority: &str) -> Result<(), Error> {
    let values = value.as_array().ok_or(Error::RulePending)?;
    if values.iter().any(|v| v == authority) {
        Ok(())
    } else {
        Err(Error::AuthorityNotPermitted)
    }
}

fn check(wasm: &[u8], bytes: &[u8], doc: &Value, authorities: &BTreeSet<String>) {
    let env = Env::default();
    env.mock_all_auths();
    let p = &doc["case_authorities"]["value"];
    let release_map = &p["unfreeze_hold_authorities"];
    let policy = Policy {
        freeze: list(&env, &p["freeze"]),
        unfreeze: list(&env, &p["unfreeze"]),
        clawback: list(&env, &p["clawback"]),
        unfreeze_hold_authorities: release_map.as_object().map(|rules| {
            let mut map = Map::new(&env);
            for (k, v) in rules {
                map.set(Symbol::new(&env, k), list(&env, v).unwrap());
            }
            map
        }),
        clawback_requires_hold: p["clawback_requires_hold"].as_bool(),
    };
    let digest: BytesN<32> = env.crypto().sha256(&Bytes::from_slice(&env, bytes)).into();
    let admin = Address::from_payload(
        &env,
        AddressPayload::AccountIdPublicKeyEd25519(BytesN::from_array(&env, &[11; 32])),
    );
    let issuer = env.register_stellar_asset_contract_v2(Address::generate(&env));
    for flag in [
        IssuerFlags::RequiredFlag,
        IssuerFlags::RevocableFlag,
        IssuerFlags::ClawbackEnabledFlag,
    ] {
        issuer.issuer().set_flag(flag);
    }
    let token = issuer.address();
    let id = env.register(
        wasm,
        (
            &admin,
            &token,
            None::<Address>,
            None::<Address>,
            &digest,
            policy,
        ),
    );
    let cf = CaseFreezeClient::new(&env, &id);
    let asset = StellarAssetClient::new(&env, &token);
    asset.set_admin(&id);
    assert_eq!(cf.policy_hash(), digest);
    let officer = Address::generate(&env);
    let holder = Address::generate(&env);
    cf.set_officer(&officer, &true);
    cf.authorize(&officer, &holder);
    asset.mint(&holder, &100000);
    let reference = BytesN::from_array(&env, &[5; 32]);
    let mut opened = std::vec::Vec::new();
    for (index, name) in authorities.iter().enumerate() {
        let cid = index as u64;
        let result = cf.try_open_case(
            &officer,
            &cid,
            &Symbol::new(&env, name),
            &reference,
            &vec![&env, holder.clone()],
        );
        let actions = ["freeze", "unfreeze", "clawback"].map(|key| permission(&p[key], name));
        if actions.iter().any(Result::is_ok) {
            assert_eq!(result, Ok(Ok(())));
            opened.push((cid, name));
        } else {
            let error = if actions.contains(&Err(Error::RulePending)) {
                Error::RulePending
            } else {
                Error::AuthorityNotPermitted
            };
            assert_eq!(result, Err(Ok(error)));
        }
    }
    for (id, name) in &opened {
        let claw = permission(&p["clawback"], name).and_then(|_| {
            match p["clawback_requires_hold"].as_bool() {
                None => Err(Error::RulePending),
                Some(true) => Err(Error::ActiveHoldRequired),
                Some(false) => Ok(()),
            }
        });
        assert_eq!(
            cf.try_clawback(&officer, id, &holder, &1),
            claw.map(Ok).map_err(Ok)
        );
    }
    for (id, name) in &opened {
        let freeze = permission(&p["freeze"], name);
        let res = cf.try_freeze(&officer, id, &holder);
        assert_eq!(res, freeze.map(Ok).map_err(Ok));
        if freeze.is_err() {
            continue;
        }
        for (rid, who) in &opened {
            let can_burn = permission(&p["clawback"], who).and_then(|_| {
                p["clawback_requires_hold"]
                    .as_bool()
                    .map(|_| ())
                    .ok_or(Error::RulePending)
            });
            assert_eq!(
                cf.try_clawback(&officer, rid, &holder, &1),
                can_burn.map(Ok).map_err(Ok)
            );
            let lift = permission(&p["unfreeze"], who).and_then(|_| {
                permission(&release_map[who], name).map_err(|e| {
                    if e == Error::AuthorityNotPermitted {
                        Error::HoldAuthorityNotPermitted
                    } else {
                        e
                    }
                })
            });
            assert_eq!(
                cf.try_unfreeze(&officer, rid, id, &holder),
                lift.map(Ok).map_err(Ok)
            );
            if lift.is_ok() {
                cf.freeze(&officer, id, &holder);
            }
        }
    }
    println!(
        "verified {} policy from exact file bytes against shared Wasm ({} authorities tested)",
        doc["jurisdiction"],
        authorities.len()
    );
}

fn main() {
    let mut args = env::args().skip(1);
    let wasm = fs::read(args.next().expect("expected built case_freeze.wasm")).unwrap();
    let mut authorities = BTreeSet::from([String::from("UnpublishedMock")]);
    let mut docs = std::vec::Vec::new();
    for path in args {
        let bytes = fs::read(path).unwrap();
        let doc: Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(
            doc["schema_version"], 2,
            "only accepted v2 documents can configure v2 Wasm"
        );
        let rules = &doc["case_authorities"]["value"];
        for key in ["freeze", "unfreeze", "clawback"] {
            if let Some(names) = rules[key].as_array() {
                authorities.extend(names.iter().map(|v| v.as_str().unwrap().to_owned()));
            }
        }
        docs.push((bytes, doc));
    }
    assert!(docs.len() >= 2, "expected at least two rule sets");
    for (bytes, doc) in docs {
        check(&wasm, &bytes, &doc, &authorities);
    }
}

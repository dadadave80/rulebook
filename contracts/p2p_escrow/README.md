# P2P escrow v2

The seller locks tokens until a matched release pays the stored buyer, or a timeout refund pays the stored seller. An officer freeze can block a transfer. An unsuccessful settlement leaves the trade open for a future valid attempt. [Approved ABI and XDR](../../docs/SPEC.md)

## Mock signer on testnet

Install the existing JavaScript SDK with `npm --prefix packages/watcher ci`. The CLI expects a verified v2 deployment manifest, the exact archived policy bytes, the trade ID, a funded public reader account and the list of field names that this mock is configured to simulate. It reads the mock signing secret from standard input. Do not pass a name, bank account number, BVN or any personal value.

```sh
stellar keys secret "$MOCK_KEY_ALIAS" | node contracts/p2p_escrow/mock-signer.mjs \
  --manifest "$MANIFEST" --rules "$RULE_FILE" --contract "$ESCROW_ID" \
  --token "$SAC_ID" --trade "$TRADE_ID" --reader "$READER_ACCOUNT" \
  --supports "$MOCK_PROVIDER_FIELDS"
```

The CLI checks the live network, governor, policy hash, token, Wasm hash, identity policy, current public key and epoch. It reads the open trade and ledger time, builds the release message independently and compares the raw bytes with `release_message`. Output is `{mock:true,attestation,signature}` with hex-encoded bytes. A real provider must perform the payment and identity checks in its own custody before signing. This fixture only simulates a match.

```sh
cargo test --locked -p p2p-escrow
stellar contract build --locked --package p2p-escrow
node --test contracts/p2p_escrow/mock-signer.test.mjs
```

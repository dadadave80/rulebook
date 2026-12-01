# Escrow custody address as buyer

On 1 December 2026 the corrected escrow rejected a seller-signed opening that named the escrow itself as buyer. The Stellar testnet ledger recorded contract error 12, `SameParty`. The seller retained all 10,000,000 test asset base units, escrow custody remained zero, and trade 1 remained empty.

A distinct buyer then opened trade 1 for one base unit. The seller held 9,999,999 units and the escrow held one. At expiry the seller received a refund, returning both balances to their initial values.

| Check | Ledger | Transaction |
| --- | ---: | --- |
| Upload corrected Wasm | 6,027,026 | [Confirmed](https://stellar.expert/explorer/testnet/tx/48002cc7fab6240d864f6ff92204143d09e24d07f89c498827ab72ca6379a662) |
| Deploy isolated instance | 6,027,027 | [Confirmed](https://stellar.expert/explorer/testnet/tx/977ebb52c656f3463989931e110e5748afcb80c34e1a93a46dc4d02f01ee6124) |
| Name escrow as buyer | 6,027,029 | [Failed · SameParty (12)](https://stellar.expert/explorer/testnet/tx/e946693fa497055762f2a7461d36c45078d43b39d274493659c79bfea0282bfa) |
| Name a distinct buyer | 6,027,030 | [Open · Trade 1](https://stellar.expert/explorer/testnet/tx/f26c2b18d609e50bdeff8c2fb64c06866f92771446a88b6b3d3f8631b92b1e8c) |
| Return control deposit at timeout | 6,027,036 | [Refunded · Trade 1](https://stellar.expert/explorer/testnet/tx/67c7604e23ad1f38d823c63bd16ceb86d1b79c15de9471542b34b643655b15cd) |

The live instance served Wasm SHA-256 `d0a3f44791b5b5fe22ba3d578df4c7803e6a783971103eb0e478dc1828fa280a`. The fixture used a fresh test asset and an isolated escrow instance with the archived Nigerian policy digest and test governor. The previously published escrow remains at its original address and code version. [Corrected escrow](https://stellar.expert/explorer/testnet/contract/CBQJXJ4Y24K4ED3Y5KOIANYZWVNB52SKYGO3MYHEJQE6GSDQ4ATS3R23) · [Public inputs, balances and receipts](receipts.json) · [Earlier deployment](../testnet-v2/manifest.json)

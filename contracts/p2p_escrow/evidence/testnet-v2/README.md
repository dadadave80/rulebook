# V2 testnet evidence

Recorded on 1 December 2026 with a fresh Stellar testnet SAC, 2-of-3 governor and separate 2-of-3 officer. The legal orders and identity provider are mocks. The asset had fixed stock issued before the issuer lock. The manifest pins the code, constructor arguments and exact policy bytes. [Deployment manifest](manifest.json) · [All transaction hashes and checks](receipts.json)

| Action | Ledger | Result |
| --- | ---: | --- |
| Case v2 deployment | 6,026,627 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/b69f00322e4c56891ede17f8c30866128af6ab71c01647e2fb11b48236abb91c) |
| Escrow v2 deployment | 6,026,628 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/7c32b70321fa7f8cf2df72707e42e5c81a61b38f48b659d9065829936eba43fc) |
| Require authorization and enable revocation/clawback | 6,026,590 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/880004d5729cebec457b5718cacc7dce7aab883b4f7dddabcde6a9dc26cd085d) |
| Configure the 2-of-3 governor | 6,026,591 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/f0404969dd2af4dd8a1bbe9b980afd193ee1b0ded6b87f7a668f175ffd613477) |
| Configure a separate 2-of-3 officer | 6,026,625 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/3dfc55a1d1516e19a59cee3eb155f30cbe68d691379b79e96ff295a6b9499e26) |
| Lock the fresh issuer after handing over administration and issuing fixed stock | 6,026,635 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/4f000a46890c85ec4004d761ad4c35b4c1c4cd3dc6be933accd0fab283f05569) |
| Pay buyer on a mock matched attestation, trade 1 | 6,026,645 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/1ca60e5ca0f210f6c270d88090dc01b7c3d8256f354d3cf04ad9c19181b2e646) |
| Open case 1001 and freeze the buyer | 6,026,648 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/e6abba129dd36df3ab5769f26704d298eedb2930729e2e0f0a678541874007e0) |
| Refuse payment to frozen buyer | 6,026,649 | [FAILED · paymentNotAuthorized](https://stellar.expert/explorer/testnet/tx/92c9bee15574ba33f8399124063878d37507974099a783cc61e50b44523326f5) |
| Refuse a valid mock release to the frozen buyer, trade 2 | 6,026,650 | [FAILED · BuyerFrozen](https://stellar.expert/explorer/testnet/tx/f7d9bafd5c869d0bfb1d2e79ec6678cf4ec74d4474aa1524f44b9b82671dbc1c) |
| Apply court case 1002 to the held balance | 6,026,652 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/d98b29a9b0d69eb85cd481a8e0a8c1aa6b2aacf7ffcc8eb770673637b1fa9af3) |
| Release case 1001’s hold under delisting case 1003 | 6,026,654 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/c8b0e14db98924fef200b62cb5549f2e24d6c539698806ff864a3d1aebfc176d) |
| Repeat the same payment after release of the hold | 6,026,655 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/b36fd9ea6f6d1082c7f705d5409f5f4775c8eeeb03031dbcb352153ed171cc4c) |
| Refund trade 2 to the seller at timeout | 6,026,668 | [SUCCESS](https://stellar.expert/explorer/testnet/tx/8a51669185b0c3e76c9fcce68c0ee8e1042ae6a6d51863f43771f497d9d4031e) |

Both refused transactions were included in a ledger. The escrow release carried a valid signature prepared while the buyer was authorized. The subsequent freeze made it fail with contract error 9. The trade stayed open through the refusal, and the seller received the refund after expiry. Final queries returned a zero escrow balance, no remaining buyer hold, one released trade and one refunded trade.

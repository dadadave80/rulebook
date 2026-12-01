# Officer freeze and notice

On 1 December 2026, the dashboard prepared a Nigerian court-order freeze for case 2001. Two isolated testnet signers signed the prepared transaction. The officer submitted the co-signed envelope through the dashboard. Stellar confirmed the freeze at ledger 6,026,790. [Transaction receipt](https://stellar.expert/explorer/testnet/tx/e359fb01b5466651567c5192f2a52515ed3b96dca0c96e8b7dfb00932a475c0e)

The event occurred at 20:39:56 UTC. The live watcher detected it at 20:40:24 UTC and produced a CBN reporting deadline of 2 December 2026 at 20:39:56 UTC. The notice was a draft with no recorded submission at capture. The exported quarter register contains both observed freeze decisions and the status of each regulatory filing.

| Evidence | File |
| --- | --- |
| Officer workspace, 1440 × 970 | [Laptop capture](officer-laptop.png) |
| Officer workspace, 390 × 844 | [Phone capture](officer-phone.png) |
| Selected case and filing status on phone | [Case detail](case-2001-phone.png) |
| Individual A4 notice | [Notice PDF](case-2001-notice.pdf) |
| Q4 Nigerian freeze register | [CSV](2026-Q4-freezes.csv) · [A4 PDF](2026-Q4-freezes.pdf) |
| Signed action and ledger confirmation | [Transaction evidence](ui-freeze-receipt.json) |
| Watcher projection of the original notice | [Indexed notice](case-2001-notice.json) |

The UI captures and files were produced through the normal local dashboard. Browser checks exercised the committed replay, pagination, UTC period and action filters, a healthy empty feed, malformed data, a disconnected watcher, stale coverage, incomplete-history export and absence of external network requests during replay.

Rulebook now leads with a working view of the issuer’s records. A buyer can see a case, its authority, the hold status and the transaction behind it before connecting a wallet. An officer sees the same record structure inside the app. [Desktop landing](/Users/dadadave/Dev/Stellar/rulebook/.impeccable/review/after/landing/1440x900.png) · [Mobile landing](/Users/dadadave/Dev/Stellar/rulebook/.impeccable/review/after/landing/390x844.png) · [Officer workspace](/Users/dadadave/Dev/Stellar/rulebook/.impeccable/review/after/app/1440x900-officer-ledger.png) · [Replay preview](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/public/replay-preview.png)

## Revised direction

| Push-back | Decision implemented |
|---|---|
| **1. First glance** | A deep violet hero frames a white application panel with a workspace identity, Testnet badge, account address, case records and inspectable transactions. The governance controls sit directly beneath it. |
| **2. App shell** | Ledger, Escrow and Rule sets occupy a persistent left rail on desktop and tablet. The workspace header identifies the signer and role. On phones, the destinations remain visible across the top, and the case or trade form opens from a single primary action above history. |
| **3. Landing hero** | **“Case authority governs every asset freeze.”** The preview renders the same record component used by the ledger, populated from the watcher feed. It identifies a saved snapshot or paused watcher when applicable. |
| **4. Governance** | The landing names the case-bound powers, cited rule sets and checked dates, 2-of-3 administration, separate issuer signers, on-chain evidence and ledger-time deadlines. I used precise wording for the signers because the README says they can jointly change trustline flags outside Rulebook. |
| **5. Brand colour** | Deep violet `#43269D` carries links and primary actions. Brighter `#6840DA` carries the mark, focus and citation rule. Violet gives Rulebook a recognizable colour while leaving green, red and amber available for operational meanings. |
| **6. Serif** | Instrument Sans now carries the whole product, including the replay. IBM Plex Mono identifies hashes, addresses, contract names and raw evidence. The change lets a reader move from the buyer page to an officer’s record without changing visual register. |
| **7. Thumbnail signature** | At 1440px, three short violet rules align beside the case records in the hero. At 390px, all three records remain in the first viewport, each with its transaction beside it. The mark repeats that arrangement in miniature. |

## Implementation by file

| Files | Change |
|---|---|
| [DESIGN.md](/Users/dadadave/Dev/Stellar/rulebook/DESIGN.md) · [archived Seal Register](/Users/dadadave/Dev/Stellar/rulebook/.impeccable/design-seal-register.md) | Published the replacement system with YAML tokens, contrast ratios, responsive layouts, component guidance and motion rules. Archived the previous system. |
| [layout.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/layout.tsx) · [globals.css](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/globals.css) | Loaded the fonts through `next/font/google` and implemented the shared palette, typography, controls, status treatments, focus and responsive layouts. |
| [mark.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/mark.tsx) · [icon.svg](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/icon.svg) · [ui.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/ui.tsx) | Implemented the wordmark symbol, favicon and hand-authored stroke icons, including clipboard feedback. |
| [record.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/record.tsx) | Added the shared case record, status and citation margin used by the landing preview and app. |
| [landing page](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/page.tsx) · [check.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/check.tsx) | Implemented the feed-backed hero, governance strip, responsive sections and authority checker with explicit permitted, refused and pending verdicts. |
| [app page](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/app/page.tsx) · [console.tsx](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/app/console.tsx) · [console.css](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/app/app/console.css) | Implemented the workspace shell, action panels, ledger, escrow layouts and rule-set presentation. Notices show exact UTC deadlines and distinguish required from conditional recipients. |
| [replay.html](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/public/replay.html) · [replay test](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/test/replay.test.mjs) · [preview PNG](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/public/replay-preview.png) | Rebuilt the offline presentation with embedded Latin fonts and OFL notices. Restored the testnet footer, corrected step names and forced-colours treatment, anchored the test to `data-case-id`, and captured the finished replay at 1100×781. |

## Verification

- `npx tsc --noEmit`, `npm run lint`, `npm test` and `npx next build` passed. All four tests passed.
- Chromium found **zero horizontal page overflow** at 1440, 1100, 768, 390 and 320px on the landing, wallet app and replay. The final browser runs recorded **zero console errors**. [Review captures](/Users/dadadave/Dev/Stellar/rulebook/.impeccable/review/after)
- The replay opened over `file://` with networking disabled. Both fonts loaded locally, all three fragments selected the correct step, the raw exhibits opened, and all three stages appeared in print.
- Automated accessibility checks reported no violations on the three initial surfaces. Keyboard navigation, focus, wallet gates and refusal states also received interaction checks.

Wallet verification used a simulated Freighter identity with real read-only Testnet calls. Signing and submission were exercised with test doubles; a wallet-signed transaction was outside this verification run.
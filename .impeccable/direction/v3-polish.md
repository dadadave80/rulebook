All 33 polish items are complete. TypeScript, lint, all four tests, and the production build passed. I inspected fresh screenshots at 1440, 768, 390 and 320px, and checked all three surfaces for horizontal overflow at those widths and 1100px. Chromium reported no console errors. The replay made zero network requests over `file://`. [Screenshots](/Users/dadadave/Dev/Stellar/rulebook/apps/dashboard/.impeccable/review/polish) · [Updated design system](/Users/dadadave/Dev/Stellar/rulebook/DESIGN.md)

### A. Honesty of claims

1. **Done.** The hero reads “Tie asset freezes to *case authority.*” The supporting paragraph explains what an officer can do and where the reporting deadline comes from.
2. **Done.** The governance strip distinguishes the multisig admin that allowlists officers from the two issuer signers who complete a full revoke. It explicitly says those signers can change trustline flags outside Rulebook and the watcher cannot attribute those changes.
3. **Done.** The reporting copy says each confirmed case action is recorded with its case on the testnet ledger and the watcher computes notice deadlines from ledger time. The permanence claim is gone.
4. **Done.** Restored “Not built” with all its original items.
5. **Done.** Restored “Countries are data, not code.” and ended the case sequence with “Final hold released, cases closed.”
6. **Done.** The README now calls a refused simulation a “Refused row.” That phrase was the only README edit.

### B. Bugs

7. **Done.** “Skip to case” focuses `main#case` and preserves the selected replay stage. Verified from Freeze, Burn and Notice.
8. **Done.** The wallet bar distinguishes “Freighter not found” from “Wallet disconnected.”
9. **Done.** Opening the case form focuses its first editable field. Keyboard testing confirmed focus stayed there through the next feed refresh.
10. **Done.** Choosing a mobile section closes the disclosure and takes the reader to the selected section. Verified with the keyboard.
11. **Done.** The queue explains its limit using the actual total, for example “Showing 5 of 10, earliest first.”
12. **Done.** Action panels and the notice queue have real headings and named regions. Their toggles expose their expanded state.

### C. Confirmed design defects

13. **Done.** Landing, app and replay use “Case 1796033914” or, mid-sentence, “under case 1796033914.” Case numbers use tabular figures on all three surfaces.
14. **Done.** The final landing CTA and the space beneath it sit entirely on the same white surface.
15. **Done.** Each width has one primary affordance for opening a case, connecting a wallet or getting Freighter. The visible desktop form owns its submit action.
16. **Done.** The notice chevron stays on the heading row. The deadline has its own row when space is tight.
17. **Done.** The governance strip stacks at 900px and below, giving the signer limitation room to read at tablet width.
18. **Done.** Hero copy, ledes, case introductions and the replay introduction use a `34em` maximum measure.

### D. Craft

19. **Done.** The replay case number now opens the introductory sentence. The eyebrow is gone.
20. **Done.** The replay environment label stays at least 12px on small screens.
21. **Done.** Replay machine identifiers use the embedded 400 weight of IBM Plex Mono, with synthetic bold disabled.
22. **Done.** Amounts stay with their units, and multi-part durations stay together in notices, balances and activity rows.
23. **Done.** The desktop trades table gives Expiry a 20px leading gutter after the right-aligned Amount column.
24. **Done.** Selected chips share one inset-ring treatment, with a visible forced-colours selection cue.
25. **Done.** Landing, app and replay use the same “Stellar Testnet” badge, without a live dot.
26. **Done.** Shared colour, radius and rule-weight tokens now govern the stylesheets and offline replay. `DESIGN.md` documents the values in use.
27. **Done.** The landing preview is a single sheet against the violet hero. Its outer border and wide shadow are gone.
28. **Done.** Contract names, calls, rule-file identifiers and contract errors use mono in prose as well as records.
29. **Done.** Desktop case steps share title, body and call rows. A wrapped title leaves the neighboring descriptions aligned.
30. **Done.** Landing and app display transaction hashes as six leading and four trailing characters. Links retain the full hash.
31. **Done.** Display tracking stops at `−0.04em` in the implementation and design system.
32. **Done.** The repeated workspace breadcrumb was replaced with watcher status and the latest ledger number.
33. **Done.** “All cases” uses the interface sans. Numeric case values retain tabular figures.

Browser verification used Chromium and a simulated Freighter identity for read-only officer views. As requested, this round submitted no transaction and did not run the watcher.
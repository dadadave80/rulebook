# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally (confirmed 2026-11-30):

- **Evaluators** (hackathon judges, issuers' decision makers) arriving cold. They connect a Stellar testnet wallet and need to run a real case end to end within minutes: open a case, freeze, release, try a refused clawback, trade through escrow.
- **Compliance officers at a Stellar asset issuer.** Their daily work: open cases under a legal instruction, freeze and release accounts, claw back or seize escrowed funds where the authority permits, and file regulator notices before the deadline.

Token holders and P2P traders also use the app to add a trustline, get onboarded and trade through escrow.

## Product Purpose

Rulebook ties every exercise of an issuer's freeze and clawback powers to a case, a named legal authority and an on-chain record, and checks that authority against the jurisdiction's rule set. Success: an evaluator who connects a wallet sees a freeze land on testnet, sees a clawback refused for an authority that doesn't permit it, and sees the regulator notice clock start at the ledger timestamp.

## Positioning

Countries are data, not code. One set of Soroban contracts and one watcher serve every jurisdiction; a jurisdiction is a JSON rule set with cited sources (permitted authorities per action, notice deadlines and recipients, escrow identity checks). The contract enforces the rule set, so an officer cannot exceed the authority on file. Global product; Nigeria (deployed on testnet) and Ghana (pending operating rules) are the first rule sets.

## Operating Context

- Stellar testnet only. Contracts: `case_freeze` (cases, independent holds, clawback, seizure; holds the token's admin role), `p2p_escrow` (trades with attested release, refund at expiry, seizure of one trade), the RBK Stellar asset contract (authorization required). Addresses in `deployments/testnet.json`.
- Officers are allowlisted by a 2-of-3 multisig admin. For the demo, the app grants the connected wallet a testnet officer role on request, standing in for the admin's approval.
- Holders need a trustline and an officer's `authorize` before they can hold RBK. The issuer's master key is locked, so new RBK can only be transferred from existing holders.
- Escrow release needs an attester's ed25519 signature over the contract's `release_message`; the demo attester mocks the identity checks.
- A full trustline revoke is a second layer signed by the issuer's two revoke signers (`scripts/revoke.sh`), outside the app.
- The watcher indexes contract events into a feed and drafts regulator notices with deadlines from the rule set.

## Capabilities and Constraints

- Wallet-connected dApp: build, simulate, sign in the wallet, submit, confirm, re-read chain state.
- Code, interfaces and taglines stay jurisdiction-neutral; country specifics live in `rules/*.json`, README country sections and the replay page.
- Nothing is described as production-ready. Never commit keys, seeds or `.env` files.
- Not built: filing with regulators (notices are drafts), real identity checks, production key custody, audits, mainnet.

## Brand Commitments

Name: Rulebook. The previous visual identity (paper/serif, then dark mint) is not binding; the user asked to start fresh (2026-11-30).

## Evidence on Hand

- Live testnet deployment and transactions (`deployments/testnet.json`, `deployments/testnet-feed.json`, Stellar Expert links in README).
- Rule sets with legal sources: `rules/ng.json`, `rules/gh.json`.
- Offline replay of a recorded case: `apps/dashboard/public/replay.html`.
- No customers, testimonials, pricing or benchmarks exist; never invent them.

## Product Principles

1. Every action names its authority, and the chain is the record.
2. Show the refusal as clearly as the success: what the rule set forbids is the product.
3. Countries are configuration; nothing in the interface assumes one.
4. Honest status: testnet, mocked identity checks and drafts are labelled as such.

## Accessibility & Inclusion

WCAG 2.2 AA. Keyboard-complete wallet and transaction flows; states never conveyed by colour alone.

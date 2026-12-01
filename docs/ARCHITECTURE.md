# How an action becomes evidence

A freeze affects two systems. The ledger holds the decision and enforces transfer authorization. The operator’s private system holds the order and the eventual regulator receipt. The watcher joins the action to the version of the rule in force for that deployment. This lets an officer show when an action happened, when the notice was due and whether anyone recorded a submission.

```mermaid
flowchart LR
    Policies["Jurisdiction policy and SHA-256 archive"] --> Deploy["Deployment manifest"]
    Deploy --> Case["Case contract"]
    Deploy --> Escrow["Escrow contract"]
    Officer["Officer wallet and second signer"] --> Case
    Case -->|"trustline authorization or clawback"| SAC["Stellar Asset Contract"]
    Seller["Seller wallet"] -->|"deposit"| Escrow
    Provider["Private identity provider · demo mock"] -->|"signed match"| Escrow
    Escrow -->|"buyer release or seller refund"| SAC
    Case -->|"ledger events"| RPC["Stellar RPC"]
    Escrow -->|"ledger events"| RPC
    RPC --> Watcher["Watcher and SQLite archive"]
    Deploy --> Watcher
    Watcher -->|"local feed"| UI["Officer dashboard"]
    UI -->|"prepare action"| Officer
    UI -->|"draft PDF or register"| Human["Human filing officer"]
    Human -->|"off-chain submission record"| Watcher
```

### What the contracts decide

The case contract pins the SAC, escrow address, governor and a byte digest of the policy. An enabled officer records the case ID, authority, subjects and a private-order commitment. A freeze creates a hold attributed to that case. Releasing one hold requires a permitted releasing authority and a reference to the originating hold. Other holds survive. The contract protects the pooled escrow from officer actions. [Case ABI and errors](SPEC.md#case_freeze)

The escrow transfers the exact deposit into its own custody. An active attester signs the matched decision for a single trade and expiry. A successful release transfers to the stored buyer. At expiry anyone can trigger a refund to the stored seller. Settlement and status change commit together, so a refused transfer leaves the trade open. A new jurisdiction changes policy inputs and attestation capabilities. A new contract binary is required if a policy needs an enforcement primitive outside the approved schema. [Escrow ABI](SPEC.md#p2p_escrow) · [Rule schema](rule-set.schema.json)

### What the watcher must remember

Each manifest identifies a testnet epoch, a deployment ledger and exact contract code and policy digests. The watcher verifies the corresponding ledger, contract and constructor, persists the events and cursor in SQLite, then writes a local projection for the dashboard. The database retains records when they age out of the RPC window. A stale checkpoint outside verified coverage stops the affected stream and marks the gap in its feed. Back up the database and reviewed policy bytes together. The archive can answer historical questions independently of current contract rent. A submitted case-record read can extend its TTL. A read-only simulation incurs no rent and extends nothing. [Watcher operations](../packages/watcher/README.md)

Each notice retains its own action time, deadline, recipients, policy source, transaction and event identifier. If the policy has no published rule for that action, the decision is marked pending. An operator supplies the filing timestamp, channel and opaque receipt after submitting through the actual regulatory channel. The dashboard includes incomplete coverage and submission status in exports. [Example notice](../apps/dashboard/evidence/testnet-v2/case-2001-notice.pdf) · [Dashboard operations](../apps/dashboard/README.md)

### Who can change the outcome

The governor can change officers, rotate the escrow attester or reserve custodian and schedule contract code upgrades. A dishonest authorized majority can introduce future code after the delay. A dishonest identity provider can attest to a false match. A control on chain cannot see the bank payment, discover a missing order or independently verify a regulator accepted a report.

The fixed-stock case and escrow installations have no mint path after issuer lock. The separate guarded profile starts at verified zero supply. Its case contract holds SAC administration and accepts mint requests from its pinned guard. The guard counts all successful issuance, checks the proposed post-mint total against a fresh signed reserve report, and keeps adverse reports visible. Burns and clawbacks leave the issuance counter intact. The mock custodian supplies synthetic valuations. [Guard and testnet evidence](../contracts/reserve_guard/README.md) · [Governed upgrades](SPEC.md#adr-2--governed-upgrades)

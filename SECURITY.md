# Security policy

Report suspected vulnerabilities privately using GitHub’s **Report a vulnerability** form. This applies to the Soroban contracts, signing tools, watcher, dashboard, deployment scripts and their dependencies. The current development branch is `main` (v2). If a finding concerns an older contract or the v1 branch, identify that version in the report. [Open a private vulnerability report](https://github.com/dadadave80/rulebook/security/advisories/new)

## What to include

- The affected component and commit, or the public testnet contract address and network.
- The permission, asset or record at risk. Describe the behavior you observed and the behavior you expected.
- Minimal evidence from a local fixture or a disposable testnet account you control. A redacted log excerpt or public test transaction hash is usually enough to start.

Keep signing secrets, recovery phrases, customer records, bank identifiers and private orders out of reports and attachments. If a credential was exposed, identify its role and where it appeared. Coordinate disclosure in the private report so maintainers can investigate and prepare a fix.

## Deployment context

Rulebook’s published deployments use test assets. The identity provider and reserve custodian sign synthetic inputs. The threat model describes what an officer, governor or signer can do and which checks depend on an external institution. [Threat model](docs/THREAT_MODEL.md) · [Published security advisories](https://github.com/dadadave80/rulebook/security/advisories)

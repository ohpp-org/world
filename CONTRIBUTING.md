# Contributing to World

**Already in an assembled workspace?** Follow the [World walkthrough](demo/world.md). The contributor checks and workspace creation commands require the World Git checkout. There, `make cli` runs unit tests. In the assembled directory, `make cli` launches the shared development simulator and `make world-cli` launches the private World simulator.

Follow the [community guide](https://github.com/ohpp-org/.github/blob/main/CONTRIBUTING.md) and [report vulnerabilities privately](https://github.com/ohpp-org/.github/blob/main/SECURITY.md).

Start with the [host prerequisites](README.md#check-a-change). For a design question, use [OHPP Discussions](https://github.com/orgs/ohpp-org/discussions). Keep company policy in the relevant demo. Propose protocol and conformance changes in the [original project](https://github.com/itsrobbie/open-human-participation-protocol).

## Test your change

Add a regression case at the lowest layer that can reproduce the issue. Assembly copies tracked World files, including working edits, and omits deletions. Add new files to the Git index before testing. Check the path mapping in [the assembler](tools/workspace.py) when adding a new component.

| Area | Command | Evidence |
| --- | --- | --- |
| World wiring | `make contracts` | Make plans, fixture isolation, routing and landing links |
| Agent | `make agent` | Production build and unit tests |
| Alternate | `make interop` | In-process provider tests |
| Node companies | `make pizza`, `make marketplace` | SDK and app builds, backend tests |
| .NET companies | `make bank`, `make insurance` | Unit tests excluding Insurance repository storage, UI builds, plus offline strict and UI tests for Bank |
| Client | `make cli` | CLI unit tests |
| Browser scenarios | `make e2e` | Playwright discovery only |

Run `make verify` for all host checks. For changes that affect the relevant services, CI also requires Playwright against a disposable Compose stack, a cross-provider handoff, PostgreSQL storage and role checks, isolated TLS journeys and macOS Swift tests. The host and Swift checks read the current Bank appendix. These checks leave physical devices and the private World session unverified.

## Open a pull request

Describe the scenario, expected outcome, checks run and any remaining gaps. Use synthetic examples and redact credentials, tokens and receipts. Keep changes focused for the interoperability maintainers. Pull requests and pushes to main run World contracts and affected suites. Shared infrastructure changes run the full set. The final check is **World verification**.

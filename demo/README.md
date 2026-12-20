# Try the OHPP examples

Use an isolated machine with Docker Compose v2 and synthetic accounts only. Run commands from the assembled workspace root. Use the [quick start](https://github.com/itsrobbie/open-human-participation-protocol/blob/99c04b928c0cf902843085ac4b69a419b4788241/docs/06-getting-started/01-quick-start.md) only for sample accounts and example interactions. Use the commands below for this workspace.

For one scripted agent across four companies, follow [OHPP World](world.md) instead of starting the standard stack below. Choose an unused stack number in place of 7 and keep it for every command.

```sh
make check
make STACK_ID=7 dev
make STACK_ID=7 urls
```

Use the printed URLs. For the terminal simulator run `make STACK_ID=7 cli` and exit with Ctrl+C. To stop just your tenant’s apps, run `make STACK_ID=7 dev-apps-down`. This leaves the shared backing services running. Avoid `make dev-down` on shared hosts because it removes backing containers for every tenant.

| Try this | What to observe |
| --- | --- |
| Portal → Protocol Lab | Send a typed request, respond in Pending and inspect the returned record. |
| [Scripted order agent](agent/README.md) | Place the same order before and after linking Pizza. See where Pizza waits for a direct answer. |
| [Pizza and Insurance](world.md#start-a-private-session) | For the iPhone simulator, follow the private World guide on stack 0. Start with `make STACK_ID=0 world` instead of `make dev`. Use the same Flutter client with two unrelated services. Only the requester knows how to complete the order or update the claim. |
| [Change providers and clients](interop/README.md) | Start the separate opt-in walkthrough for a single-choice request. Follow its own stack instructions. |
| [Terminal simulator](client-cli/README.md) | Register a development device and answer from a terminal. |

The [demo apps](mock-apps/) use synthetic data. Bank, Insurance, Pizza and Marketplace own their policies and outcomes. Their business rules are examples. The [protocol](https://github.com/itsrobbie/open-human-participation-protocol/blob/99c04b928c0cf902843085ac4b69a419b4788241/docs/04-specification/README.md) defines the exchange they share.

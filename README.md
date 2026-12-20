# OHPP World

**Already in an assembled workspace?** Follow the [World walkthrough](demo/world.md). The contributor checks and workspace creation commands require the World Git checkout. There, `make cli` runs unit tests. In the assembled directory, `make cli` launches the shared development simulator and `make world-cli` launches the private World simulator.

Try a scripted agent with Pizza, Marketplace, Bank and Insurance. Switch providers in the same CLI and compare the outcome recorded by each company. Use synthetic accounts only. The demos cannot move money or ship orders.

This checkout owns the [examples](demo/README.md), [landing page](platform/landing/), [World database](platform/world-database/), scenario orchestration and [browser scenarios](tests/e2e/). The [original project](https://github.com/itsrobbie/open-human-participation-protocol/tree/99c04b928c0cf902843085ac4b69a419b4788241) remains authoritative for protocol documentation, public contracts and conformance.

## Check a change

Use Git, GNU Make, Bash, realpath, Python 3.12+, Ruby with YAML and Node.js 22 with npm. Install the .NET 8 SDK for Bank, Insurance and the CLI. From this checkout run:

```sh
make help
make contracts
```

Each check builds a fresh temporary workspace from tracked World files and the [exact revisions](tools/workspace.py) of `ohpp-org/sdk-dotnet`, `ohpp-org/sdk-node` and `ohpp-org/platform`. Run `make verify` for all host checks. Playwright lists scenarios here. CI runs them on a disposable runner.

[The Node SDK manifest](sdks/node/package.json) lets dependency tools resolve the local SDK path before assembly. It contains only package metadata. Assembly checks it against the pinned SDK and uses the full SDK from that revision. When changing the pin, refresh the manifest from the SDK, omitting `scripts` and `devDependencies`.

To use local mirrors, set `OHPP_REPOS` to an absolute directory containing Git repositories named `sdk-dotnet`, `sdk-node` and `platform` with those commits. This also works with local bare mirrors. A missing pin stops assembly. Only World includes working edits. Package installs may need network access.

The Release builds use the checked-in CLI client, OpenAPI schemas and web assets. The Bank and Insurance UI checks regenerate TypeScript bindings from each company’s schema. Debug-only Swagger and NSwag generation tools are outside these checks.

## Run it locally

Use a disposable machine or an isolated development network and synthetic data only. Demo passwords are public, services share development certificates and published ports may be reachable from other machines. Keep the stack off public and shared networks. Use different credentials for any real account.

For a private World session also use Docker with Compose v2 supporting `!override`. Choose an unused stack number and leave port 8180 free. Run `make workspace` only from the Git checkout. Choose a **new** directory outside it:

```sh
make workspace DEST="$HOME/world-session"
make -C "$HOME/world-session" STACK_ID=7 world
```

Follow the [World walkthrough](demo/world.md) from the assembled directory. Its Makefile provides the stack commands. For the optional simulator preview use Flutter, Xcode and a booted iPhone simulator on macOS with stack 0. In every terminal use the same directory and stack number. For example:

```sh
make -C "$HOME/world-session" STACK_ID=7 world-cli
```

When finished, the following removes that session's containers and volumes, including its data:

```sh
make -C "$HOME/world-session" STACK_ID=7 world-stop
```

Keep the directory until teardown. A workspace is a snapshot. Edit this checkout and assemble a fresh directory for later changes. Other [demo walkthroughs](demo/README.md) also assume the assembled directory and may use shared development services.

See [Contributing](CONTRIBUTING.md) for targeted checks and review guidance.

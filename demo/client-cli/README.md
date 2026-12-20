# CLI attester simulator

This command-line program is a development simulator for the OHPP Attester role. For mobile interaction see the [Flutter client](https://github.com/itsrobbie/open-human-participation-protocol/blob/99c04b928c0cf902843085ac4b69a419b4788241/platform/client-app/README.md). It exists to exercise device registration, Resolver delivery, human response collection, ES256 signing, and attestation submission without a mobile build.

## Run it

In an [assembled workspace](../../README.md#run-it-locally), use the same stack number for every command. Start the shared development stack with `make dev` and run `make cli`. On the first run, enter your Reference email and password at the `Email:` and `Password:` prompts. The simulator registers its own device with the Resolver over HTTPS.

For [Demo World](../world.md), run `make world-cli` and choose a provider. Use the matching local demo account.

| Provider | Email | Password |
| --- | --- | --- |
| Reference | `demo@ohpp.dev` | `demo` |
| Alternate | `guest@example.test` | `guest` |

World keeps one device per provider until you quit. For each service, paste its registration URI and choose a response when the question appears.

## Listen for requests with `make cli`

The simulator registers its public key, fetches requests that are already pending, and then listens for new requests over server-sent events. For Select requests, enter the displayed option number. For other supported requests, enter the requested value. The simulator signs and submits the resulting attestation.

Stop it with Ctrl+C. Its token and ES256 key pair are stored in the `cli_config` Docker volume, so `make cli` reconnects with the same device identity on the next run.

## Reset its identity

Run:

```text
make cli-reset
```

This deletes only `/root/.ohpp/cli-config.json` from the CLI configuration volume. It does not delete the World database. The next `make cli` run asks you to sign in and generates a new key pair. Revoke the old device in Portal if it should no longer be trusted.

## Limits

The simulator is terminal-only and is intended for development. It does not provide mobile secure storage, push notifications, biometric confirmation, rich request rendering, or production device lifecycle behavior.

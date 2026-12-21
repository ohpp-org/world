SHELL := /bin/bash
.DEFAULT_GOAL := help
stack_goals := world world-cli world-owner world-stop dev dev-analytics dev-apps-down dev-down urls cli cli-reset \
    flutter-play-device flutter-play-sim verify-analytics verify-landing verify-flutter-telemetry \
    verify-observability attest-smoke flutter-verify-pinning \
    independence independence-stop substitution-up substitution-cli substitution-flutter \
    substitution-stop test test-backing-up tenant-db-init backing-db-init dev-backing-up
.PHONY: help check $(stack_goals) build-node-sdk build-pizza build-marketplace \
    test-unit-bank test-unit-bank-ui test-unit-bank-base-offline test-unit-bank-offline \
    test-unit-cli test-unit-pizza test-unit-marketplace

# Host suites never allocate a stack or read a developer's overrides.
ifneq ($(filter $(stack_goals),$(MAKECMDGOALS)),)
-include .env.local
# Optional clean HTTPS Resolver origin for flutter-play-device only, as an
# alternative to FLUTTER_DEVICE_HOST, e.g.
#   FLUTTER_RESOLVER_URL=https://my-mac.my-tailnet.ts.net:8443
# No path, query, fragment or credentials. When set, only RESOLVER_URL is
# defined (no identity-provider define) and the host fallback is ignored.
# Frozen unexpanded so a value containing $(...) is never executed by Make;
# the recipe reads it from the shell environment and validates it there.
FLUTTER_RESOLVER_URL ?=
override FLUTTER_RESOLVER_URL := $(value FLUTTER_RESOLVER_URL)
export FLUTTER_RESOLVER_URL
STACK_ID := $(shell STACK_ID=$(STACK_ID) scripts/stack-alloc.sh)
ifeq ($(strip $(STACK_ID)),)
$(error Unable to allocate stack)
endif
ifneq ($(shell STACK_ID=$(STACK_ID) scripts/stack-derive.sh > .stack.env && echo ok),ok)
$(error Unable to derive stack environment)
endif
include .stack.env
export
endif

observability_install := npm ci --prefix tests/e2e && tests/e2e/node_modules/.bin/playwright install chromium

help:
	@echo 'Before verify-observability run: $(observability_install)'
	@echo 'Private session: world world-cli world-owner world-stop'
	@echo 'Shared development: check dev dev-analytics urls cli cli-reset dev-apps-down'
	@echo 'dev-down also stops shared backing for all tenants'
	@echo 'Manual preview: flutter-play-sim flutter-play-device'
	@echo 'Dev checks: verify-analytics verify-landing verify-flutter-telemetry verify-observability attest-smoke flutter-verify-pinning'
	@echo 'Workshops: independence independence-stop substitution-up substitution-cli substitution-flutter substitution-stop'
	@echo 'Disposable runner only: test (resets tenant data)'

check:
	@for tool in docker node npm python3; do command -v $$tool || exit 1; done
	@docker compose version

COMPOSE = docker compose --progress quiet -p $(OHPP_PROJECT) -f docker-compose.apps.yml --profile apps
COMPOSE_BACKING = docker compose --progress quiet -p ohpp-backing -f docker-compose.backing.yml --profile backing
APP_SERVICES = resolver portal bank insurance-claims pizza agent marketplace landing

backing-db-init: dev-backing-up ## Initialize shared/global DB objects ONCE (cluster roles + observability DBs). Not per tenant.
	$(COMPOSE_BACKING) up -d --wait postgres
	docker compose -p ohpp-backing -f docker-compose.backing.yml exec -T postgres psql -U ohpp -d ohpp -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/001_roles.sql
	docker compose -p ohpp-backing -f docker-compose.backing.yml exec -T postgres psql -U ohpp -d ohpp -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/002_observability_databases.sql

tenant-db-init: backing-db-init ## Create + migrate THIS tenant's database (ohpp_$(STACK_ID)); applies per-tenant schemas
	@docker compose -p ohpp-backing -f docker-compose.backing.yml exec -T postgres \
		psql -U ohpp -d ohpp -tAc "SELECT 1 FROM pg_database WHERE datname='$(OHPP_DB_NAME)'" | grep -q 1 \
		|| docker compose -p ohpp-backing -f docker-compose.backing.yml exec -T postgres createdb -U ohpp -O ohpp $(OHPP_DB_NAME)
	docker compose -p ohpp-backing -f docker-compose.backing.yml exec -T postgres psql -U ohpp -d $(OHPP_DB_NAME) -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/003_tenant_schemas.sql

dev-backing-up: ## Start ONLY the backing tier (third-party services)
	@python3 scripts/gen-keycloak-redirects.py >/dev/null
	$(COMPOSE_BACKING) up -d $(BACKING_START_ARGS)
	@echo "  Backing tier started."

dev: tenant-db-init
	$(COMPOSE) up --build -d --wait $(APP_SERVICES)
	@echo "Open http://localhost:$(OHPP_PORT_LANDING)"

ANALYTICS_COMPOSE = $(COMPOSE_BACKING) --profile analytics

dev-analytics: tenant-db-init
	$(ANALYTICS_COMPOSE) up --build -d --wait umami minio mailpit openbao
	$(COMPOSE) up --build -d --wait $(APP_SERVICES)
	$(ANALYTICS_COMPOSE) up umami-init
	@echo "Open http://localhost:$(OHPP_PORT_LANDING)"

urls: ## Print every service URL (the landing page at :8888 shows these too)
	@echo "  Front door:       http://localhost:$(OHPP_PORT_LANDING)  (start here)"
	@echo "  --- Demo apps (tenant stack $(STACK_ID)) ---"
	@echo "  Bank:             http://localhost:$(OHPP_PORT_BANK)"
	@echo "  Insurance Claims: http://localhost:$(OHPP_PORT_INSURANCE)"
	@echo "  Pizza:            http://localhost:$(OHPP_PORT_PIZZA)"
	@echo "  Agent:            http://localhost:$(OHPP_PORT_AGENT)"
	@echo "  Marketplace:      http://localhost:$(OHPP_PORT_MARKETPLACE)"
	@echo "  --- Platform (tenant stack $(STACK_ID)) ---"
	@echo "  Portal:           http://localhost:$(OHPP_PORT_PORTAL)"
	@echo "  Resolver API:     http://localhost:$(OHPP_PORT_RESOLVER_HTTP)/swagger"
	@echo "  --- Observability (shared backing) ---"
	@echo "  Grafana:          http://localhost:3001  (logs/traces/metrics - single pane)"
	@echo "  Prometheus:       http://localhost:9090"
	@echo "  GlitchTip:        http://localhost:8000  (crash/error reporting)"
	@echo "  Umami:            http://localhost:8001  (analytics; opt-in: make dev-analytics)"
	@echo "  --- Dev tools ---"
	@echo "  CLI attester:     make cli"

dev-apps-down:
	$(COMPOSE) stop $(APP_SERVICES)

dev-down: ## Stop the entire dev stack (both tiers)
	$(COMPOSE) --profile tools down
	$(COMPOSE_BACKING) --profile analytics down

cli: ## Run the interactive development attester simulator
	$(COMPOSE) --profile tools run --build --rm cli

SUBSTITUTION = $(COMPOSE) -f docker-compose.substitution.yml --profile tools
INDEPENDENCE = $(SUBSTITUTION) -f docker-compose.independence.yml

include scripts/world.mk

independence independence-stop: override OHPP_PROJECT := $(OHPP_PROJECT)-independence
independence: override OHPP_DB_NAME := $(OHPP_DB_NAME)_independence
independence: BACKING_START_ARGS := --wait postgres keycloak
independence: tenant-db-init sdks/node/node_modules/.package-lock.json ## Delegate a synthetic question across providers over local HTTPS
	$(MAKE) build-node-sdk
	$(COMPOSE_BACKING) run --rm --no-deps -e CERT_SERVICES="alternate requester" cert-init
	$(INDEPENDENCE) run --rm --no-deps substitution-certs
	$(INDEPENDENCE) run --rm --no-deps requester-certs
	# Start a new one-use registration and grant session on every run.
	$(INDEPENDENCE) up --build --force-recreate -d --wait resolver alternate
	$(INDEPENDENCE) run --rm --no-deps --use-aliases -T requester

independence-stop: ## Stop the delegation demo and remove its private copies of development certificates
	$(INDEPENDENCE) down --volumes

substitution-up: BACKING_START_ARGS := --wait postgres keycloak
substitution-up: tenant-db-init ## Start the local provider and client substitution demo in a fresh tenant
	$(COMPOSE_BACKING) run --rm --no-deps -e CERT_SERVICES=alternate cert-init
	$(SUBSTITUTION) run --rm --no-deps substitution-certs
	$(SUBSTITUTION) build cli
	$(SUBSTITUTION) up --build -d --wait resolver alternate insurance-claims
	@echo "Insurance: http://localhost:$(OHPP_PORT_INSURANCE)   CLI: make substitution-cli"

substitution-cli: ## Choose a provider, connect a requester and answer a select request
	$(SUBSTITUTION) run --rm --no-deps cli --choose

FLUTTER = python3 -c 'import subprocess, sys; sys.exit(subprocess.call(sys.argv[1:], cwd="platform/client-app"))' flutter

substitution-flutter: ## Paste a local link and answer one select in Flutter on the host (OHPP_OPTION=key)
	@set -eu; umask 077; \
	test -n "$$OHPP_OPTION" || { echo 'Set OHPP_OPTION to the expected option key.'; exit 1; }; \
	link=$$(mktemp); trap 'rm -f "$$link"' EXIT; \
	printf 'Paste registration URI: '; IFS= read -r uri; printf '%s' "$$uri" > "$$link"; \
	OHPP_LINK_FILE="$$link" $(FLUTTER) test tool/substitution_test.dart --dart-define=E2E_RESOLVER_URL=http://localhost:$(OHPP_PORT_RESOLVER_HTTP) --dart-define=E2E_KEYCLOAK_URL=http://localhost:8080 --dart-define=OHPP_ANTI_AGENT_MODE=test

substitution-stop: ## Stop only the substitution demo services in this tenant
	$(SUBSTITUTION) stop insurance-claims alternate resolver

cli-reset: ## Forget the CLI simulator token and signing keys
	$(COMPOSE) --profile tools run --rm --entrypoint sh cli -c 'rm -f /root/.ohpp/cli-config.json'

# The interactive preview uses the isolated World identity service.
flutter-play-sim:
	@test "$(STACK_ID)" = 0 || { echo 'Use World with STACK_ID=0'; exit 1; }
	@sim=$$(scripts/resolve-ios-simulator.sh) && $(FLUTTER) run -d "$$sim" \
		--dart-define=OHPP_ANTI_AGENT_MODE=test --dart-define=RESOLVER_URL=http://localhost:5050

verify-analytics:
	bash platform/observability/umami/verify-analytics.sh

verify-landing:
	bash platform/landing/verify-landing.sh

verify-flutter-telemetry:
	bash platform/client-app/verify-flutter-telemetry.sh

verify-observability: ## Whole-world observability sweep against the dev stack (run 'make dev-analytics' first)
	@test -x tests/e2e/node_modules/.bin/playwright || \
	  { echo 'Playwright and Chromium required. Run: $(observability_install)' >&2; exit 1; }
	@echo "Checking the dev stack + analytics profile are up..."
	@curl -sf http://localhost:$(OHPP_PORT_RESOLVER_HTTP)/health > /dev/null 2>&1 || (echo "Error: dev stack not running. Start it with 'make dev' first." && exit 1)
	@curl -sf http://localhost:8001/api/heartbeat > /dev/null 2>&1 || (echo "Error: Umami not running. Start it with 'make dev-analytics' first." && exit 1)
	tests/e2e/node_modules/.bin/playwright test --config tests/e2e/playwright.observability.config.ts

attest-smoke: ## HTTP-only smoke of the device attestation chain (bank transfer -> device approves -> Completed). Run 'make dev' first. Localizes backend failures independent of the Flutter app.
	@test "$(STACK_ID)" = 0 || { echo 'This check uses the default dev ports (STACK_ID=0)'; exit 1; }
	@curl -sf http://localhost:5050/health > /dev/null 2>&1 || (echo "Error: Dev stack not running. Start it with 'make dev' first." && exit 1)
	./scripts/attest-smoke.sh

flutter-verify-pinning: ## Live cert-pinning check: real Dio+adapter accepts the resolver's real cert, rejects a wrong one (needs 'make dev')
	@test "$(STACK_ID)" = 0 || { echo 'This check uses the default dev ports (STACK_ID=0)'; exit 1; }
	@echo "Reading dev root CA from the ca_certs volume..."
	@ROOT_CA_B64="$$($(COMPOSE_BACKING) run --rm --no-deps -T --entrypoint sh cert-init -c 'base64 /certs/root_ca.crt' | tr -d '\r\n')"; \
	if [ -z "$$ROOT_CA_B64" ]; then echo "Error: could not read dev root CA. Run 'make dev' first." && exit 1; fi; \
	$(FLUTTER) test test_e2e/cert_pinning_live_test.dart \
		--dart-define=RESOLVER_TLS_URL=https://localhost:5443 \
		--dart-define=DEV_ROOT_CA_PEM_B64="$$ROOT_CA_B64"

FLUTTER_OBS_DEFINES = \
	$(if $(OTEL_ENDPOINT),--dart-define=OTEL_ENDPOINT=$(OTEL_ENDPOINT),) \
	$(if $(CRASH_DSN),--dart-define=CRASH_DSN=$(CRASH_DSN),) \
	$(if $(ANALYTICS_HOST),--dart-define=ANALYTICS_HOST=$(ANALYTICS_HOST),) \
	$(if $(ANALYTICS_KEY),--dart-define=ANALYTICS_KEY=$(ANALYTICS_KEY),)
FLUTTER_DEVICE_DEFINES = \
	$(if $(FLUTTER_DEVICE_HOST),--dart-define=RESOLVER_URL=http://$(FLUTTER_DEVICE_HOST):5050,) \
	$(if $(FLUTTER_DEVICE_HOST),--dart-define=KEYCLOAK_TOKEN_URL=http://$(FLUTTER_DEVICE_HOST):8080/realms/ohpp/protocol/openid-connect/token,)

flutter-play-device: ## UX/UI hands-on: Install a release build via USB with FLUTTER_RESOLVER_URL (HTTPS origin) or FLUTTER_DEVICE_HOST
	@[ -n "$$FLUTTER_DEVICE_ID" ] || (echo "Error: set FLUTTER_DEVICE_ID in .env.local (see 'flutter devices')." && exit 1)
	@[ -n "$$FLUTTER_DEVICE_HOST" ] || [ -n "$$FLUTTER_RESOLVER_URL" ] || (echo "Error: set FLUTTER_DEVICE_HOST in .env.local (LAN IP or tailnet host the phone can reach), or FLUTTER_RESOLVER_URL=https://<host>[:port]." && exit 1)
	@if [ -n "$$FLUTTER_RESOLVER_URL" ]; then \
		python3 -c 'import os,re,sys; u=os.environ["FLUTTER_RESOLVER_URL"]; m=re.fullmatch(r"https://((?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)*[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)(?::([0-9]+))?", u); sys.exit(0 if m and (m.group(2) is None or 1 <= int(m.group(2)) <= 65535) else 1)' \
		|| (echo "Error: FLUTTER_RESOLVER_URL must be a clean HTTPS origin, e.g. https://my-mac.my-tailnet.ts.net[:port] (no path, query, fragment or credentials)." >&2; exit 1); \
	fi
	@echo "Checking the iPhone is unlocked (a locked device can't install/launch)..."
	@./scripts/check-ios-device-unlocked.sh "$$FLUTTER_DEVICE_ID"
	@# Incremental by default. Pass FLUTTER_PLAY_CLEAN=1 to force a fresh build
	@# (use when a code change isn't showing up on the device).
	@if [ -n "$(FLUTTER_PLAY_CLEAN)" ]; then \
		echo "FLUTTER_PLAY_CLEAN set: forcing a clean rebuild..."; \
		$(FLUTTER) clean && rm -rf platform/client-app/build/ios; \
	fi
	@if [ -n "$$FLUTTER_RESOLVER_URL" ]; then \
		echo "Installing RELEASE build on $$FLUTTER_DEVICE_ID, Resolver URL $$FLUTTER_RESOLVER_URL ..."; \
		$(FLUTTER) run --release -d "$$FLUTTER_DEVICE_ID" --dart-define=RESOLVER_URL="$$FLUTTER_RESOLVER_URL" $(FLUTTER_OBS_DEFINES); \
	else \
		echo "Installing RELEASE build on $$FLUTTER_DEVICE_ID, backend host $$FLUTTER_DEVICE_HOST ..."; \
		$(FLUTTER) run --release -d "$$FLUTTER_DEVICE_ID" $(FLUTTER_DEVICE_DEFINES) $(FLUTTER_OBS_DEFINES); \
	fi

test: ## Run Playwright only on a disposable runner (resets tenant data)
	tests/e2e/node_modules/.bin/playwright test --forbid-only --config tests/e2e/playwright.config.ts

sdks/node/node_modules/.package-lock.json: sdks/node/package.json sdks/node/package-lock.json
	npm ci --prefix sdks/node --ignore-scripts --no-fund --no-audit

test-unit-bank: test-unit-bank-base-offline ## Run service-free Bank tests

test-unit-bank-ui: ## Check the Bank form without running a server
	npm --prefix demo/mock-apps/dotnet/bank/ui run test:unit

# ----- HARDENING-U1 offline synthetic Demo Bank gate -----
# The synthetic frozen JSON appendix is bundled test-locally
# (demo/mock-apps/dotnet/bank/tests/Bank.Tests.OfflineStrict/FrozenAppendix.json)
# and loaded portably from a fresh checkout; no private local path or env var
# is required, and the appendix bytes are never printed by this Makefile.
# The pinned appendix digest is verified once, authoritatively, inside the
# C# fixture (FrozenFixture.Load), so Make must not duplicate that check at
# parse time. Missing input fails the gate, never skips. Isolation is
# explicit: when only these offline targets are requested, the parse-time
# guard above bypasses stack allocation/derivation and .stack.env
# inclusion entirely, so Make never scans or uses a shared stack,
# container or service. No target in this section touches Docker.
# Each offline target uses a private mktemp -d directory in its own recipe
# and removes it with trap on EXIT, never a shared global directory. The
# fixture target runs all fixture tests by default; pass FILTER=<expr> for a
# narrowed run (for example the single RED test). The recipe checks that
# the temporary TRX reports at least one executed test before cleaning it up.
FILTER ?=

test-unit-bank-offline: ## Run offline strict Bank tests (frozen v5 fixture, no services)
	@trxdir=$$(mktemp -d) || { echo "mktemp failed for offline TRX directory" >&2; exit 1; } ; trap 'rm -rf "$$trxdir"' EXIT ; \
	dotnet test demo/mock-apps/dotnet/bank/tests/Bank.Tests.OfflineStrict/Bank.Tests.OfflineStrict.csproj $(if $(FILTER),--filter "$(FILTER)") --logger "trx;LogFileName=offline-strict.trx" --results-directory "$$trxdir"; status=$$?; \
	echo "TRX: $$trxdir/offline-strict.trx" ; \
	if ! grep -q '<Counters[^>]*[[:space:]]executed="[1-9][0-9]*"[^>]*>' "$$trxdir/offline-strict.trx" 2>/dev/null; then echo "Expected at least one executed test in TRX" >&2; exit 1; fi ; \
	if grep -q '<Counters[^>]*[[:space:]]notExecuted="[1-9]' "$$trxdir/offline-strict.trx"; then echo "Bank checks must execute without skips" >&2; exit 1; fi ; \
	exit $$status

test-unit-bank-base-offline: ## Run the isolated Bank unit project
	@trxdir=$$(mktemp -d) || { echo "mktemp failed for base TRX directory" >&2; exit 1; } ; trap 'rm -rf "$$trxdir"' EXIT ; \
	dotnet test demo/mock-apps/dotnet/bank/tests/Bank.Tests.Unit/Bank.Tests.Unit.csproj --configuration Release $(if $(FILTER),--filter "$(FILTER)") --logger "trx;LogFileName=bank-base.trx" --results-directory "$$trxdir" ; status=$$? ; \
	echo "TRX: $$trxdir/bank-base.trx" ; \
	if ! grep -q '<Counters[^>]*[[:space:]]executed="[1-9][0-9]*"[^>]*>' "$$trxdir/bank-base.trx" 2>/dev/null; then echo "Expected at least one executed test in TRX" >&2; exit 1; fi ; \
	if grep -q '<Counters[^>]*[[:space:]]notExecuted="[1-9]' "$$trxdir/bank-base.trx"; then echo "Bank checks must execute without skips" >&2; exit 1; fi ; \
	exit $$status

test-unit-cli: ## Run CLI attester simulator unit tests
	dotnet test demo/client-cli/tests/OHPP.Cli.Tests.Unit/OHPP.Cli.Tests.Unit.csproj --configuration Release -- RunConfiguration.TreatNoTestsAsError=true

test-unit-pizza: ## Run Pizza app unit + integration tests
	npm --prefix demo/mock-apps/node/pizza run test

test-unit-marketplace: ## Run Marketplace app unit + integration tests
	npm --prefix demo/mock-apps/node/marketplace run test

build-node-sdk: ## Build the Node OHPP SDK
	npm --prefix sdks/node run build

build-pizza: ## Build the Pizza app (backend + frontend)
	npm --prefix sdks/node run build
	npm --prefix demo/mock-apps/node/pizza run build
	npm --prefix demo/mock-apps/node/pizza/client run build

build-marketplace: ## Build the Marketplace app (backend + frontend)
	npm --prefix sdks/node run build
	npm --prefix demo/mock-apps/node/marketplace run build
	npm --prefix demo/mock-apps/node/marketplace/client run build

TEST_BACKING_SERVICES = postgres keycloak otel-collector tempo

test-backing-up: ## Ensure the shared backing tier is up (same one dev uses)
	@python3 scripts/gen-keycloak-redirects.py >/dev/null
	$(COMPOSE_BACKING) up cert-init
	$(COMPOSE_BACKING) up -d --wait $(TEST_BACKING_SERVICES)

# Cross-repository checks use the Bank implementation and appendix in this workspace.
.PHONY: test-integration-bank test-integration-bank-lab-fence test-lab-composition \
    test-bank-phone-tls test-lab-journey test-lab-strict-tls test-ios-strict-native-host test-phone-decision

define checked_project
@dir=$$(mktemp -d) || exit 1; trap 'rm -rf "$$dir"' EXIT; \
dotnet test $(1) --logger 'trx;LogFileName=results.trx' --results-directory "$$dir" -- RunConfiguration.TreatNoTestsAsError=true && \
grep -Eq '<Counters .*executed="[1-9][0-9]*".*notExecuted="0"' "$$dir/results.trx" || \
{ echo "Expected a successful, nonempty test run without skips" >&2; exit 1; }
endef

test-phone-decision:
	$(call checked_project,platform/resolver/tests/OHPP.Tests.Integration.Api -c Release --filter "FullyQualifiedName~.PhoneDecisionTests")

test-integration-bank-lab-fence:
	$(call checked_project,demo/mock-apps/dotnet/bank/tests/Bank.Tests.LabFence -c Release)

test-lab-composition:
	$(call checked_project,platform/resolver/tests/OHPP.Tests.LabComposition -c Release --filter "FullyQualifiedName!~PaymentJourneyTests")

test-integration-bank: ## Exercise real Bank storage against disposable PostgreSQL
	$(call checked_project,demo/mock-apps/dotnet/bank/tests/Bank.Tests.Integration/Bank.Tests.Integration.csproj --configuration Release --filter "FullyQualifiedName!~.PhoneReview.$(if $(FILTER),&($(FILTER)))")

test-bank-phone-tls: ## Run Bank phone mTLS on isolated Linux loopback with a cached SDK
	dotnet build demo/mock-apps/dotnet/bank/tests/Bank.Tests.Integration -c Release --nologo
	@dir=demo/mock-apps/dotnet/bank/tests/Bank.Tests.Integration/bin/Release/net8.0; \
	COPYFILE_DISABLE=1 tar --format=ustar -C "$$dir" -cf - . | \
	docker run --rm -i --network none --pull never -e DOTNET_CLI_TELEMETRY_OPTOUT=1 \
		mcr.microsoft.com/dotnet/sdk@sha256:1b955f179b02df4f0eb5fadedaa898cbe44d620a64aab52eec72c8e91d1355b5 \
		sh -ec 'mkdir /tests; tar -xf - -C /tests; \
		dotnet vstest /tests/Bank.Tests.Integration.dll --TestCaseFilter:"FullyQualifiedName~.PhoneReview." \
		--logger:"trx;LogFileName=phone.trx" --ResultsDirectory:/tmp/result; \
		grep -Eq "<Counters total=\"[1-9][0-9]*\" executed=\"[1-9][0-9]*\" passed=\"[1-9][0-9]*\" failed=\"0\"" /tmp/result/phone.trx'

test-lab-journey: ## Run isolated signed TLS journeys on disposable lab primaries
	sh platform/resolver/tests/OHPP.Tests.LabComposition/journey.sh

test-lab-strict-tls: ## Run strict loopback TLS smoke (pinned SDK container, network none, no pull)
	@pubdir=$$(mktemp -d) || { echo "mktemp failed" >&2; exit 1; } ; trap 'rm -rf "$$pubdir"' EXIT ; \
	mkdir -p "$$pubdir/publish" && dotnet publish platform/resolver/src/OHPP.Presentation.Api/OHPP.Presentation.Api.csproj -c Release -o "$$pubdir/publish" --nologo >/dev/null || { echo "publish failed" >&2; exit 1; } ; \
	cp platform/resolver/tests/OHPP.Tests.LabComposition/strict-loopback-smoke.sh "$$pubdir/" || exit 1 ; \
	COPYFILE_DISABLE=1 tar --format=ustar -C "$$pubdir" -cf - . | docker run -i --rm --network none --pull never \
		mcr.microsoft.com/dotnet/sdk@sha256:1b955f179b02df4f0eb5fadedaa898cbe44d620a64aab52eec72c8e91d1355b5 \
		sh -ec 'tar -xf - -C /; sh /strict-loopback-smoke.sh'

test-ios-strict-native-host: ## Run native review logic on macOS without an iOS runtime
	@work=$$(mktemp -d) || exit 1; trap 'rm -rf "$$work"' EXIT; \
	swift test --package-path platform/client-app/ios/StrictNativeCore --scratch-path "$$work" $(if $(SWIFT_TEST_FILTER),--filter "$(SWIFT_TEST_FILTER)")

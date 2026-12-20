SHELL := /bin/bash
checks := contracts agent interop pizza marketplace bank insurance cli e2e
.NOTPARALLEL:
.PHONY: help verify workspace $(checks)

help:
	@echo 'make verify     Run all service-free checks sequentially'
	@echo 'Individual checks: $(checks)'
	@echo 'make workspace DEST=/new/path   Prepare a persistent checkout for make world'

workspace:
	@test -n "$$DEST" || { echo 'Set DEST to a new directory outside this repository'; exit 2; }
	python3 tools/workspace.py "$$DEST"

verify: $(checks)

# Each suite gets its own disposable tree, including dependency installs.
$(checks):
	@set -eu; tmp=$$(mktemp -d); trap 'rm -rf "$$tmp"' EXIT; \
	w="$$(realpath "$$tmp")/source"; python3 tools/workspace.py "$$w"; \
	export DOCKER_HOST=unix:///nonexistent OHPP_ALLOC_SKIP_DOCKER=1; \
	host() { $(MAKE) -C "$$w" "$$@"; }; \
	install_deps() { npm ci --prefix "$$w/$$1" --no-audit --no-fund --ignore-scripts; }; \
	build_ui() { install_deps "$$1"; npm --prefix "$$w/$$1" run build; }; \
	case "$@" in \
	  contracts) MAKEFLAGS= node --test "$$w"/tests/contracts/*.test.mjs ;; \
	  agent) build_ui demo/agent; npm --prefix "$$w/demo/agent" test ;; \
	  interop) node --test "$$w"/demo/interop/alternate/*.test.mjs ;; \
	  pizza|marketplace) app=demo/mock-apps/node/$@; \
	    host sdks/node/node_modules/.package-lock.json; install_deps "$$app"; install_deps "$$app/client"; \
	    host build-$@; host test-unit-$@ ;; \
	  bank) host test-unit-bank; host test-unit-bank-offline; host test-phone-decision; \
	    build_ui demo/mock-apps/dotnet/bank/ui; host test-unit-bank-ui ;; \
	  insurance) dotnet test "$$w/demo/mock-apps/dotnet/insurance-claims/tests/InsuranceClaims.Tests.Unit" -c Release --filter 'FullyQualifiedName!~InsuranceRepositoryTests' -- RunConfiguration.TreatNoTestsAsError=true; build_ui demo/mock-apps/dotnet/insurance-claims/ui ;; \
	  cli) host test-unit-cli ;; \
	  e2e) install_deps tests/e2e; npm --prefix "$$w/tests/e2e" test -- --list ;; \
	esac

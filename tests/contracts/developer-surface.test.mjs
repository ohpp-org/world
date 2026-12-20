import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const root = new URL('../../', import.meta.url)

async function read(relativePath) {
  return readFile(new URL(relativePath, root), 'utf8')
}

test('MakefileContract_DevOutput_ListsInsuranceClaimsAndCliUsage', async () => {
  const makefile = await read('Makefile')

  // U9: the urls/banner print the active tenant's derived port, not a literal.
  assert.match(makefile, /Insurance Claims: http:\/\/localhost:\$\(OHPP_PORT_INSURANCE\)/)
  assert.match(makefile, /CLI attester:/)
  assert.match(makefile, /make cli/)
})

// U9: postgres lives in the shared backing file; the single docker-compose.yml
// and docker-compose.test.yml are retired in favour of the backing/apps split.
test('ComposeContract_backing_HasOneDatabaseContainerAndNoWorldInitService', async () => {
  const compose = await read('docker-compose.backing.yml')

  assert.doesNotMatch(compose, /^\s{2}world-database-init:/m)
  assert.equal((compose.match(/^\s{2}postgres:/gm) ?? []).length, 1)
  assert.doesNotMatch(compose, /world-database-init:\s*\n\s*condition:\s*service_completed_successfully/)
})

test('ComposeContract_DevelopmentEnablesProtocolLab', async () => {
  const compose = await read('docker-compose.apps.yml')

  assert.match(compose, /Features__ProtocolLab:\s*"true"/)
  assert.match(compose, /VITE_ENABLE_PROTOCOL_LAB:\s*"true"/)
})

test('PortalContract_ProtocolLabRouteAndNavigationAreFlagGated', async () => {
  const router = await read('platform/portal/src/router.tsx')
  const dockerfile = await read('platform/portal/Dockerfile')

  assert.match(router, /import\.meta\.env\.VITE_ENABLE_PROTOCOL_LAB\s*===\s*'true'/)
  assert.match(router, /protocolLabEnabled\s*\?\s*\[/)
  assert.match(dockerfile, /ARG VITE_ENABLE_PROTOCOL_LAB=false/)
})

test('dev-apps-down stops only the selected tenant apps and leaves shared backing running', async () => {
  const makefile = await read('Makefile')
  assert.match(makefile.replaceAll('\\\n', ' '), /^stack_goals := .*\bdev-apps-down\b/m)
  assert.match(makefile, /^COMPOSE = .* -p \$\(OHPP_PROJECT\) -f docker-compose\.apps\.yml --profile apps$/m)
  assert.equal(makefile.match(/^dev-apps-down:.*(?:\n\t.*)*/m)?.[0].replace(/ ##.*/, ''),
    'dev-apps-down:\n\t$(COMPOSE) stop $(APP_SERVICES)')
  assert.match(makefile, /Shared development: .*\bdev-apps-down\b/)
})

test('dev-analytics starts the opt-in backing profile and tenant apps before seeding Umami', async () => {
  const makefile = await read('Makefile')
  assert.match(makefile, /^stack_goals := .*\bdev-analytics\b/m)
  assert.ok(makefile.includes('ANALYTICS_COMPOSE = $(COMPOSE_BACKING) --profile analytics'))
  assert.ok(makefile.includes([
    'dev-analytics: tenant-db-init',
    '\t$(ANALYTICS_COMPOSE) up --build -d --wait umami minio mailpit openbao',
    '\t$(COMPOSE) up --build -d --wait $(APP_SERVICES)',
    '\t$(ANALYTICS_COMPOSE) up umami-init',
  ].join('\n')))
})

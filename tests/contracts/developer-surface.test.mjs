import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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

// Exercise the assembled recipe without allocating a stack or contacting a device.
test('MakefileContract_FlutterPlayDevice_ResolverUrlBehaviour', async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'ohpp-play-device-'))
  try {
    await mkdir(join(tmp, 'bin'), { recursive: true })
    await mkdir(join(tmp, 'scripts'), { recursive: true })
    await mkdir(join(tmp, 'platform/client-app'), { recursive: true })
    await writeFile(join(tmp, 'Makefile'), await read('Makefile'))
    await writeFile(join(tmp, 'scripts/world.mk'), '')
    await writeFile(join(tmp, 'scripts/stack-alloc.sh'), '#!/bin/sh\necho 0\n', { mode: 0o755 })
    await writeFile(join(tmp, 'scripts/stack-derive.sh'), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
    await writeFile(join(tmp, 'bin/flutter'), '#!/bin/sh\nprintf "%s\\n" "$@" > "$FLUTTER_STUB_LOG"\n', { mode: 0o755 })
    await writeFile(join(tmp, 'scripts/check-ios-device-unlocked.sh'), '#!/bin/sh\n[ "$1" = test-device ] && [ -z "$LOCKED" ]\n', { mode: 0o755 })

    const run = async (label, vars) => {
      const log = join(tmp, `${label}.argv`)
      const env = { PATH: `${join(tmp, 'bin')}:${process.env.PATH}`, FLUTTER_STUB_LOG: log }
      const res = spawnSync('make', ['-C', tmp, 'flutter-play-device', 'FLUTTER_DEVICE_ID=test-device', ...vars], { encoding: 'utf8', env })
      const argv = existsSync(log) ? await readFile(log, 'utf8') : ''
      return { res, argv }
    }

    for (const [label, url] of [['url-port', 'https://resolver.example.com:8443'], ['url-plain', 'https://resolver.example.com']]) {
      const vars = [`FLUTTER_RESOLVER_URL=${url}`]
      if (label === 'url-port') vars.push('FLUTTER_DEVICE_HOST=old.example.org')
      const { res, argv } = await run(label, vars)
      assert.equal(res.status, 0, res.stdout + res.stderr)
      assert.ok(argv.split('\n').includes(`--dart-define=RESOLVER_URL=${url}`), argv)
      assert.ok(!argv.includes('KEYCLOAK_TOKEN_URL'), argv)
      assert.ok(!argv.includes(':5050'), argv)
      assert.ok(argv.split('\n').includes('--release'), argv)
      assert.ok(!argv.includes('OHPP_ANTI_AGENT_MODE=test'), argv)
    }

    const host = await run('host-fallback', ['FLUTTER_DEVICE_HOST=mac.example.ts.net'])
    assert.equal(host.res.status, 0, host.res.stdout + host.res.stderr)
    assert.ok(host.argv.split('\n').includes('--dart-define=RESOLVER_URL=http://mac.example.ts.net:5050'), host.argv)
    assert.ok(host.argv.split('\n').includes('--dart-define=KEYCLOAK_TOKEN_URL=http://mac.example.ts.net:8080/realms/ohpp/protocol/openid-connect/token'), host.argv)

    const locked = await run('locked', ['FLUTTER_DEVICE_HOST=mac.example.ts.net', 'LOCKED=1'])
    assert.notEqual(locked.res.status, 0)
    assert.equal(locked.argv, '')

    const invalid = [
      'http://resolver.example.com:8443',
      'https://resolver.example.com:8443/path',
      'https://resolver.example.com/?q=1',
      'https://resolver.example.com#frag',
      'https://user:secret@resolver.example.com',
      'https://resolver.example.com:99999',
      'https://resolver.example.com:0',
      'https://resolver.example.com:8443:8443',
    ]
    for (const [i, url] of invalid.entries()) {
      const { res, argv } = await run(`invalid-${i}`, [`FLUTTER_RESOLVER_URL=${url}`])
      assert.notEqual(res.status, 0, `accepted invalid URL: ${url}`)
      assert.equal(argv, '', `flutter ran for invalid URL: ${url}`)
    }
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }
})

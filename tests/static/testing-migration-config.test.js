import test from 'node:test'
import assert from 'node:assert/strict'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  loadTestingDatabaseUrl,
  validateTestingDatabaseUrl,
} from '../../drizzle.testing-env.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))

function withTempDir(callback) {
  const directory = mkdtempSync(path.join(tmpdir(), 'laundryhub-drizzle-config-'))
  try {
    callback(directory)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

test('testing config loads only .env.testing and normalizes reserved URL characters', () => {
  withTempDir((directory) => {
    writeFileSync(
      path.join(directory, '.env.testing'),
      'MIGRATION_DATABASE_URL=postgresql://tester:p@ss@db.example.test:5432/laundryhub_test\n',
    )

    const url = loadTestingDatabaseUrl(path.join(directory, '.env.testing'))
    const parsed = new URL(url)

    assert.equal(parsed.protocol, 'postgresql:')
    assert.equal(parsed.hostname, 'db.example.test')
    assert.equal(parsed.password, 'p%40ss')
    assert.equal(parsed.pathname, '/laundryhub_test')
  })
})

test('missing .env.testing fails even if process environment has a database URL', () => {
  const previous = process.env.MIGRATION_DATABASE_URL
  process.env.MIGRATION_DATABASE_URL = 'postgresql://not-used:secret@localhost/test'

  try {
    assert.throws(
      () => loadTestingDatabaseUrl(path.join(tmpdir(), 'missing-laundryhub-env', '.env.testing')),
      /\.env\.testing is required/,
    )
  } finally {
    if (previous === undefined) delete process.env.MIGRATION_DATABASE_URL
    else process.env.MIGRATION_DATABASE_URL = previous
  }
})

test('missing MIGRATION_DATABASE_URL in .env.testing fails without fallback', () => {
  withTempDir((directory) => {
    const envFile = path.join(directory, '.env.testing')
    writeFileSync(envFile, 'DATABASE_URL=postgresql://prod:secret@localhost/production\n')

    assert.throws(() => loadTestingDatabaseUrl(envFile), /must define MIGRATION_DATABASE_URL/)
  })
})

test('invalid or non-PostgreSQL URLs are rejected', () => {
  assert.throws(() => validateTestingDatabaseUrl('not a URL'), /not a valid URL/)
  assert.throws(
    () => validateTestingDatabaseUrl('mysql://user:pass@localhost/test'),
    /must use postgres:\/\/ or postgresql:\/\//,
  )
  assert.throws(
    () => validateTestingDatabaseUrl('postgresql://localhost/test'),
    /must include a PostgreSQL host, credentials, and database name/,
  )
})

test('config imports safely and contains the expected testing-only configuration', async () => {
  const envFile = path.join(root, '.env.testing')
  const previous = existsSync(envFile) ? readFileSync(envFile, 'utf8') : null
  if (previous === null) {
    writeFileSync(
      envFile,
      'MIGRATION_DATABASE_URL=postgresql://tester:pass@db.example.test:5432/laundryhub_test\n',
    )
  }

  try {
    const config = (await import('../../drizzle.testing.config.mjs')).default

    assert.equal(config.dialect, 'postgresql')
    assert.equal(config.schema, './db/schema/*.js')
    assert.equal(config.out, './drizzle')
    assert.equal(new URL(config.dbCredentials.url).protocol, 'postgresql:')
  } finally {
    if (previous === null) rmSync(envFile, { force: true })
    else writeFileSync(envFile, previous)
  }
})

test('package script explicitly selects the testing config', async () => {
  const packageJson = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))

  assert.equal(
    packageJson.scripts['db:migrate:testing'],
    'drizzle-kit migrate --config=drizzle.testing.config.mjs',
  )
})

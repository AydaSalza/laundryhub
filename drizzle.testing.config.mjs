import dotenv from 'dotenv'
import { defineConfig } from 'drizzle-kit'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = dirname(fileURLToPath(import.meta.url))
const defaultTestingEnvFile = resolve(projectRoot, '.env.testing')

/** Validate a PostgreSQL connection URL without including it in errors. */
export function validateTestingDatabaseUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('.env.testing must define MIGRATION_DATABASE_URL')
  }

  let parsed
  try {
    parsed = new URL(value.trim())
  } catch {
    throw new Error('MIGRATION_DATABASE_URL in .env.testing is not a valid URL')
  }

  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('MIGRATION_DATABASE_URL must use postgres:// or postgresql://')
  }

  if (!parsed.hostname || !parsed.username || !parsed.password || parsed.pathname.length < 2) {
    throw new Error(
      'MIGRATION_DATABASE_URL must include a PostgreSQL host, credentials, and database name',
    )
  }

  // URL serializes reserved characters in credentials (such as @) correctly
  // for drivers that parse standard PostgreSQL connection URLs.
  return parsed.toString()
}

/** Load only .env.testing into an isolated object; never inherit process env. */
export function loadTestingDatabaseUrl(envFile = defaultTestingEnvFile) {
  const isolatedEnv = Object.create(null)
  const result = dotenv.config({
    path: envFile,
    processEnv: isolatedEnv,
    override: true,
    quiet: true,
  })

  if (result.error) {
    if (result.error.code === 'ENOENT') {
      throw new Error('.env.testing is required for testing migrations')
    }
    throw new Error('Unable to read .env.testing for testing migrations')
  }

  return validateTestingDatabaseUrl(isolatedEnv.MIGRATION_DATABASE_URL)
}

const testingDatabaseUrl = loadTestingDatabaseUrl()

export default defineConfig({
  dialect: 'postgresql',
  schema: './db/schema/*.js',
  out: './drizzle',
  dbCredentials: {
    url: testingDatabaseUrl,
  },
})

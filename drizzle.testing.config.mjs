import { defineConfig } from 'drizzle-kit'

import { loadTestingDatabaseUrl } from './drizzle.testing-env.mjs'

export {
  loadTestingDatabaseUrl,
  validateTestingDatabaseUrl,
} from './drizzle.testing-env.mjs'

const testingDatabaseUrl = loadTestingDatabaseUrl()

export default defineConfig({
  dialect: 'postgresql',
  schema: './db/schema/*.js',
  out: './drizzle',
  dbCredentials: {
    url: testingDatabaseUrl,
  },
})

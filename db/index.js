import 'dotenv/config'

import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'

let cachedDb = null

/**
 * Koneksi DB dibuat saat benar-benar dipakai, bukan saat module di-import.
 * Jadi env yang belum diisi tidak membuat seluruh server gagal start —
 * route /api/health tetap bisa mengembalikan 503 dengan pesan generik.
 */
export function getDb() {
  if (cachedDb) return cachedDb

  const connectionString = process.env.DATABASE_URL

  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured!')
  }

  const client = postgres(connectionString, {
    prepare: false,
    max: 1,
    connect_timeout: 20,
    ssl: 'require',
  })

  cachedDb = drizzle(client)
  return cachedDb
}

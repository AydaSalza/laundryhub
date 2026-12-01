import 'dotenv/config'

import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'

import { services } from '../db/schema/services.js'

const connectionString =
  process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL

if (!connectionString) {
  console.error('DATABASE_URL / MIGRATION_DATABASE_URL tidak ditemukan!')
  process.exit(1)
}

const client = postgres(connectionString, {
  prepare: false,
  max: 1,
  connect_timeout: 20,
  ssl: 'require',
})

const db = drizzle(client)

const initialServices = [
  {
    name: 'Laundry Reguler',
    description: 'Cuci dan keringkan standar',
    unit: 'kg',
    price: '7000.00',
    isActive: true,
  },
  {
    name: 'Laundry Express',
    description: 'Proses lebih cepat',
    unit: 'kg',
    price: '12000.00',
    isActive: true,
  },
  {
    name: 'Cuci Sepatu',
    description: 'Pembersihan sepasang sepatu',
    unit: 'pcs',
    price: '25000.00',
    isActive: true,
  },
]

async function seed() {
  try {
    const existing = await db.select({ id: services.id }).from(services).limit(1)

    if (existing.length > 0) {
      console.log('Seed dilewati: tabel services sudah berisi data.')
      return
    }

    await db.insert(services).values(initialServices)
    console.log(`Seed selesai: ${initialServices.length} layanan ditambahkan.`)
  } finally {
    await client.end()
  }
}

seed().catch((error) => {
  console.error('Seed gagal:', error)
  process.exitCode = 1
})

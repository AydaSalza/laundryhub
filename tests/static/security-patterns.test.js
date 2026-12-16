import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))

function read(relativePath) {
  return readFileSync(path.join(root, relativePath), 'utf8')
}

function listSourceFiles(relativeDir) {
  return readdirSync(path.join(root, relativeDir), { recursive: true })
    .filter((entry) => /\.(js|jsx|mjs|ts|tsx)$/.test(entry))
    .map((entry) => path.join(relativeDir, entry).replaceAll('\\', '/'))
}

const migration0010 = 'drizzle/0010_harden_transaction_write_access.sql'
const migration0011 = 'drizzle/0011_harden_owner_dashboard_authorization.sql'
const migration0012 = 'drizzle/0012_harden_profile_role_assignment.sql'
const migration0013 = 'drizzle/0013_scope_profile_reads_by_role.sql'

test('migration hardening baru tersedia', () => {
  for (const file of [migration0010, migration0011, migration0012, migration0013]) {
    assert.equal(existsSync(path.join(root, file)), true, `${file} tidak ditemukan`)
  }
})

test('RPC bisnis dibuat SECURITY DEFINER dengan search_path tetap', () => {
  const sql = read(migration0010)
  const definerCount = (sql.match(/SECURITY DEFINER/g) ?? []).length

  assert.ok(definerCount >= 4, 'minimal empat RPC bisnis harus SECURITY DEFINER')
  assert.match(sql, /SET search_path = public, pg_temp/)
})

test('pemeriksaan role menolak NULL dan bukan pemilik', () => {
  assert.match(read(migration0010), /IS DISTINCT FROM 'employee'/)
  assert.match(read(migration0011), /IS DISTINCT FROM 'owner'/)
})

test('helper internal tidak lagi diekspos ke authenticated', () => {
  const sql = read(migration0010)

  for (const signature of [
    'public.lh_assert_employee\\(\\)',
    'public.lh_order_total\\(jsonb\\)',
    'public.lh_insert_order_items\\(uuid, jsonb\\)',
  ]) {
    const pattern = new RegExp(
      `REVOKE ALL ON FUNCTION ${signature}\\s+FROM PUBLIC, anon, authenticated`,
    )
    assert.match(sql, pattern)
  }
})

test('tulis langsung ke tabel transaksi dicabut', () => {
  const sql = read(migration0010)

  assert.match(
    sql,
    /REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE/,
  )
  for (const table of ['public.orders', 'public.order_items', 'public.payments', 'public.order_status_history']) {
    assert.ok(sql.includes(table), `${table} harus ikut dicabut`)
  }
  for (const policy of [
    'orders_insert_employee',
    'orders_update_employee',
    'orders_delete_employee',
    'order_items_insert_employee',
    'order_items_update_employee',
    'order_items_delete_employee',
    'order_status_history_insert_employee',
    'payments_insert_employee',
  ]) {
    assert.ok(sql.includes(`"${policy}"`), `policy ${policy} harus dihapus`)
  }
})

test('pagination RPC memiliki batas keras', () => {
  assert.match(
    read(migration0011),
    /LIMIT LEAST\(GREATEST\(COALESCE\(p_limit, 200\), 1\), 200\)/,
  )
})

test('policy insert profil membatasi role customer', () => {
  const sql = read(migration0012)
  assert.match(sql, /WITH CHECK \(id = auth\.uid\(\) AND role = 'customer'\)/)
})

test('policy select profil membatasi hasil sesuai role', () => {
  const sql = read(migration0013)
  assert.match(sql, /id = \(SELECT auth\.uid\(\)\)/)
  assert.match(sql, /current_user_role\(\)\) = 'owner'/)
  assert.match(sql, /current_user_role\(\)\) = 'employee'[\s\S]*role IN \('customer', 'employee'\)/)
  assert.doesNotMatch(sql, /OR public\.is_staff\(\)/)
})

test('journal drizzle mencantumkan migration 0010-0013', () => {
  const journal = JSON.parse(read('drizzle/meta/_journal.json'))
  const tags = journal.entries.map((entry) => entry.tag)

  for (const tag of [
    '0010_harden_transaction_write_access',
    '0011_harden_owner_dashboard_authorization',
    '0012_harden_profile_role_assignment',
    '0013_scope_profile_reads_by_role',
  ]) {
    assert.ok(tags.includes(tag), `${tag} belum terdaftar di journal`)
  }
})

test('kegagalan query memakai status berdasarkan SQLSTATE, default internal 500', () => {
  const authz = read('src/lib/server/authz.server.js')
  assert.match(authz, /resolveErrorStatus\(error\.code\) \?\? 500/)
  assert.doesNotMatch(authz, /export function throwIfError\([^\n]*status = 400/)
})

test('tidak ada password bersama yang diketahui pada source dan script', () => {
  const files = [...listSourceFiles('src'), ...listSourceFiles('scripts')]

  for (const file of files) {
    assert.equal(
      read(file).includes('LaundryHub123!'),
      false,
      `${file} masih memakai password bersama`,
    )
  }
})

test('script import hanya apply di environment development/testing', () => {
  const script = read('scripts/import-data.mjs')

  assert.match(script, /LAUNDRYHUB_IMPORT_ENV/)
  assert.match(script, /'development', 'test'/)
})

test('client browser tidak memakai secret key server', () => {
  const client = read('src/lib/supabase.js')

  assert.equal(/SUPABASE_SECRET_KEY|SERVICE_ROLE|sb_secret/.test(client), false)
  assert.match(client, /VITE_SUPABASE_PUBLISHABLE_KEY/)
})

test('admin client ditandai server-only', () => {
  const admin = read('lib/supabase-admin.js')
  assert.match(admin, /@tanstack\/react-start\/server-only/)
  assert.match(admin, /SUPABASE_SECRET_KEY/)
})

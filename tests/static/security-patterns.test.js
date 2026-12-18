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

const migration0020 = 'drizzle/0020_single_owner_and_oauth_profile.sql'

test('migration 0020 tersedia dan terdaftar di journal', () => {
  assert.equal(existsSync(path.join(root, migration0020)), true, `${migration0020} tidak ditemukan`)

  const journal = JSON.parse(read('drizzle/meta/_journal.json'))
  const tags = journal.entries.map((entry) => entry.tag)
  assert.ok(tags.includes('0020_single_owner_and_oauth_profile'))
})

test('hanya satu owner dapat ada di database', () => {
  const sql = read(migration0020)
  assert.match(
    sql,
    /CREATE UNIQUE INDEX IF NOT EXISTS profiles_single_owner_idx\s+ON public\.profiles \(role\)\s+WHERE role = 'owner'/,
  )
})

test('trigger profil baru selalu membuat customer dan tidak memakai role metadata', () => {
  const sql = read(migration0020)
  const fnBody = sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.handle_new_user()'))

  assert.match(fnBody, /SECURITY DEFINER SET search_path = public, pg_temp/)
  assert.match(fnBody, /'customer'/)
  assert.doesNotMatch(fnBody, /raw_user_meta_data\s*->>\s*'role'/)
  assert.doesNotMatch(fnBody, /NEW\.raw_app_meta_data/)
})

test('registrasi publik tidak menerima role dari klien', () => {
  const registration = read('src/lib/api/registration.server-fns.js')
  const validation = read('src/lib/auth-validation.js')

  assert.doesNotMatch(registration, /data\.role\b/)
  assert.doesNotMatch(validation, /\brole\s*:\s*z\./)
  assert.match(registration, /update\(\{ role: 'owner' \}\)/)
  assert.doesNotMatch(registration, /data\.(is_active|role|owner)\b/)
})

test('kode setup owner dibandingkan constant-time dan tidak terekspos sebagai VITE_', () => {
  const registration = read('src/lib/api/registration.server-fns.js')
  const envExample = read('.env.example')

  assert.match(registration, /timingSafeEqual/)
  assert.match(registration, /process\.env\.OWNER_SETUP_KEY/)
  assert.match(registration, /OWNER_SETUP_KEY_MIN/)
  assert.match(envExample, /^OWNER_SETUP_KEY=/m)
  assert.match(envExample, /^APP_URL=/m)
  assert.doesNotMatch(envExample, /VITE_OWNER_SETUP_KEY/)
  assert.doesNotMatch(envExample, /VITE_APP_URL/)
  assert.doesNotMatch(registration, /VITE_OWNER_SETUP_KEY|NEXT_PUBLIC_OWNER_SETUP_KEY/)
})

test('reset password memakai respons generik dan cookie recovery httpOnly', () => {
  const registration = read('src/lib/api/registration.server-fns.js')
  const callback = read('src/routes/auth.callback.jsx')

  assert.match(registration, /resetPasswordForEmail/)
  assert.match(registration, /lh_recovery/)
  assert.match(registration, /lh_recovery_pending/)
  assert.match(callback, /httpOnly: true/)
  assert.match(callback, /sameSite: 'lax'/)
  assert.match(callback, /safeNextPath/)
  assert.doesNotMatch(callback, /console\.(log|error|warn)/)
})

test('redirectTo Supabase tanpa query string agar cocok dengan daftar Redirect URLs', () => {
  const registration = read('src/lib/api/registration.server-fns.js')

  assert.match(registration, /redirectTo: `\$\{appUrl\}\/auth\/callback`/)
  assert.match(registration, /emailRedirectTo: `\$\{appUrl\}\/auth\/callback`/)
  assert.doesNotMatch(registration, /auth\/callback\?next=/)
})

test('root meneruskan authorization code yang jatuh ke landing page ke callback', () => {
  const indexRoute = read('src/routes/index.jsx')

  assert.match(indexRoute, /beforeLoad/)
  assert.match(indexRoute, /params\.get\('code'\)/)
  assert.match(indexRoute, /to: '\/auth\/callback', search: \{ code \}/)
  assert.match(indexRoute, /params\.get\('error'\)/)
  assert.match(indexRoute, /providerCallbackError/)
})

test('callback OAuth membedakan kegagalan dan membatasi Google hanya untuk customer', () => {
  const callback = read('src/routes/auth.callback.jsx')
  const registration = read('src/lib/api/registration.server-fns.js')
  const errors = read('src/lib/auth-flow-errors.js')

  assert.match(registration, /OAUTH_PENDING_COOKIE = 'lh_oauth_pending'/)
  assert.match(registration, /OAUTH_FLOW_COOKIE = 'lh_oauth_flow'/)
  assert.match(registration, /oauth\.flowId/)
  assert.match(callback, /OAUTH_FLOW_COOKIE/)
  assert.match(callback, /validPkceFlowId/)
  assert.match(callback, /exchangeCodeForSession\(\s*code,\s*flowId \? \{ flowId \} : undefined/)
  assert.match(callback, /resolveAppUrl/)
  assert.match(callback, /NO_STORE_HEADERS/)
  assert.match(callback, /providerCallbackError/)
  assert.match(callback, /exchangeCallbackError/)
  assert.match(callback, /profileCallbackError/)
  assert.match(callback, /if \(!recoveryPending\)/)
  assert.match(callback, /from\('profiles'\)/)
  assert.match(callback, /signOut\(\{ scope: 'local' \}\)/)
  assert.match(errors, /profile\.role !== 'customer'/)
  assert.match(errors, /auth_profile_missing/)
  assert.match(errors, /auth_session/)
  assert.doesNotMatch(callback, /console\.(log|error|warn)/)
})

test('login menyediakan pesan untuk setiap kode authError callback', () => {
  const login = read('src/routes/login.jsx')
  for (const key of [
    'callback',
    'google_role',
    'auth_cancelled',
    'auth_provider',
    'auth_session',
    'auth_exchange',
    'auth_config',
    'auth_profile_missing',
    'auth_profile_error',
    'auth_role',
  ]) {
    assert.ok(login.includes(`${key}:`), `login harus memetakan ${key}`)
  }
})

test('signOut server tetap berhasil bila token sesi sudah tidak berlaku', () => {
  const authFunctions = read('src/lib/api/auth.server-fns.js')

  assert.match(authFunctions, /isRecoverableSignOutError\(error\)/)
  assert.match(authFunctions, /if \(!isRecoverableSignOutError\(error\)\)/)
})

test('client Supabase memakai cookie Secure di HTTPS dan header respons no-store', () => {
  const serverClient = read('lib/supabase-server.js')
  const browserClient = read('src/lib/supabase.js')

  assert.match(serverClient, /secure: secureCookies/)
  assert.match(serverClient, /sameSite: 'lax'/)
  assert.match(serverClient, /setResponseHeader\(name, value\)/)
  assert.match(browserClient, /window\.location\.protocol === 'https:'/)
  assert.match(browserClient, /secure: secureCookies/)
})

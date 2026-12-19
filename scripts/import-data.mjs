import 'dotenv/config'

import fs from 'node:fs/promises'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

import { createClient } from '@supabase/supabase-js'
import postgres from 'postgres'
import XLSX from 'xlsx'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const xlsxPath = path.join(root, 'data/raw/LaundryHub_dataset.xlsx')
const mapPath = path.join(root, 'data/processed/import-map.json')

if (process.argv.includes('--apply') && !['development', 'test'].includes(process.env.LAUNDRYHUB_IMPORT_ENV)) {
  console.error('Import apply hanya diizinkan dengan LAUNDRYHUB_IMPORT_ENV=development atau test.')
  process.exit(1)
}

const ROLE_MAP = {
  owner: 'owner',
  karyawan: 'employee',
  pelanggan: 'customer',
}

const STATUS_MAP = {
  selesai: 'completed',
  dicuci: 'washing',
  dikeringkan: 'drying',
  disetrika: 'ironing',
  diterima: 'received',
}

const METHOD_MAP = {
  tunai: 'cash',
  qris: 'qris',
  transfer: 'transfer',
}

const args = process.argv.slice(2)
const isDryRun = args.includes('--dry-run')
const isApply = args.includes('--apply')
const isFull = args.includes('--full')
const mode = isFull ? 'full' : 'sample'

if (isDryRun === isApply) {
  console.error('Pilih salah satu: --dry-run atau --apply')
  process.exit(1)
}

const dbUrl = process.env.DATABASE_URL
const supabaseUrl = process.env.VITE_SUPABASE_URL
const serviceKey =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

if (!dbUrl || !supabaseUrl || !serviceKey) {
  console.error('DATABASE_URL / VITE_SUPABASE_URL / SUPABASE_SECRET_KEY belum diisi!')
  process.exit(1)
}

function str(value) {
  return value === null || value === undefined ? null : String(value)
}

function money(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(2) : '0.00'
}

function toDate(value) {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) return value
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function loadWorkbook() {
  const workbook = XLSX.readFile(xlsxPath, { cellDates: true })
  const sheet = (name) => {
    if (!workbook.Sheets[name]) {
      throw new Error(`Sheet "${name}" tidak ditemukan di ${xlsxPath}`)
    }
    return XLSX.utils.sheet_to_json(workbook.Sheets[name], {
      defval: null,
      raw: true,
    })
  }

  return {
    users: sheet('users'),
    services: sheet('services'),
    orders: sheet('orders'),
    payments: sheet('payments'),
  }
}

function selectSample(source) {
  const owner = source.users.filter((user) => user.role === 'owner').slice(0, 1)
  const employees = source.users
    .filter((user) => user.role === 'karyawan')
    .slice(0, 3)
  const customers = source.users
    .filter((user) => user.role === 'pelanggan')
    .slice(0, 6)

  const users = [...owner, ...employees, ...customers]
  const userIds = new Set(users.map((user) => user.id))
  const eligibleOrders = source.orders.filter(
    (order) => userIds.has(order.customer_id) && userIds.has(order.employee_id),
  )
  const orders = eligibleOrders.slice(0, 100)
  const orderIds = new Set(orders.map((order) => order.id))
  const payments = source.payments.filter((payment) =>
    orderIds.has(payment.order_id),
  )

  return { users, services: source.services, orders, payments }
}

async function loadMap() {
  try {
    const raw = await fs.readFile(mapPath, 'utf8')
    const parsed = JSON.parse(raw)
    return {
      users: parsed.users ?? {},
      userEmails: parsed.userEmails ?? {},
      services: parsed.services ?? {},
      orders: parsed.orders ?? {},
      payments: parsed.payments ?? {},
    }
  } catch {
    return { users: {}, userEmails: {}, services: {}, orders: {}, payments: {} }
  }
}

async function saveMap(map) {
  await fs.mkdir(path.dirname(mapPath), { recursive: true })
  await fs.writeFile(mapPath, `${JSON.stringify(map, null, 2)}\n`, 'utf8')
}

async function findAuthUserByEmail(admin, email) {
  let page = 1
  while (page <= 20) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    })
    if (error) throw error
    const found = data.users.find(
      (user) => user.email?.toLowerCase() === email.toLowerCase(),
    )
    if (found) return found
    if (data.users.length < 200) return null
    page += 1
  }
  return null
}

async function ensureUsers(admin, db, users, map) {
  let created = 0

  for (const user of users) {
    const email = str(user.email)?.trim().toLowerCase()
    if (!email) throw new Error(`User ${user.id} tidak punya email`)

    const role = ROLE_MAP[str(user.role)] ?? 'customer'
    const fullName = str(user.name) ?? email.split('@')[0]
    const phone = str(user.phone)

    let authId = map.users[user.id]

    if (!authId && map.userEmails[email]) {
      authId = map.userEmails[email]
      map.users[user.id] = authId
    }

    if (!authId) {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password: `${randomBytes(32).toString('base64url')}Aa1!`,
        email_confirm: true,
        user_metadata: { full_name: fullName, phone },
      })

      if (error) {
        const existing = /already registered|already exists|duplicate/i.test(
          error.message,
        )
          ? await findAuthUserByEmail(admin, email)
          : null
        if (!existing) throw error
        authId = existing.id
      } else {
        authId = data.user.id
        created += 1
      }

      map.users[user.id] = authId
      map.userEmails[email] = authId
      await saveMap(map)
    }

    // Trigger handle_new_user sudah membuat profile; di sini hanya diselaraskan.
    await db`
      update public.profiles
      set role = ${role}, full_name = ${fullName}, phone = ${phone}
      where id = ${authId}
    `
  }

  return created
}

async function ensureServices(db, services, map) {
  let created = 0
  let updated = 0

  for (const service of services) {
    const name = str(service.name).trim()
    const unit = str(service.unit)
    const price = money(service.price_per_unit)
    const description = [
      str(service.code),
      str(service.category),
      `estimasi ${service.duration_hours ?? '?'} jam`,
    ]
      .filter(Boolean)
      .join(' • ')

    const existing = await db`
      select id from public.services where name = ${name} limit 1
    `

    let serviceId
    if (existing.length > 0) {
      serviceId = existing[0].id
      await db`
        update public.services
        set unit = ${unit}, price = ${price}, description = ${description},
            is_active = true
        where id = ${serviceId}
      `
      updated += 1
    } else {
      const [row] = await db`
        insert into public.services (name, description, unit, price, is_active)
        values (${name}, ${description}, ${unit}, ${price}, true)
        returning id
      `
      serviceId = row.id
      created += 1
    }

    map.services[service.id] = serviceId
  }

  await saveMap(map)
  return { created, updated }
}

async function ensureOrders(db, orders, payments, sourceServices, map) {
  const serviceById = new Map(sourceServices.map((service) => [service.id, service]))
  const paymentsByOrder = new Map()
  for (const payment of payments) {
    const list = paymentsByOrder.get(payment.order_id) ?? []
    list.push(payment)
    paymentsByOrder.set(payment.order_id, list)
  }

  let createdOrders = 0
  let createdItems = 0
  let createdHistory = 0
  let createdPayments = 0

  for (const order of orders) {
    const customerId = map.users[order.customer_id]
    const employeeId = map.users[order.employee_id]
    const serviceId = map.services[order.service_id]

    if (!customerId || !employeeId) {
      throw new Error(`User untuk order ${order.id} belum ada di peta`)
    }
    if (!serviceId) {
      throw new Error(`Layanan ${order.service_id} belum ada di peta`)
    }

    const finalStatus = STATUS_MAP[str(order.status)] ?? 'received'
    const receivedAt = toDate(order.received_at) ?? new Date()
    const completedAt = toDate(order.completed_at)

    const [inserted] = await db`
      insert into public.orders (
        order_code, customer_id, employee_id, received_at,
        estimated_completed_at, completed_at, status, total_amount, notes
      )
      values (
        ${str(order.id)}, ${customerId}, ${employeeId}, ${receivedAt},
        ${toDate(order.estimated_done_at)}, ${completedAt}, ${finalStatus},
        ${money(order.total_price)}, 'Diimpor dari LaundryHub_dataset.xlsx'
      )
      on conflict (order_code) do nothing
      returning id
    `

    let orderId = inserted?.id
    if (!orderId) {
      const rows = await db`
        select id from public.orders where order_code = ${str(order.id)} limit 1
      `
      orderId = rows[0]?.id
      if (!orderId) throw new Error(`Order ${order.id} gagal disimpan`)
    } else {
      createdOrders += 1
      map.orders[order.id] = orderId

      const sourceService = serviceById.get(order.service_id)
      await db`
        insert into public.order_items (
          order_id, service_id, service_name_snapshot, unit_snapshot,
          quantity, unit_price, line_total
        )
        values (
          ${orderId}, ${serviceId}, ${str(sourceService?.name)},
          ${str(order.unit)}, ${money(order.quantity)},
          ${money(order.unit_price)}, ${money(order.total_price)}
        )
      `
      createdItems += 1

      const history = [
        {
          order_id: orderId,
          changed_by: employeeId,
          status: 'received',
          note: 'Diimpor dari dataset',
          changed_at: receivedAt,
        },
      ]
      if (finalStatus !== 'received') {
        history.push({
          order_id: orderId,
          changed_by: employeeId,
          status: finalStatus,
          note: 'Status akhir dari dataset',
          changed_at: completedAt ?? receivedAt,
        })
      }
      await db`insert into public.order_status_history ${db(history)}`
      createdHistory += history.length
    }

    for (const payment of paymentsByOrder.get(order.id) ?? []) {
      if (map.payments[payment.id]) continue

      const [paymentRow] = await db`
        insert into public.payments (
          order_id, recorded_by, amount, payment_method,
          reference_no, payment_date, notes
        )
        values (
          ${orderId}, ${map.users[payment.recorded_by] ?? employeeId},
          ${money(payment.amount)}, ${METHOD_MAP[str(payment.method)] ?? 'cash'},
          ${str(payment.id)}, ${toDate(payment.paid_at) ?? receivedAt},
          'Diimpor dari dataset'
        )
        returning id
      `

      if (paymentRow) {
        map.payments[payment.id] = paymentRow.id
        createdPayments += 1
      }
    }
  }

  await saveMap(map)
  return { createdOrders, createdItems, createdHistory, createdPayments }
}

async function printCounts(db) {
  const [row] = await db`
    select
      (select count(*) from public.profiles)::int as profiles,
      (select count(*) from public.services)::int as services,
      (select count(*) from public.orders)::int as orders,
      (select count(*) from public.order_items)::int as items,
      (select count(*) from public.order_status_history)::int as history,
      (select count(*) from public.payments)::int as payments
  `
  console.log('DB COUNTS', JSON.stringify(row))
}

async function main() {
  console.log(`MODE: ${mode.toUpperCase()} | ${isApply ? 'APPLY' : 'DRY RUN'}`)

  const source = loadWorkbook()
  const data = mode === 'sample' ? selectSample(source) : source

  console.log('DATA Source:', {
    users: source.users.length,
    services: source.services.length,
    orders: source.orders.length,
    payments: source.payments.length,
  })
  console.log('DATA Import:', {
    users: data.users.length,
    services: data.services.length,
    orders: data.orders.length,
    payments: data.payments.length,
  })

  if (isDryRun) {
    console.log('CONTOH USER', data.users.slice(0, 3).map((u) => ({
      id: u.id, name: u.name, email: u.email, role: u.role,
    })))
    console.log('CONTOH ORDER', data.orders.slice(0, 2).map((o) => ({
      id: o.id, customer: o.customer_id, employee: o.employee_id,
      service: o.service_id, total: o.total_price, status: o.status,
    })))
    console.log('Dry run selesai — tidak ada data yang ditulis.')
    return
  }

  const map = await loadMap()
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const db = postgres(dbUrl, {
    prepare: false,
    max: 1,
    connect_timeout: 20,
    ssl: 'require',
  })

  try {
    const usersCreated = await ensureUsers(admin, db, data.users, map)
    console.log('USERS created:', usersCreated)

    const servicesResult = await ensureServices(db, data.services, map)
    console.log('SERVICES:', servicesResult)

    const ordersResult = await ensureOrders(db, data.orders, data.payments, data.services, map)
    console.log('ORDERS:', ordersResult)

    await printCounts(db)
    console.log('Import selesai. Peta tersimpan di', mapPath)
  } finally {
    await db.end()
  }
}

main().catch((error) => {
  console.error('Import gagal:', error)
  process.exitCode = 1
})

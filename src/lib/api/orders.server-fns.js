import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import {
  ApiError,
  requireRole,
  requireUser,
  throwIfError,
} from '@/lib/server/authz.server'
import { throwRpcError } from '@/lib/server/rpc.server'
import { fetchAllRows } from '@/lib/server/query-pagination.server'
import { ORDER_STATUSES } from '@/lib/constants'
import { roundMoney, toNumber } from '@/lib/money'

const orderColumns =
  'id, order_code, customer_id, employee_id, received_at, estimated_completed_at, completed_at, status, total_amount, notes, created_at, updated_at'

function normalizeOrder(order, profilesById = new Map()) {
  if (!order) return null
  return {
    id: order.id,
    orderCode: order.order_code,
    customerId: order.customer_id,
    customerName: profilesById.get(order.customer_id)?.full_name ?? null,
    employeeId: order.employee_id,
    employeeName: profilesById.get(order.employee_id)?.full_name ?? null,
    receivedAt: order.received_at,
    estimatedCompletedAt: order.estimated_completed_at,
    completedAt: order.completed_at,
    status: order.status,
    totalAmount: toNumber(order.total_amount),
    notes: order.notes,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
  }
}

async function loadProfiles(supabase, orders) {
  const ids = [
    ...new Set(orders.flatMap((order) => [order.customer_id, order.employee_id])),
  ]

  if (ids.length === 0) return new Map()

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role')
    .in('id', ids)

  if (error) return new Map()

  return new Map(data.map((profile) => [profile.id, profile]))
}

/** Terima ISO datetime atau tanggal YYYY-MM-DD (dari input date di browser). */
const dateInput = z.string().refine(
  (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isNaN(Date.parse(value)),
  'Format tanggal tidak valid',
)

function normalizeDate(value, endOfDay = false) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    // Date picker mengirim tanggal kalender lokal LaundryHub (WIB), bukan UTC.
    // Offset eksplisit mencegah order di sekitar tengah malam berpindah tanggal.
    return `${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}+07:00`
  }
  return value
}

const orderFilters = z
  .object({
    status: z.enum(ORDER_STATUSES).optional(),
    customerId: z.uuid().optional(),
    fromDate: dateInput.optional(),
    toDate: dateInput.optional(),
    search: z.string().max(100).optional(),
    page: z.number().int().min(1).optional(),
    pageSize: z.number().int().min(1).max(50).optional(),
  })
  .optional()

/**
 * Daftar pesanan sesuai hak akses (staff: semua; customer: punya sendiri).
 * Filter diterapkan di server dan tetap tunduk pada RLS.
 */
export const listOrders = createServerFn({ method: 'GET' })
  .validator(orderFilters)
  .handler(async ({ data }) => {
    const filters = data ?? {}
    const { supabase } = await requireUser()

    let searchCondition = ''
    const term = filters.search?.trim()
    if (term) {
      // Karakter khusus PostgREST dibuang agar pola ilike tetap aman.
      const safeTerm = term.replace(/[%,()\\]/g, ' ').trim()
      if (safeTerm) {
        const pattern = `%${safeTerm}%`
        const [codeRows, nameRows, phoneRows] = await Promise.all([
          fetchAllRows(
            () => supabase.from('orders').select('id').ilike('order_code', pattern),
            'Gagal mencari pesanan',
          ),
          fetchAllRows(
            () => supabase.from('profiles').select('id').ilike('full_name', pattern),
            'Gagal mencari pelanggan',
          ),
          fetchAllRows(
            () => supabase.from('profiles').select('id').ilike('phone', pattern),
            'Gagal mencari pelanggan',
          ),
        ])

        const codeIds = [...new Set(codeRows.map((row) => row.id))]
        const customerIds = [
          ...new Set([
            ...nameRows.map((row) => row.id),
            ...phoneRows.map((row) => row.id),
          ]),
        ]

        const conditions = []
        if (codeIds.length) conditions.push(`id.in.(${codeIds.join(',')})`)
        if (customerIds.length) {
          conditions.push(`customer_id.in.(${customerIds.join(',')})`)
        }
        if (conditions.length === 0) return []

        searchCondition = conditions.join(',')
      }
    }

    const isPaginated = filters.page !== undefined
    const page = filters.page ?? 1
    const pageSize = filters.pageSize ?? 8

    const createOrdersQuery = () => {
      let query = supabase
        .from('orders')
        .select(orderColumns, isPaginated ? { count: 'exact' } : undefined)
        .order('received_at', { ascending: false })
        .order('id', { ascending: true })

      if (filters.status) query = query.eq('status', filters.status)
      if (filters.customerId) query = query.eq('customer_id', filters.customerId)
      if (filters.fromDate) {
        query = query.gte('received_at', normalizeDate(filters.fromDate))
      }
      if (filters.toDate) {
        query = query.lte('received_at', normalizeDate(filters.toDate, true))
      }
      if (searchCondition) query = query.or(searchCondition)

      return query
    }

    let orders
    let total = null
    if (isPaginated) {
      const result = await createOrdersQuery().range(
        (page - 1) * pageSize,
        page * pageSize - 1,
      )
      throwIfError(result.error, 'Gagal memuat pesanan')
      orders = result.data ?? []
      total = result.count ?? orders.length
    } else {
      orders = await fetchAllRows(createOrdersQuery, 'Gagal memuat pesanan')
    }

    const payments = isPaginated
      ? orders.length === 0
        ? []
        : await fetchAllRows(
            () =>
              supabase
                .from('payments')
                .select('order_id, amount')
                .in('order_id', orders.map((order) => order.id)),
            'Gagal memuat pembayaran',
          )
      : await fetchAllRows(
          () => supabase.from('payments').select('order_id, amount'),
          'Gagal memuat pembayaran',
        )

    const paidByOrder = new Map()
    for (const payment of payments) {
      paidByOrder.set(
        payment.order_id,
        roundMoney((paidByOrder.get(payment.order_id) ?? 0) + toNumber(payment.amount)),
      )
    }

    const profilesById = await loadProfiles(supabase, orders)
    const result = orders.map((order) => {
      const paidAmount = roundMoney(paidByOrder.get(order.id) ?? 0)
      const totalAmount = toNumber(order.total_amount)
      return {
        ...normalizeOrder(order, profilesById),
        paidAmount,
        paymentStatus:
          paidAmount <= 0 ? 'unpaid' : paidAmount >= totalAmount ? 'paid' : 'partial',
      }
    })

    return isPaginated ? { items: result, total, page, pageSize } : result
  },
)

/** Ringkasan beranda karyawan tanpa mengirim seluruh daftar pesanan ke browser. */
export const getStaffHomeSummary = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { supabase } = await requireRole('employee')

    const [totalResult, inProgressResult, completedResult, recentResult] =
      await Promise.all([
        supabase.from('orders').select('id', { count: 'exact', head: true }),
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .neq('status', 'completed'),
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'completed'),
        supabase
          .from('orders')
          .select(orderColumns)
          .order('received_at', { ascending: false })
          .order('id', { ascending: true })
          .range(0, 4),
      ])

    throwIfError(totalResult.error, 'Gagal memuat ringkasan pesanan')
    throwIfError(inProgressResult.error, 'Gagal memuat ringkasan pesanan')
    throwIfError(completedResult.error, 'Gagal memuat ringkasan pesanan')
    throwIfError(recentResult.error, 'Gagal memuat pesanan terbaru')

    const recentOrders = recentResult.data ?? []
    const payments = recentOrders.length
      ? await fetchAllRows(
          () =>
            supabase
              .from('payments')
              .select('order_id, amount')
              .in('order_id', recentOrders.map((order) => order.id)),
          'Gagal memuat pembayaran',
        )
      : []
    const profilesById = await loadProfiles(supabase, recentOrders)
    const paidByOrder = new Map()

    for (const payment of payments) {
      paidByOrder.set(
        payment.order_id,
        roundMoney((paidByOrder.get(payment.order_id) ?? 0) + toNumber(payment.amount)),
      )
    }

    return {
      counts: {
        total: totalResult.count ?? 0,
        inProgress: inProgressResult.count ?? 0,
        completed: completedResult.count ?? 0,
      },
      recent: recentOrders.map((order) => {
        const normalized = normalizeOrder(order, profilesById)
        const paidAmount = roundMoney(paidByOrder.get(order.id) ?? 0)
        const totalAmount = toNumber(order.total_amount)
        return {
          ...normalized,
          paidAmount,
          paymentStatus:
            paidAmount <= 0 ? 'unpaid' : paidAmount >= totalAmount ? 'paid' : 'partial',
        }
      }),
    }
  },
)

/** Order aktif atau terakhir milik pelanggan untuk beranda. */
export const getCustomerHomeSummary = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { supabase } = await requireRole('customer')
    const orderQuery = () =>
      supabase
        .from('orders')
        .select(orderColumns)
        .order('received_at', { ascending: false })
        .order('id', { ascending: true })

    const [activeResult, recentResult] = await Promise.all([
      orderQuery().neq('status', 'completed').range(0, 0),
      orderQuery().range(0, 0),
    ])

    throwIfError(activeResult.error, 'Gagal memuat pesanan aktif')
    throwIfError(recentResult.error, 'Gagal memuat pesanan terakhir')

    const order = activeResult.data?.[0] ?? recentResult.data?.[0] ?? null
    if (!order) return { order: null }

    const { data: payments, error: paymentsError } = await supabase
      .from('payments')
      .select('order_id, amount')
      .eq('order_id', order.id)
    throwIfError(paymentsError, 'Gagal memuat pembayaran')

    const paidAmount = roundMoney(
      (payments ?? []).reduce((total, payment) => total + toNumber(payment.amount), 0),
    )
    const totalAmount = toNumber(order.total_amount)

    return {
      order: {
        ...normalizeOrder(order),
        paidAmount,
        paymentStatus:
          paidAmount <= 0 ? 'unpaid' : paidAmount >= totalAmount ? 'paid' : 'partial',
      },
    }
  },
)

/** Dipakai bersama getOrder dan updateOrderStatus. */
async function loadOrderDetail(supabase, orderId) {
  const { data: order, error } = await supabase
    .from('orders')
    .select(orderColumns)
    .eq('id', orderId)
    .maybeSingle()

  throwIfError(error, 'Gagal memuat pesanan')
  if (!order) throw new ApiError('Pesanan tidak ditemukan', 404)

  const profilesById = await loadProfiles(supabase, [order])

  const [itemsResult, historyResult, paymentsResult] = await Promise.all([
    supabase
      .from('order_items')
      .select(
        'id, service_id, service_name_snapshot, unit_snapshot, quantity, unit_price, line_total',
      )
      .eq('order_id', orderId)
      .order('id', { ascending: true }),
    supabase
      .from('order_status_history')
      .select('id, status, note, changed_at, changed_by')
      .eq('order_id', orderId)
      .order('changed_at', { ascending: true }),
    supabase
      .from('payments')
      .select(
        'id, amount, payment_method, reference_no, payment_date, notes, recorded_by',
      )
      .eq('order_id', orderId)
      .order('payment_date', { ascending: true }),
  ])

  throwIfError(itemsResult.error, 'Gagal memuat detail pesanan')
  throwIfError(historyResult.error, 'Gagal memuat riwayat status')
  throwIfError(paymentsResult.error, 'Gagal memuat pembayaran')

  const items = (itemsResult.data ?? []).map((item) => ({
    id: item.id,
    serviceId: item.service_id,
    serviceName: item.service_name_snapshot,
    unit: item.unit_snapshot,
    quantity: toNumber(item.quantity),
    unitPrice: toNumber(item.unit_price),
    lineTotal: toNumber(item.line_total),
  }))

  const payments = (paymentsResult.data ?? []).map((payment) => ({
    id: payment.id,
    amount: toNumber(payment.amount),
    paymentMethod: payment.payment_method,
    referenceNo: payment.reference_no,
    paymentDate: payment.payment_date,
    notes: payment.notes,
    recordedBy: payment.recorded_by,
  }))

  const paidAmount = roundMoney(
    payments.reduce((total, payment) => total + payment.amount, 0),
  )
  const totalAmount = toNumber(order.total_amount)

  return {
    ...normalizeOrder(order, profilesById),
    items,
    statusHistory: historyResult.data ?? [],
    payments,
    paymentSummary: {
      totalAmount,
      paidAmount,
      remaining: roundMoney(totalAmount - paidAmount),
      status:
        paidAmount <= 0
          ? 'unpaid'
          : paidAmount >= totalAmount
            ? 'paid'
            : 'partial',
    },
  }
}

/** Satu pesanan lengkap: item, riwayat status, pembayaran, dan status bayar. */
export const getOrder = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => {
    const { supabase } = await requireUser()
    return loadOrderDetail(supabase, data.id)
  })

/** Daftar pelanggan untuk dipilih saat karyawan membuat pesanan. */
export const listCustomers = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { supabase } = await requireRole('employee')

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, phone, created_at')
      .eq('role', 'customer')
      .order('full_name', { ascending: true })

    throwIfError(error, 'Gagal memuat pelanggan')
    return data ?? []
  },
)

/** Buat pesanan walk-in dalam satu transaksi database. */
export const createOrder = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      customerId: z.uuid(),
      items: z
        .array(
          z.object({
            serviceId: z.uuid(),
            quantity: z.number().positive().max(100000),
          }),
        )
        .min(1),
      estimatedCompletedAt: z.string().datetime().nullable().optional(),
      notes: z.string().max(1000).nullable().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { supabase } = await requireRole('employee')

    const { data: orderId, error } = await supabase.rpc('create_order', {
      p_customer_id: data.customerId,
      p_items: data.items,
      p_estimated_completed_at: data.estimatedCompletedAt ?? null,
      p_notes: data.notes ?? null,
    })

    throwRpcError(error, 'Gagal membuat pesanan')
    return loadOrderDetail(supabase, orderId)
  })

/** Update status dan riwayat dalam satu transaksi database. */
export const updateOrderStatus = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      orderId: z.uuid(),
      status: z.enum(ORDER_STATUSES),
      note: z.string().max(1000).nullable().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { supabase } = await requireRole('employee')

    const { error } = await supabase.rpc('update_order_status', {
      p_order_id: data.orderId,
      p_status: data.status,
      p_note: data.note ?? null,
    })

    throwRpcError(error, 'Gagal memperbarui status pesanan')
    return loadOrderDetail(supabase, data.orderId)
  })

/** Ubah detail dan item pesanan dalam satu transaksi database. */
export const updateOrderDetails = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      orderId: z.uuid(),
      customerId: z.uuid().optional(),
      estimatedCompletedAt: z.string().datetime().nullable().optional(),
      notes: z.string().max(1000).nullable().optional(),
      items: z
        .array(
          z.object({
            serviceId: z.uuid(),
            quantity: z.number().positive().max(100000),
          }),
        )
        .min(1)
        .optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { supabase } = await requireRole('employee')

    const { error } = await supabase.rpc('update_order_details', {
      p_order_id: data.orderId,
      p_set_customer: data.customerId !== undefined,
      p_customer_id: data.customerId ?? null,
      p_set_estimated: data.estimatedCompletedAt !== undefined,
      p_estimated_completed_at: data.estimatedCompletedAt ?? null,
      p_set_notes: data.notes !== undefined,
      p_notes: data.notes ?? null,
      p_set_items: data.items !== undefined,
      p_items: data.items ?? null,
    })

    throwRpcError(error, 'Gagal memperbarui pesanan')
    return loadOrderDetail(supabase, data.orderId)
  })

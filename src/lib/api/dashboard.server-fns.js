import { createServerFn } from '@tanstack/react-start'

import { requireRole, throwIfError } from '@/lib/server/authz.server'
import { fetchAllRows } from '@/lib/server/query-pagination.server'
import { ORDER_STATUSES } from '@/lib/constants'
import { roundMoney, toNumber } from '@/lib/money'

const JAKARTA_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function dateKeyInJakarta(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null

  const parts = Object.fromEntries(
    JAKARTA_DATE_FORMATTER.formatToParts(date).map(({ type, value: part }) => [type, part]),
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

function lastSevenJakartaDates() {
  const todayKey = dateKeyInJakarta(new Date())
  const today = new Date(`${todayKey}T00:00:00.000Z`)

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today)
    date.setUTCDate(date.getUTCDate() + index - 6)
    return date.toISOString().slice(0, 10)
  })
}

/**
 * Data dashboard owner. Semua agregasi dihitung di server dari tabel inti —
 * tidak perlu tabel khusus untuk grafik.
 */
export const getOwnerDashboard = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { supabase } = await requireRole('owner')

    const [orders, payments, items, servicesResult] =
      await Promise.all([
        fetchAllRows(
          () => supabase
            .from('orders')
            .select(
              'id, order_code, status, total_amount, received_at, customer_id, employee_id',
            )
            .order('received_at', { ascending: false })
            .order('id', { ascending: true }),
          'Gagal memuat pesanan',
        ),
        fetchAllRows(
          () => supabase
            .from('payments')
            .select('amount, payment_date, order_id')
            .order('payment_date', { ascending: true })
            .order('id', { ascending: true }),
          'Gagal memuat pembayaran',
        ),
        fetchAllRows(
          () => supabase
            .from('order_items')
            .select('service_name_snapshot, quantity, line_total')
            .order('id', { ascending: true }),
          'Gagal memuat detail pesanan',
        ),
        supabase.from('services').select('id, name, is_active'),
      ])

    throwIfError(servicesResult.error, 'Gagal memuat layanan')

    const paidByOrder = new Map()
    for (const payment of payments) {
      paidByOrder.set(
        payment.order_id,
        roundMoney(
          (paidByOrder.get(payment.order_id) ?? 0) + toNumber(payment.amount),
        ),
      )
    }

    const revenue = roundMoney(
      payments.reduce((total, payment) => total + toNumber(payment.amount), 0),
    )

    const receivable = roundMoney(
      orders.reduce((total, order) => {
        const paid = paidByOrder.get(order.id) ?? 0
        return total + Math.max(0, toNumber(order.total_amount) - paid)
      }, 0),
    )

    const unpaidOrders = orders.filter((order) => {
      const paid = paidByOrder.get(order.id) ?? 0
      return paid < toNumber(order.total_amount)
    }).length

    const ordersByStatus = Object.fromEntries(
      ORDER_STATUSES.map((status) => [
        status,
        orders.filter((order) => order.status === status).length,
      ]),
    )

    const serviceTotals = new Map()
    for (const item of items) {
      const previous = serviceTotals.get(item.service_name_snapshot) ?? {
        serviceName: item.service_name_snapshot,
        quantity: 0,
        revenue: 0,
      }
      previous.quantity = roundMoney(previous.quantity + toNumber(item.quantity))
      previous.revenue = roundMoney(previous.revenue + toNumber(item.line_total))
      serviceTotals.set(item.service_name_snapshot, previous)
    }

    const topServices = [...serviceTotals.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)

    const toOrderSummary = (order) => ({
      id: order.id,
      orderCode: order.order_code,
      status: order.status,
      totalAmount: toNumber(order.total_amount),
      receivedAt: order.received_at,
    })

    const inProgressOrders = orders
      .filter((order) => order.status !== 'completed')
      .slice(0, 5)
      .map(toOrderSummary)
    const completedOrders = orders
      .filter((order) => order.status === 'completed')
      .slice(0, 5)
      .map(toOrderSummary)

    const periodDates = lastSevenJakartaDates()
    const dailyRevenue = new Map(periodDates.map((date) => [date, 0]))
    for (const payment of payments) {
      const day = dateKeyInJakarta(payment.payment_date)
      if (!dailyRevenue.has(day)) continue
      dailyRevenue.set(day, roundMoney(dailyRevenue.get(day) + toNumber(payment.amount)))
    }

    const dailyOrders = new Map(periodDates.map((date) => [date, 0]))
    for (const order of orders) {
      const day = dateKeyInJakarta(order.received_at)
      if (dailyOrders.has(day)) dailyOrders.set(day, dailyOrders.get(day) + 1)
    }

    return {
      summary: {
        totalOrders: orders.length,
        completedOrders: ordersByStatus.completed,
        inProgressOrders: orders.length - ordersByStatus.completed,
        revenue,
        receivable,
        unpaidOrders,
        activeServices: (servicesResult.data ?? []).filter(
          (service) => service.is_active,
        ).length,
      },
      ordersByStatus: ORDER_STATUSES.map((status) => ({
        status,
        count: ordersByStatus[status],
      })),
      topServices,
      inProgressOrders,
      completedOrders,
      dailyRevenue: [...dailyRevenue.entries()].map(([date, amount]) => ({ date, amount })),
      dailyOrders: [...dailyOrders.entries()].map(([date, count]) => ({ date, count })),
      recentOrders: orders.slice(0, 5).map((order) => ({
        id: order.id,
        orderCode: order.order_code,
        status: order.status,
        totalAmount: toNumber(order.total_amount),
        receivedAt: order.received_at,
        paymentStatus:
          (paidByOrder.get(order.id) ?? 0) <= 0
            ? 'unpaid'
            : (paidByOrder.get(order.id) ?? 0) >= toNumber(order.total_amount)
              ? 'paid'
              : 'partial',
      })),
    }
  },
)

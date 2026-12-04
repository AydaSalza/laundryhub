import { createServerFn } from '@tanstack/react-start'

import { requireRole, throwIfError } from '@/lib/server/authz.server'
import { ORDER_STATUSES } from '@/lib/constants'
import { roundMoney, toNumber } from '@/lib/money'

/**
 * Data dashboard owner. Semua agregasi dihitung di server dari tabel inti —
 * tidak perlu tabel khusus untuk grafik.
 */
export const getOwnerDashboard = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { supabase } = await requireRole('owner')

    const [ordersResult, paymentsResult, itemsResult, servicesResult] =
      await Promise.all([
        supabase
          .from('orders')
          .select(
            'id, order_code, status, total_amount, received_at, customer_id, employee_id',
          )
          .order('received_at', { ascending: false }),
        supabase.from('payments').select('amount, payment_date, order_id'),
        supabase
          .from('order_items')
          .select('service_name_snapshot, quantity, line_total'),
        supabase.from('services').select('id, name, is_active'),
      ])

    throwIfError(ordersResult.error, 'Gagal memuat pesanan')
    throwIfError(paymentsResult.error, 'Gagal memuat pembayaran')
    throwIfError(itemsResult.error, 'Gagal memuat detail pesanan')
    throwIfError(servicesResult.error, 'Gagal memuat layanan')

    const orders = ordersResult.data ?? []
    const payments = paymentsResult.data ?? []
    const items = itemsResult.data ?? []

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

    const dailyRevenue = new Map()
    for (const payment of payments) {
      const day = String(payment.payment_date).slice(0, 10)
      dailyRevenue.set(
        day,
        roundMoney(
          (dailyRevenue.get(day) ?? 0) + toNumber(payment.amount),
        ),
      )
    }

    return {
      summary: {
        totalOrders: orders.length,
        completedOrders: ordersByStatus.completed,
        inProgressOrders: orders.length - ordersByStatus.completed,
        revenue,
        receivable,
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
      dailyRevenue: [...dailyRevenue.entries()]
        .map(([date, amount]) => ({ date, amount }))
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-7),
      recentOrders: orders.slice(0, 5).map((order) => ({
        id: order.id,
        orderCode: order.order_code,
        status: order.status,
        totalAmount: toNumber(order.total_amount),
        receivedAt: order.received_at,
      })),
    }
  },
)

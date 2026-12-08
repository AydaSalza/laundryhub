import { createServerFn } from '@tanstack/react-start'

import { requireRole } from '@/lib/server/authz.server'
import { throwRpcError } from '@/lib/server/rpc.server'
import { roundMoney, toNumber } from '@/lib/money'

/**
 * Data dashboard owner. Seluruh agregasi dihitung langsung di PostgreSQL
 * lewat RPC `get_owner_dashboard_data` agar tidak menarik ribuan baris ke server.
 */
export const getOwnerDashboard = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { supabase } = await requireRole('owner')

    const { data, error } = await supabase.rpc('get_owner_dashboard_data')
    throwRpcError(error, 'Gagal memuat ringkasan dashboard')

    const summary = data?.summary ?? {}

    return {
      summary: {
        totalOrders: toNumber(summary.totalOrders),
        completedOrders: toNumber(summary.completedOrders),
        inProgressOrders: toNumber(summary.inProgressOrders),
        revenue: roundMoney(summary.revenue),
        receivable: roundMoney(summary.receivable),
        unpaidOrders: toNumber(summary.unpaidOrders),
        activeServices: toNumber(summary.activeServices),
      },
      ordersByStatus: (data?.ordersByStatus ?? []).map((entry) => ({
        status: entry.status,
        count: toNumber(entry.count),
      })),
      topServices: (data?.topServices ?? []).map((service) => ({
        serviceName: service.serviceName,
        quantity: roundMoney(service.quantity),
        revenue: roundMoney(service.revenue),
      })),
      dailyRevenue: (data?.dailyRevenue ?? []).map((entry) => ({
        date: entry.date,
        amount: roundMoney(entry.amount),
      })),
      dailyOrders: (data?.dailyOrders ?? []).map((entry) => ({
        date: entry.date,
        count: toNumber(entry.count),
      })),
      recentOrders: (data?.recentOrders ?? []).map((order) => ({
        id: order.id,
        orderCode: order.orderCode,
        status: order.status,
        totalAmount: roundMoney(order.totalAmount),
        receivedAt: order.receivedAt,
        paymentStatus: order.paymentStatus,
      })),
    }
  },
)

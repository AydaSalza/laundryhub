import { createFileRoute } from '@tanstack/react-router'

import * as authApi from '@/lib/api/auth.server-fns'
import * as dashboardApi from '@/lib/api/dashboard.server-fns'
import * as ordersApi from '@/lib/api/orders.server-fns'
import * as paymentsApi from '@/lib/api/payments.server-fns'
import * as servicesApi from '@/lib/api/services.server-fns'
import * as healthApi from '@/lib/api/server-fns'

/**
 * Katalog server function yang tersedia.
 *
 * Selain berguna untuk pengecekan manual, route ini memastikan semua modul
 * server function masuk ke build TanStack Start sehingga RPC-nya terdaftar.
 * Katalog ini sengaja tidak tersedia di production.
 */
const groups = {
  health: healthApi,
  auth: authApi,
  services: servicesApi,
  orders: ordersApi,
  payments: paymentsApi,
  dashboard: dashboardApi,
}

export const Route = createFileRoute('/api')({
  server: {
    handlers: {
      GET: () => {
        if (process.env.NODE_ENV !== 'development') {
          return Response.json({ status: 'error', message: 'Not found' }, { status: 404 })
        }

        return Response.json({
          status: 'success',
          functions: Object.fromEntries(
            Object.entries(groups).map(([group, functions]) => [
              group,
              Object.fromEntries(
                Object.entries(functions)
                  .filter(([name]) => name !== 'Route')
                  .map(([name, fn]) => [name, fn.url ?? null]),
              ),
            ]),
          ),
        })
      },
    },
  },
})

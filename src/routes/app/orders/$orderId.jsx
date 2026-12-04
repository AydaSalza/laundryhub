import { createFileRoute } from '@tanstack/react-router'

import { OrderDetailRoute } from '@/pages/order-detail'

export const Route = createFileRoute('/app/orders/$orderId')({
  component: OrderDetailRoute,
})

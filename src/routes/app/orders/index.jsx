import { createFileRoute } from '@tanstack/react-router'

import { OrdersList } from '@/pages/orders-list'

export const Route = createFileRoute('/app/orders/')({
  component: OrdersList,
})

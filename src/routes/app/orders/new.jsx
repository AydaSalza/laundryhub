import { createFileRoute } from '@tanstack/react-router'

import { requireRoles } from '@/lib/auth-route'
import { NewOrder } from '@/pages/new-order'

export const Route = createFileRoute('/app/orders/new')({
  beforeLoad: requireRoles('employee'),
  component: NewOrder,
})

import { createFileRoute } from '@tanstack/react-router'

import { requireRoles } from '@/lib/auth-route'
import { CustomersList } from '@/pages/customers-list'

export const Route = createFileRoute('/app/customers/')({
  beforeLoad: requireRoles('employee'),
  component: CustomersList,
})

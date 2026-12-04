import { createFileRoute } from '@tanstack/react-router'

import { requireRoles } from '@/lib/auth-route'
import { NewCustomer } from '@/pages/new-customer'

export const Route = createFileRoute('/app/customers/new')({
  beforeLoad: requireRoles('employee'),
  component: NewCustomer,
})

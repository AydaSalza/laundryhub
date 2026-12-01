import { createFileRoute } from '@tanstack/react-router'

import { requireRoles } from '@/lib/auth-route'
import { ServicesPage } from '@/pages/services'

export const Route = createFileRoute('/app/services')({
  beforeLoad: requireRoles('owner'),
  component: ServicesPage,
})

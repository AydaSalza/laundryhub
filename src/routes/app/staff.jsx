import { createFileRoute } from '@tanstack/react-router'

import { requireRoles } from '@/lib/auth-route'
import { StaffList } from '@/pages/staff-list'

export const Route = createFileRoute('/app/staff')({
  beforeLoad: requireRoles('owner'),
  component: StaffList,
})

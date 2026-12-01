import { createFileRoute } from '@tanstack/react-router'

import { useAuth } from '@/lib/auth-context'
import { CustomerHome } from '@/pages/customer-home'
import { OwnerDashboard } from '@/pages/owner-dashboard'
import { StaffHome } from '@/pages/staff-home'

export const Route = createFileRoute('/app/')({
  component: AppIndex,
})

function AppIndex() {
  const { profile } = useAuth()

  if (profile?.role === 'customer') return <CustomerHome />
  if (profile?.role === 'owner') return <OwnerDashboard />
  return <StaffHome />
}

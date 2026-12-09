import { Suspense, lazy } from 'react'

import { createFileRoute } from '@tanstack/react-router'

import { useAuth } from '@/lib/auth-context'
import { LoadingState } from '@/components/ui'

const CustomerHome = lazy(() =>
  import('@/pages/customer-home').then((mod) => ({ default: mod.CustomerHome })),
)
const OwnerDashboard = lazy(() =>
  import('@/pages/owner-dashboard').then((mod) => ({ default: mod.OwnerDashboard })),
)
const StaffHome = lazy(() =>
  import('@/pages/staff-home').then((mod) => ({ default: mod.StaffHome })),
)

export const Route = createFileRoute('/app/')({
  component: AppIndex,
})

function AppIndex() {
  const { profile } = useAuth()

  return (
    <Suspense fallback={<LoadingState label="Memuat halaman…" cards={3} />}>
      {profile?.role === 'customer' ? (
        <CustomerHome />
      ) : profile?.role === 'owner' ? (
        <OwnerDashboard />
      ) : (
        <StaffHome />
      )}
    </Suspense>
  )
}

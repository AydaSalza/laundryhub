import { createFileRoute, Outlet } from '@tanstack/react-router'

import { AppShell } from '@/components/app-shell'
import { requireSession } from '@/lib/auth-route'

export const Route = createFileRoute('/app')({
  beforeLoad: async ({ context }) => ({
    session: await requireSession(context.queryClient),
  }),
  component: AppLayout,
})

function AppLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}

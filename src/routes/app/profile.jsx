import { createFileRoute } from '@tanstack/react-router'

import { ProfilePage } from '@/pages/profile'

export const Route = createFileRoute('/app/profile')({
  component: ProfilePage,
})

import { createFileRoute } from '@tanstack/react-router'

import { RegisterOwnerPage } from '@/pages/register-owner'

export const Route = createFileRoute('/register-owner')({
  component: RegisterOwnerPage,
})

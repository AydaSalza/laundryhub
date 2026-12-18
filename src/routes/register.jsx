import { createFileRoute } from '@tanstack/react-router'

import { RegisterCustomerPage } from '@/pages/register-customer'

export const Route = createFileRoute('/register')({
  component: RegisterCustomerPage,
})

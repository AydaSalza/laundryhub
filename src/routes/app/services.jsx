import { createFileRoute } from '@tanstack/react-router'

import { listAllServices } from '@/lib/api'
import { requireRoles } from '@/lib/auth-route'
import { ServicesPage } from '@/pages/services'

export const Route = createFileRoute('/app/services')({
  beforeLoad: requireRoles('owner'),
  // Daftar layanan dirender di server lewat cache query yang sama dengan halaman.
  // Tanpa ini, tabel baru muncul setelah Server Function selesai di klien.
  loader: ({ context }) =>
    context.queryClient.prefetchQuery({
      queryKey: ['services', 'all'],
      queryFn: () => listAllServices(),
    }),
  component: ServicesPage,
})

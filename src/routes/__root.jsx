import { QueryClientProvider } from '@tanstack/react-query'
import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import { MotionConfig } from 'framer-motion'

import appCss from '@/styles.css?url'
import { AuthProvider } from '@/components/auth-provider'
import { ToastProvider } from '@/components/toast'
import { useSmoothScroll } from '@/lib/smooth-scroll'
import { createQueryClient } from '@/router'

const fallbackQueryClient = createQueryClient()

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'LaundryHub | Kelola laundry dalam satu aplikasi' },
      {
        name: 'description',
        content:
          'LaundryHub membantu klinik laundry mencatat pesanan, status pengerjaan, pembayaran, dan laporan dalam satu aplikasi.',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: '/favicon.svg',
      },
    ],
  }),
  shellComponent: RootDocument,
  component: RootComponent,
  notFoundComponent: () => (
    <div className="grid min-h-screen place-items-center px-4 text-center">
      <div>
        <p className="text-base font-bold">Halaman tidak ditemukan.</p>
        <p className="mt-1 text-xs">
          Periksa kembali tautan yang kamu buka.
        </p>
      </div>
    </div>
  ),
})

function RootDocument({ children }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext()
  useSmoothScroll()

  return (
    <QueryClientProvider client={queryClient ?? fallbackQueryClient}>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <ToastProvider>
            <Outlet />
          </ToastProvider>
        </AuthProvider>
      </MotionConfig>
    </QueryClientProvider>
  )
}

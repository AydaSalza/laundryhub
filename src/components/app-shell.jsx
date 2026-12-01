import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Plus,
  Shirt,
  User,
  UserCog,
  Users,
  WashingMachine,
} from 'lucide-react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'

import { useAuth } from '@/lib/auth-context'
import { Badge, Button, IconButton } from '@/components/ui'

const ROLE_LABELS = { owner: 'Owner', employee: 'Karyawan', customer: 'Pelanggan' }

const SIDE_NAV = {
  owner: [
    { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/app/orders', label: 'Pesanan', icon: ClipboardList },
    { to: '/app/services', label: 'Layanan', icon: Shirt },
    { to: '/app/staff', label: 'Karyawan', icon: UserCog },
    { to: '/app/profile', label: 'Profil', icon: User },
  ],
  employee: [
    { to: '/app', label: 'Beranda', icon: LayoutDashboard, end: true },
    { to: '/app/orders', label: 'Pesanan', icon: ClipboardList },
    { to: '/app/orders/new', label: 'Buat pesanan', icon: Plus },
    { to: '/app/customers', label: 'Pelanggan', icon: Users },
    { to: '/app/profile', label: 'Profil', icon: User },
  ],
  customer: [
    { to: '/app', label: 'Beranda', icon: LayoutDashboard, end: true },
    { to: '/app/orders', label: 'Pesanan saya', icon: ClipboardList },
    { to: '/app/profile', label: 'Profil', icon: User },
  ],
}

const MOBILE_NAV = {
  owner: [
    { to: '/app', label: 'Beranda', icon: LayoutDashboard, end: true },
    { to: '/app/orders', label: 'Pesanan', icon: ClipboardList },
    { to: '/app/profile', label: 'Profil', icon: User },
  ],
  employee: [
    { to: '/app', label: 'Beranda', icon: LayoutDashboard, end: true },
    { to: '/app/orders', label: 'Pesanan', icon: ClipboardList },
    { to: '/app/orders/new', label: 'Buat', icon: Plus },
    { to: '/app/profile', label: 'Profil', icon: User },
  ],
  customer: [
    { to: '/app', label: 'Beranda', icon: LayoutDashboard, end: true },
    { to: '/app/orders', label: 'Pesanan', icon: ClipboardList },
    { to: '/app/profile', label: 'Profil', icon: User },
  ],
}

function isActive(pathname, item) {
  if (item.end) return pathname === item.to || pathname === `${item.to}/`
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

export function AppShell({ children }) {
  const { profile, logout } = useAuth()
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const role = profile?.role ?? 'customer'
  const sideItems = SIDE_NAV[role] ?? SIDE_NAV.customer
  const mobileItems = MOBILE_NAV[role] ?? MOBILE_NAV.customer

  const handleLogout = async () => {
    await logout()
    navigate({ to: '/login', replace: true })
  }

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-white"
      >
        Lewati ke konten utama
      </a>

      {/* Sidebar — tablet & desktop */}
      <aside className="hidden w-64 shrink-0 border-r border-line bg-surface p-4 lg:flex lg:flex-col">
        <Link to="/app" className="flex items-center gap-3 rounded-xl px-2 py-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand text-white">
            <WashingMachine aria-hidden="true" className="size-6" />
          </span>
          <span>
            <span className="block text-lg font-bold leading-tight text-ink">LaundryHub</span>
            <span className="block text-xs text-muted">Klinik Laundry</span>
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="mt-6 flex-1 space-y-1">
          {sideItems.map((item) => {
            const active = isActive(pathname, item)
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors active:bg-line ${
                  active
                    ? 'bg-brand/10 font-bold text-brand before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-brand'
                    : 'text-muted hover:bg-canvas hover:text-ink'
                }`}
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="rounded-xl border border-line bg-canvas p-3">
          <p className="truncate text-sm font-bold text-ink">{profile?.full_name}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Badge tone="brand">{ROLE_LABELS[role] ?? role}</Badge>
            <IconButton label="Keluar" icon={LogOut} onClick={handleLogout} />
          </div>
        </div>
      </aside>

      {/* Konten */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6 lg:hidden">
          <Link to="/app" className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-lg bg-brand text-white">
              <WashingMachine aria-hidden="true" className="size-5" />
            </span>
            <span className="text-base font-bold text-ink">LaundryHub</span>
          </Link>
          <div className="flex items-center gap-2">
            <Badge tone="brand">{ROLE_LABELS[role] ?? role}</Badge>
            <IconButton label="Keluar" icon={LogOut} onClick={handleLogout} />
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Bottom nav — HP */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-surface px-2 pb-[env(safe-area-inset-bottom)] pt-1 lg:hidden"
        style={{ gridTemplateColumns: `repeat(${mobileItems.length}, minmax(0, 1fr))` }}
      >
        {mobileItems.map((item) => {
          const active = isActive(pathname, item)
          const Icon = item.icon
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold ${
                active
                  ? 'font-bold text-brand before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:rounded-full before:bg-brand'
                  : 'text-muted'
              }`}
            >
              <Icon aria-hidden="true" className="size-5" />
              {item.label}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}

export function SignOutButton({ className }) {
  const { logout } = useAuth()
  const navigate = useNavigate()
  return (
    <Button
      className={className}
      variant="secondary"
      icon={LogOut}
      onClick={async () => {
        await logout()
        navigate({ to: '/login', replace: true })
      }}
    >
      Keluar
    </Button>
  )
}

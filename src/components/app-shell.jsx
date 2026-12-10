import { useEffect, useRef, useState } from 'react'

import {
  ClipboardList,
  LayoutDashboard,
  Menu,
  LogOut,
  Plus,
  Shirt,
  User,
  UserCog,
  Users,
  WashingMachine,
  X,
} from 'lucide-react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'framer-motion'

import { useAuth } from '@/lib/auth-context'
import {
  backdropVariants,
  drawerVariants,
  pageVariants,
  spring,
} from '@/lib/motion'
import { pauseSmoothScroll, resumeSmoothScroll } from '@/lib/smooth-scroll'
import { Button, IconButton } from '@/components/ui'

const ROLE_LABELS = { owner: 'Owner', employee: 'Karyawan', customer: 'Pelanggan' }

function getInitials(name) {
  return (name ?? 'LH')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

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

function isActive(pathname, item) {
  if (item.end) return pathname === item.to || pathname === `${item.to}/`
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function NavItem({ item, pathname, scope, onNavigate }) {
  const active = isActive(pathname, item)
  const Icon = item.icon

  return (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      onClick={onNavigate}
      className="relative block rounded-lg outline-none"
    >
      <motion.div
        whileTap={{ scale: 0.98 }}
        transition={spring}
        className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors ${
          active ? 'font-bold text-brand-on-container' : 'text-muted hover:bg-canvas hover:text-ink'
        }`}
      >
        {active ? (
          <>
            <motion.span
              layoutId={`sidebar-active-pill-${scope}`}
              className="absolute inset-0 rounded-lg bg-brand-container"
              transition={spring}
            />
            <motion.span
              layoutId={`sidebar-active-bar-${scope}`}
              className="absolute inset-y-2 left-0 w-1 rounded-full bg-brand"
              transition={spring}
            />
          </>
        ) : null}
        <Icon aria-hidden="true" className="relative z-10 size-5 shrink-0" />
        <span className="relative z-10 truncate">{item.label}</span>
      </motion.div>
    </Link>
  )
}

export function AppShell({ children }) {
  const { profile, logout } = useAuth()
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const menuButtonRef = useRef(null)
  const drawerRef = useRef(null)
  const role = profile?.role ?? 'customer'
  const sideItems = SIDE_NAV[role] ?? SIDE_NAV.customer
  const [lastPathname, setLastPathname] = useState(pathname)

  // Tutup drawer saat navigasi selesai tanpa memicu render berantai di effect.
  if (lastPathname !== pathname) {
    setLastPathname(pathname)
    setMobileMenuOpen(false)
  }

  useEffect(() => {
    if (!mobileMenuOpen) return undefined

    const trigger = menuButtonRef.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    pauseSmoothScroll()

    const getFocusable = () =>
      Array.from(
        drawerRef.current?.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      )
    const firstFocusable = getFocusable()[0]
    firstFocusable?.focus()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMobileMenuOpen(false)
        return
      }
      if (event.key !== 'Tab') return

      const focusable = getFocusable()
      if (focusable.length === 0) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      resumeSmoothScroll()
      trigger?.focus()
    }
  }, [mobileMenuOpen])

  const handleLogout = async () => {
    setMobileMenuOpen(false)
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

      {/* Sidebar desktop */}
      <aside className="hidden w-64 shrink-0 border-r border-line bg-surface p-4 lg:flex lg:flex-col">
        <Link to="/app" className="flex items-center gap-3 rounded-lg px-2 py-2">
          <motion.span
            whileHover={{ rotate: -6, scale: 1.04 }}
            transition={spring}
            className="grid size-9 place-items-center rounded-lg bg-brand text-white"
          >
            <WashingMachine aria-hidden="true" className="size-6" />
          </motion.span>
          <span className="text-lg font-bold leading-tight text-ink">LaundryHub</span>
        </Link>

        <div className="flex items-center gap-3 rounded-lg border border-line bg-canvas p-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-container text-sm font-bold text-brand-on-container">
            {getInitials(profile?.full_name)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-ink">{profile?.full_name}</span>
            <span className="block text-xs text-muted">{ROLE_LABELS[role] ?? role}</span>
          </span>
        </div>

        <nav aria-label="Navigasi utama" className="mt-6 flex-1 space-y-1">
          {sideItems.map((item) => (
            <NavItem
              key={item.to}
              item={item}
              pathname={pathname}
              scope="desktop"
            />
          ))}
        </nav>

        <div className="border-t border-line pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted">Sesi aktif</span>
            <IconButton label="Keluar" icon={LogOut} onClick={handleLogout} />
          </div>
        </div>
      </aside>

      {/* Mobile and tablet top bar */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6 lg:hidden">
          <Link to="/app" className="flex min-w-0 items-center gap-2">
            <span className="grid size-9 place-items-center rounded-lg bg-brand text-white">
              <WashingMachine aria-hidden="true" className="size-5" />
            </span>
            <span className="truncate text-base font-bold text-ink">LaundryHub</span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden text-xs text-muted sm:inline">{ROLE_LABELS[role] ?? role}</span>
            <span className="grid size-9 place-items-center rounded-full bg-brand-container text-xs font-bold text-brand-on-container">
              {getInitials(profile?.full_name)}
            </span>
            <Button
              ref={menuButtonRef}
              variant="secondary"
              icon={mobileMenuOpen ? X : Menu}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              Menu
            </Button>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-5 sm:px-6 sm:pt-8">
          <motion.div
            key={pathname}
            variants={pageVariants}
            initial="initial"
            animate="animate"
          >
            {children}
          </motion.div>
        </main>
      </div>

      <AnimatePresence>
        {mobileMenuOpen ? (
          <>
            <motion.button
              type="button"
              aria-label="Tutup menu"
              variants={backdropVariants}
              initial="hidden"
              animate="show"
              exit="exit"
              className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[2px] lg:hidden"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              ref={drawerRef}
              id="mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-label="Navigasi utama"
              variants={drawerVariants}
              initial="hidden"
              animate="show"
              exit="exit"
              className="fixed inset-y-0 left-0 z-50 flex w-[min(20rem,calc(100vw-3rem))] flex-col border-r border-line bg-surface p-4 shadow-overlay lg:hidden"
            >
              <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
                <div className="min-w-0">
                  <p className="truncate font-bold text-ink">{profile?.full_name}</p>
                  <p className="text-sm text-muted">{ROLE_LABELS[role] ?? role}</p>
                </div>
                <IconButton label="Tutup menu" icon={X} onClick={() => setMobileMenuOpen(false)} />
              </div>
              <nav data-lenis-prevent className="mt-4 flex-1 space-y-1 overflow-y-auto" aria-label="Navigasi halaman">
                {sideItems.map((item) => (
                  <NavItem
                    key={item.to}
                    item={item}
                    pathname={pathname}
                    scope="mobile"
                    onNavigate={() => setMobileMenuOpen(false)}
                  />
                ))}
              </nav>
              <Button variant="secondary" fullWidth icon={LogOut} onClick={handleLogout}>
                Keluar
              </Button>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>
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

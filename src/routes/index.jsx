import { useEffect, useState } from 'react'

import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Menu,
  PackageCheck,
  WashingMachine,
  X,
} from 'lucide-react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  AnimatePresence,
  motion,
  useScroll,
  useSpring,
} from 'framer-motion'

import { useAuth } from '@/lib/auth-context'
import {
  easeOutExpo,
  fadeUp,
  reveal,
  spring,
  stagger,
} from '@/lib/motion'

const ROLE_CONTENT = {
  employee: {
    label: 'Karyawan',
    title: 'Kerja operasional jadi lebih ringan.',
    description: 'Buat pesanan, perbarui status, dan catat pembayaran dari satu alur yang mudah dipindai.',
    action: 'Mulai dari pesanan',
    icon: ClipboardList,
    tone: 'blue',
  },
  owner: {
    label: 'Owner',
    title: 'Lihat kondisi laundry dengan cepat.',
    description: 'Pantau pekerjaan, pendapatan, dan layanan yang paling sering dipakai tanpa membuka banyak tempat.',
    action: 'Lihat operasional',
    icon: PackageCheck,
    tone: 'violet',
  },
  customer: {
    label: 'Pelanggan',
    title: 'Status cucian selalu jelas.',
    description: 'Lihat proses pengerjaan, estimasi selesai, dan sisa pembayaran tanpa perlu bertanya berulang kali.',
    action: 'Cek pesanan',
    icon: CreditCard,
    tone: 'green',
  },
}

const WORKFLOW = [
  { number: '01', title: 'Pesanan masuk', detail: 'Layanan dan jumlah tercatat dalam satu order.' },
  { number: '02', title: 'Proses terlihat', detail: 'Status bergerak dari diterima sampai selesai.' },
  { number: '03', title: 'Pembayaran rapi', detail: 'Pembayaran bertahap dan sisa tagihan tetap jelas.' },
]

const PANEL_TONES = {
  blue: { panel: 'bg-blue-50', icon: 'bg-blue-100 text-blue-700' },
  violet: { panel: 'bg-violet-50', icon: 'bg-violet-100 text-violet-700' },
  green: { panel: 'bg-emerald-50', icon: 'bg-emerald-100 text-emerald-700' },
}

export const Route = createFileRoute('/')({
  component: Landing,
})

function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 26, restDelta: 0.001 })

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-brand"
    />
  )
}

function Landing() {
  const { profile, isLoading } = useAuth()
  const navigate = useNavigate()
  const [activeRole, setActiveRole] = useState('employee')
  const [menuOpen, setMenuOpen] = useState(false)
  const content = ROLE_CONTENT[activeRole]
  const RoleIcon = content.icon
  const tone = PANEL_TONES[content.tone]

  useEffect(() => {
    if (!isLoading && profile) navigate({ to: '/app', replace: true })
  }, [isLoading, profile, navigate])

  return (
    <div className="landing-page min-h-screen overflow-x-clip bg-canvas text-ink">
      <ScrollProgress />

      <motion.header
        initial={{ y: -18, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: easeOutExpo }}
        className="sticky top-0 z-50 border-b border-line/80 bg-canvas/90 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10">
          <Link to="/" className="flex items-center gap-3" aria-label="LaundryHub beranda">
            <motion.span
              whileHover={{ rotate: -6, scale: 1.04 }}
              transition={spring}
              className="grid size-9 place-items-center rounded-lg bg-brand text-white"
            >
              <WashingMachine aria-hidden="true" className="size-6" />
            </motion.span>
            <span className="text-lg font-bold tracking-tight">LaundryHub</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-semibold text-muted md:flex" aria-label="Navigasi utama">
            <a href="#cara-kerja" className="transition-colors hover:text-ink">Cara kerja</a>
            <a href="#untuk-siapa" className="transition-colors hover:text-ink">Untuk siapa</a>
            <a href="#mulai" className="transition-colors hover:text-ink">Mulai</a>
          </nav>

          <div className="hidden md:block">
            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
              <Link to="/login" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-dark">
                Masuk <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </motion.div>
          </div>

          <button
            type="button"
            className="grid size-11 place-items-center rounded-lg border border-control bg-surface text-ink md:hidden"
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {menuOpen ? (
            <motion.nav
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: easeOutExpo }}
              className="overflow-hidden border-t border-line bg-surface md:hidden"
              aria-label="Menu mobile"
            >
              <div className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-4 text-sm font-semibold">
                <a href="#cara-kerja" className="rounded-lg px-3 py-3 hover:bg-canvas" onClick={() => setMenuOpen(false)}>Cara kerja</a>
                <a href="#untuk-siapa" className="rounded-lg px-3 py-3 hover:bg-canvas" onClick={() => setMenuOpen(false)}>Untuk siapa</a>
                <Link to="/login" className="mt-2 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 text-white" onClick={() => setMenuOpen(false)}>Masuk ke aplikasi</Link>
              </div>
            </motion.nav>
          ) : null}
        </AnimatePresence>
      </motion.header>

      <main>
        <section className="relative mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-12 sm:px-8 sm:pt-16 lg:grid-cols-[1.03fr_.97fr] lg:items-center lg:gap-16 lg:px-10 lg:pb-28 lg:pt-24">
          <motion.div
            variants={stagger(0.09, 0.08)}
            initial="hidden"
            animate="show"
            className="max-w-2xl"
          >
            <motion.p variants={fadeUp} className="mb-5 text-sm font-bold uppercase tracking-[.16em] text-brand">Operasional laundry yang lebih jelas</motion.p>
            <motion.h1 variants={fadeUp} className="max-w-3xl text-4xl font-bold leading-[1.08] tracking-[-.04em] text-ink sm:text-5xl lg:text-[4.25rem]">
              Semua pesanan bergerak dalam satu alur.
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-6 max-w-xl text-lg leading-8 text-muted sm:text-xl">
              LaundryHub membantu tim menerima order, memantau proses, dan menjaga pembayaran tetap rapi dari awal sampai selesai.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
                <Link to="/login" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand px-6 text-sm font-bold text-white shadow-sm transition-colors duration-150 hover:bg-brand-dark sm:w-auto">
                  Masuk ke aplikasi <ArrowRight aria-hidden="true" className="size-5" />
                </Link>
              </motion.div>
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
                <a href="#cara-kerja" className="inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-control bg-surface px-6 text-sm font-bold text-ink transition-colors duration-150 hover:border-brand hover:bg-brand-container sm:w-auto">
                  Lihat cara kerja
                </a>
              </motion.div>
            </motion.div>
            <motion.div variants={fadeUp} className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
              <span className="inline-flex items-center gap-2"><CheckCircle2 aria-hidden="true" className="size-4 text-success" /> Data order tersusun</span>
              <span className="inline-flex items-center gap-2"><CheckCircle2 aria-hidden="true" className="size-4 text-success" /> Status mudah dipantau</span>
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 26, rotate: -1.2 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 0.6, ease: easeOutExpo, delay: 0.12 }}
            whileHover={{ y: -4 }}
            className="relative mx-auto w-full max-w-xl"
            aria-label="Pratinjau alur LaundryHub"
          >
            <div className="absolute -right-10 top-8 hidden h-40 w-40 rounded-full bg-brand-container/70 blur-3xl sm:block" aria-hidden="true" />
            <div className="relative rounded-[1.75rem] border border-line bg-surface p-3 shadow-[0_24px_70px_rgba(15,23,42,.10)] sm:p-5">
              <div className="flex items-center justify-between border-b border-line px-2 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[.14em] text-muted">Ringkasan hari ini</p>
                  <p className="mt-1 text-lg font-bold tracking-tight">Alur kerja laundry</p>
                </div>
                <span className="grid size-10 place-items-center rounded-lg bg-brand-container text-brand-on-container"><ClipboardList aria-hidden="true" className="size-5" /></span>
              </div>
              <div className="grid gap-3 py-4 sm:grid-cols-3">
                <PreviewMetric label="Pesanan" value="Aktif" tone="blue" />
                <PreviewMetric label="Status" value="Terpantau" tone="violet" />
                <PreviewMetric label="Bayar" value="Tercatat" tone="green" />
              </div>
              <div className="rounded-xl border border-line bg-canvas p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[.12em] text-muted">Contoh alur</p>
                    <p className="mt-1 font-bold">Order berjalan dengan jelas</p>
                  </div>
                  <span className="rounded-full bg-success-container px-3 py-1 text-xs font-bold text-success-on-container">Berjalan</span>
                </div>
                <motion.div
                  variants={stagger(0.08, 0.35)}
                  initial="hidden"
                  animate="show"
                  className="mt-5 grid grid-cols-4 gap-2"
                >
                  {['Diterima', 'Dicuci', 'Disetrika', 'Selesai'].map((step, index) => (
                    <motion.div key={step} variants={fadeUp} className="relative text-center">
                      <span className={`mx-auto grid size-8 place-items-center rounded-full text-xs font-bold ${index < 2 ? 'bg-brand text-white' : 'bg-surface text-muted ring-1 ring-line'}`}>
                        {index < 2 ? <Check aria-hidden="true" className="size-4" /> : index + 1}
                      </span>
                      <p className="mt-2 text-[11px] font-semibold leading-4 text-muted">{step}</p>
                      {index < 3 ? <span className="absolute left-[calc(50%+18px)] right-[calc(-50%+18px)] top-4 h-px bg-line" aria-hidden="true" /> : null}
                    </motion.div>
                  ))}
                </motion.div>
              </div>
            </div>
          </motion.div>
        </section>

        <section id="untuk-siapa" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-[.75fr_1.25fr] lg:items-start">
              <motion.div
                variants={reveal}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: '-80px' }}
              >
                <p className="text-sm font-bold uppercase tracking-[.16em] text-brand">Satu sistem, tiga sudut pandang</p>
                <h2 className="mt-3 max-w-md text-3xl font-bold leading-tight tracking-[-.03em] sm:text-4xl">Pilih cara kerja yang paling dekat denganmu.</h2>
                <p className="mt-4 max-w-md leading-7 text-muted">Setiap peran mendapat informasi yang dibutuhkan tanpa membuat layar terasa penuh.</p>
              </motion.div>
              <div>
                <div className="flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Peran pengguna">
                  {Object.entries(ROLE_CONTENT).map(([role, item]) => {
                    const active = activeRole === role
                    return (
                      <motion.button
                        key={role}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        whileTap={{ scale: 0.97 }}
                        className={`relative min-h-11 shrink-0 rounded-lg px-4 text-sm font-bold transition-colors ${active ? 'text-white' : 'border border-line bg-canvas text-muted hover:border-control hover:text-ink'}`}
                        onClick={() => setActiveRole(role)}
                      >
                        {active ? (
                          <motion.span
                            layoutId="landing-role-tab"
                            className="absolute inset-0 rounded-lg bg-ink"
                            transition={spring}
                          />
                        ) : null}
                        <span className="relative z-10">{item.label}</span>
                      </motion.button>
                    )
                  })}
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeRole}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: easeOutExpo }}
                    className={`mt-4 grid gap-6 rounded-2xl border border-line p-6 sm:grid-cols-[auto_1fr] sm:items-start sm:p-8 ${tone.panel}`}
                    role="tabpanel"
                  >
                    <span className={`grid size-14 place-items-center rounded-2xl ${tone.icon}`}>
                      <RoleIcon aria-hidden="true" className="size-7" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-muted">Untuk {content.label.toLowerCase()}</p>
                      <h3 className="mt-1 text-2xl font-bold tracking-tight text-ink">{content.title}</h3>
                      <p className="mt-3 max-w-xl leading-7 text-muted">{content.description}</p>
                      <Link to="/login" className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-brand hover:text-brand-dark">
                        {content.action} <ArrowRight aria-hidden="true" className="size-4" />
                      </Link>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        <section id="cara-kerja" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10 lg:py-24">
          <motion.div
            variants={reveal}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-80px' }}
            className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"
          >
            <div>
              <p className="text-sm font-bold uppercase tracking-[.16em] text-brand">Cara kerja</p>
              <h2 className="mt-3 max-w-xl text-3xl font-bold leading-tight tracking-[-.03em] sm:text-4xl">Dari pakaian diterima sampai siap diambil.</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-muted">Informasi penting tetap dekat dengan keputusan yang harus dibuat tim.</p>
          </motion.div>
          <motion.div
            variants={stagger(0.1)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-60px' }}
            className="mt-10 grid gap-4 md:grid-cols-3"
          >
            {WORKFLOW.map((item, index) => (
              <motion.article
                key={item.number}
                variants={reveal}
                whileHover={{ y: -5 }}
                transition={{ duration: 0.22, ease: easeOutExpo }}
                className={`group relative rounded-2xl border p-6 transition-shadow duration-200 hover:shadow-[0_16px_40px_rgba(15,23,42,.08)] ${index === 1 ? 'border-brand bg-brand text-white' : 'border-line bg-surface'}`}
              >
                <p className={`text-sm font-bold tracking-[.14em] ${index === 1 ? 'text-blue-100' : 'text-brand'}`}>{item.number}</p>
                <h3 className="mt-10 text-xl font-bold tracking-tight">{item.title}</h3>
                <p className={`mt-3 leading-7 ${index === 1 ? 'text-blue-100' : 'text-muted'}`}>{item.detail}</p>
                <ArrowRight aria-hidden="true" className={`mt-8 size-5 transition-transform duration-200 group-hover:translate-x-1 ${index === 1 ? 'text-white' : 'text-brand'}`} />
              </motion.article>
            ))}
          </motion.div>
        </section>

        <section id="mulai" className="mx-auto max-w-7xl px-5 pb-16 sm:px-8 lg:px-10 lg:pb-24">
          <motion.div
            variants={reveal}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-80px' }}
            className="relative overflow-hidden rounded-2xl bg-ink px-6 py-10 text-white sm:px-10 sm:py-14 lg:px-16"
          >
            <div className="relative z-10 max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[.16em] text-blue-200">Siap mulai?</p>
              <h2 className="mt-3 text-3xl font-bold leading-tight tracking-[-.03em] sm:text-4xl">Buat alur laundry yang mudah diikuti semua orang.</h2>
              <p className="mt-4 max-w-xl leading-7 text-slate-300">Masuk ke LaundryHub untuk mengelola pesanan dan melihat informasi yang relevan untuk peranmu.</p>
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }} className="mt-7 inline-block">
                <Link to="/login" className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-white px-6 text-sm font-bold text-ink transition-colors duration-150 hover:bg-blue-50">
                  Masuk ke aplikasi <ArrowRight aria-hidden="true" className="size-5" />
                </Link>
              </motion.div>
            </div>
            <div className="absolute -right-20 -top-20 size-64 rounded-full border border-white/10" aria-hidden="true" />
            <div className="absolute -bottom-28 right-20 size-72 rounded-full border border-white/10" aria-hidden="true" />
          </motion.div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <p className="font-semibold text-ink">LaundryHub</p>
          <p>Alur laundry yang lebih jelas, dari order sampai pembayaran.</p>
        </div>
      </footer>
    </div>
  )
}

function PreviewMetric({ label, value, tone }) {
  const tones = {
    blue: 'bg-brand-container text-brand-on-container',
    violet: 'bg-violet-100 text-violet-700',
    green: 'bg-success-container text-success-on-container',
  }

  return (
    <motion.div whileHover={{ y: -2 }} className="rounded-xl border border-line bg-canvas p-3">
      <span className={`grid size-8 place-items-center rounded-lg ${tones[tone]}`}><Check aria-hidden="true" className="size-4" /></span>
      <p className="mt-3 text-xs font-semibold text-muted">{label}</p>
      <p className="mt-1 text-sm font-bold text-ink">{value}</p>
    </motion.div>
  )
}

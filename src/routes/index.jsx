import { useEffect } from 'react'

import { CheckCircle2, ClipboardList, CreditCard, LogIn } from 'lucide-react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'

import heroUrl from '@/assets/hero.png?url'
import { useAuth } from '@/lib/auth-context'
import { ButtonLink, Card } from '@/components/ui'

const HIGHLIGHTS = [
  {
    icon: ClipboardList,
    title: 'Pesanan tercatat rapi',
    description: 'Layanan, jumlah pakaian, dan estimasi selesai masuk dalam satu pesanan.',
  },
  {
    icon: CheckCircle2,
    title: 'Status jelas',
    description: 'Pelanggan melihat tahap cuci tanpa perlu bertanya.',
  },
  {
    icon: CreditCard,
    title: 'Bayar bertahap',
    description: 'Pembayaran dicatat terpisah, sisa tagihan selalu terlihat.',
  },
]

export const Route = createFileRoute('/')({
  component: Landing,
})

function Landing() {
  const { profile, isLoading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoading && profile) navigate({ to: '/app', replace: true })
  }, [isLoading, profile, navigate])

  return (
    <div className="min-h-screen bg-canvas">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2">
          <span className="grid size-10 place-items-center rounded-xl bg-brand text-white">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 7h16M5 7l1 13h12l1-13M9 7V4h6v3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="text-lg font-bold text-ink">LaundryHub</span>
        </div>
        <Link
          to="/login"
          className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
        >
          Masuk
        </Link>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl lg:text-5xl">
              Catat pesanan, pantau status, kelola pembayaran.
            </h1>
            <p className="mt-4 max-w-2xl text-base text-muted sm:text-lg">
              Dipakai karyawan di lokasi laundry, dipantau owner, dan dibaca pelanggan. Semua dalam satu alur yang sama.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink to="/login" icon={LogIn} className="px-6">
                Masuk ke aplikasi
              </ButtonLink>
            </div>
            <p className="mt-4 text-sm text-muted">
              Pesanan dibuat oleh karyawan di lokasi laundry. Pelanggan hanya melihat status pesanannya.
            </p>
          </div>

          <div className="relative">
            <img
              src={heroUrl}
              alt="Pakaian bersih siap diambil pelanggan"
              width={343}
              height={361}
              fetchPriority="high"
              className="aspect-[343/361] w-full rounded-2xl border border-line bg-surface object-cover shadow-card"
            />
          </div>
        </div>

        <section className="mt-14">
          <Card className="divide-y divide-line px-5 sm:px-6">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon
              return (
                <div key={item.title} className="flex gap-4 py-5 sm:items-center sm:gap-5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
                    <Icon aria-hidden="true" className="size-6" />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-ink sm:text-lg">{item.title}</h2>
                    <p className="mt-1 text-sm text-muted sm:text-base">{item.description}</p>
                  </div>
                </div>
              )
            })}
          </Card>
        </section>
      </main>
    </div>
  )
}

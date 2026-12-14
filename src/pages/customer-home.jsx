import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { motion } from 'framer-motion'
import { ClipboardList, Shirt } from 'lucide-react'

import { getCustomerHomeSummary } from '@/lib/api'
import { listServices } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { formatDateTime } from '@/lib/format'
import { formatRupiah } from '@/lib/money'
import { cardVariant, fadeUp, stagger } from '@/lib/motion'
import {
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  PaymentBadge,
  SectionTitle,
  StatusBadge,
} from '@/components/ui'

export function CustomerHome() {
  const { profile } = useAuth()

  const servicesQuery = useQuery({
    queryKey: ['services'],
    queryFn: () => listServices(),
  })
  const ordersQuery = useQuery({
    queryKey: ['orders', 'mine'],
    queryFn: () => getCustomerHomeSummary(),
  })

  const featuredOrder = ordersQuery.data?.order ?? null
  const activeOrder = featuredOrder?.status !== 'completed' ? featuredOrder : null

  return (
    <>
      <PageHeader
        title={`Halo, ${profile?.full_name?.split(' ')[0] ?? 'pelanggan'}`}
        subtitle="Pantau status pesanan dan lihat layanan laundry yang tersedia."
        action={
          <ButtonLink to="/app/orders" variant="secondary" icon={ClipboardList}>
            Pesanan saya
          </ButtonLink>
        }
      />

      <section className="mb-8">
        <SectionTitle>{activeOrder ? 'Pesanan aktif' : 'Pesanan terakhir'}</SectionTitle>
        {ordersQuery.isLoading ? (
          <LoadingState cards={1} />
        ) : ordersQuery.isError ? (
          <ErrorState
            message="Gagal memuat pesanan terakhir."
            onRetry={() => ordersQuery.refetch()}
          />
        ) : !featuredOrder ? (
          <EmptyState
            icon={ClipboardList}
            title="Belum ada pesanan"
            description="Silakan serahkan pakaian Anda ke karyawan di lokasi laundry untuk membuat pesanan."
          />
        ) : (
          <motion.div variants={fadeUp} initial="hidden" animate="show" whileHover={{ y: -3 }} transition={{ duration: 0.2 }}>
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-all font-mono text-base font-semibold text-ink sm:text-lg">
                  {featuredOrder.orderCode}
                </p>
                <p className="mt-1 text-sm text-muted">
                  Diterima {formatDateTime(featuredOrder.receivedAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={featuredOrder.status} size="compact" />
                <PaymentBadge status={featuredOrder.paymentStatus} size="compact" />
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                {featuredOrder.estimatedCompletedAt ? (
                  <p className="text-sm text-muted">
                    Estimasi selesai {formatDateTime(featuredOrder.estimatedCompletedAt)}
                  </p>
                ) : null}
                <p className="mt-1 text-lg font-bold tabular-nums text-ink">
                  {formatRupiah(featuredOrder.totalAmount)}
                </p>
              </div>
              <Link
                to="/app/orders/$orderId"
                params={{ orderId: featuredOrder.id }}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-control px-4 text-sm font-semibold text-brand hover:border-brand hover:bg-brand-container hover:text-brand-on-container active:bg-brand-container"
              >
                Lihat detail
              </Link>
            </div>
          </Card>
          </motion.div>
        )}
      </section>

      <section>
        <SectionTitle>Layanan laundry</SectionTitle>
        {servicesQuery.isLoading ? (
          <LoadingState label="Memuat layanan…" cards={3} />
        ) : servicesQuery.isError ? (
          <ErrorState message="Gagal memuat layanan." onRetry={() => servicesQuery.refetch()} />
        ) : servicesQuery.data.length === 0 ? (
          <EmptyState
            icon={Shirt}
            title="Belum ada layanan"
            description="Owner belum menambahkan layanan laundry."
          />
        ) : (
          <motion.div
            variants={stagger(0.045)}
            initial="hidden"
            animate="show"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            {servicesQuery.data.map((service) => (
              <motion.div key={service.id} variants={cardVariant} whileHover={{ y: -3 }} transition={{ duration: 0.18 }}>
                <Card className="h-full p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-base font-bold text-ink">{service.name}</h3>
                    <span className="rounded-full bg-canvas px-2.5 py-1 text-xs font-bold text-muted">
                      /{service.unit}
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-bold text-brand">
                    {formatRupiah(service.price)}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    per {service.unit} · {service.description || 'Tanpa keterangan'}
                  </p>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        )}
      </section>
    </>
  )
}

import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ClipboardList, Shirt } from 'lucide-react'

import { listOrders } from '@/lib/api'
import { listServices } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { formatDateTime } from '@/lib/format'
import { formatRupiah } from '@/lib/money'
import { ButtonLink, Card, EmptyState, ErrorState, LoadingState, PageHeader, SectionTitle, StatusBadge } from '@/components/ui'

export function CustomerHome() {
  const { profile } = useAuth()

  const servicesQuery = useQuery({
    queryKey: ['services'],
    queryFn: () => listServices(),
  })
  const ordersQuery = useQuery({
    queryKey: ['orders', 'mine'],
    queryFn: () => listOrders(),
  })

  const latestOrder = ordersQuery.data?.[0]

  return (
    <>
      <PageHeader
        title={`Halo, ${profile?.full_name?.split(' ')[0] ?? 'pelanggan'}`}
        subtitle="Berikut layanan kami dan pesanan terakhir Anda."
        action={
          <ButtonLink to="/app/orders" variant="secondary" icon={ClipboardList}>
            Pesanan saya
          </ButtonLink>
        }
      />

      <section className="mb-8">
        <SectionTitle>Pesanan terakhir</SectionTitle>
        {ordersQuery.isLoading ? (
          <LoadingState cards={1} />
        ) : ordersQuery.isError ? (
          <ErrorState
            message="Gagal memuat pesanan terakhir."
            onRetry={() => ordersQuery.refetch()}
          />
        ) : !latestOrder ? (
          <EmptyState
            icon={ClipboardList}
            title="Belum ada pesanan"
            description="Silakan serahkan pakaian Anda ke karyawan di lokasi laundry untuk membuat pesanan."
          />
        ) : (
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xl font-bold text-ink">{latestOrder.orderCode}</p>
                <p className="mt-1 text-sm text-muted">
                  Diterima {formatDateTime(latestOrder.receivedAt)}
                </p>
              </div>
              <StatusBadge status={latestOrder.status} />
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-lg font-bold text-ink">{formatRupiah(latestOrder.totalAmount)}</p>
              <Link
                to="/app/orders/$orderId"
                params={{ orderId: latestOrder.id }}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-brand hover:bg-brand/10 active:bg-brand/20"
              >
                Lihat detail
              </Link>
            </div>
          </Card>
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
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {servicesQuery.data.map((service) => (
              <Card key={service.id} className="p-5">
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
            ))}
          </div>
        )}
      </section>
    </>
  )
}

import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ClipboardList, PackageCheck, Plus, Truck } from 'lucide-react'

import { listOrders } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { formatDateTime } from '@/lib/format'
import { formatRupiah } from '@/lib/money'
import {
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
  StatCard,
  StatusBadge,
} from '@/components/ui'

export function StaffHome() {
  const { profile } = useAuth()
  const ordersQuery = useQuery({
    queryKey: ['orders', 'staff-home'],
    queryFn: () => listOrders(),
  })

  const orders = ordersQuery.data ?? []
  const inProgress = orders.filter((order) => order.status !== 'completed')
  const completed = orders.filter((order) => order.status === 'completed')
  const recent = orders.slice(0, 5)

  return (
    <>
      <PageHeader
        title={`Selamat datang, ${profile?.full_name?.split(' ')[0] ?? 'karyawan'}`}
        subtitle="Ringkasan pesanan yang perlu ditangani hari ini."
        action={
          <ButtonLink to="/app/orders/new" icon={Plus}>
            Buat pesanan
          </ButtonLink>
        }
      />

      <section className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total pesanan" value={orders.length} icon={ClipboardList} />
        <StatCard
          label="Sedang diproses"
          value={inProgress.length}
          icon={Truck}
          tone="warning"
        />
        <StatCard label="Selesai" value={completed.length} icon={PackageCheck} tone="success" />
      </section>

      <section>
        <SectionTitle
          action={
            <Link
              to="/app/orders"
              className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-brand hover:bg-brand/10 active:bg-brand/20"
            >
              Lihat semua pesanan
            </Link>
          }
        >
          Pesanan terbaru
        </SectionTitle>

        {ordersQuery.isLoading ? (
          <LoadingState />
        ) : ordersQuery.isError ? (
          <ErrorState message="Gagal memuat pesanan." onRetry={() => ordersQuery.refetch()} />
        ) : recent.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Belum ada pesanan"
            description="Mulai dengan membuat pesanan walk-in pertama."
            action={
              <ButtonLink to="/app/orders/new" icon={Plus}>
                Buat pesanan
              </ButtonLink>
            }
          />
        ) : (
          <div className="space-y-3">
            {recent.map((order) => (
              <Link
                key={order.id}
                to="/app/orders/$orderId"
                params={{ orderId: order.id }}
                className="block"
              >
                <Card className="p-4 transition-colors hover:border-brand/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-ink">{order.orderCode}</p>
                      <p className="text-sm text-muted">
                        {order.customerName ?? 'Pelanggan'} · {formatDateTime(order.receivedAt)}
                      </p>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="mt-3 text-right text-base font-bold text-ink">
                    {formatRupiah(order.totalAmount)}
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

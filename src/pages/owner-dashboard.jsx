import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ClipboardList,
  Coins,
  PackageCheck,
  Truck,
  Wallet,
} from 'lucide-react'

import { getOwnerDashboard } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { formatRupiah } from '@/lib/money'
import { ORDER_STATUS_LABELS } from '@/lib/constants'
import {
  ButtonLink,
  Card,
  ErrorState,
  LoadingState,
  PageHeader,
  SectionTitle,
  StatCard,
  StatusBadge,
} from '@/components/ui'

export function OwnerDashboard() {
  const dashboardQuery = useQuery({
    queryKey: ['dashboard', 'owner'],
    queryFn: () => getOwnerDashboard(),
  })

  if (dashboardQuery.isLoading) {
    return (
      <>
        <PageHeader title="Dashboard" subtitle="Ringkasan operasional laundry." />
        <LoadingState label="Memuat dashboard…" cards={4} />
      </>
    )
  }

  if (dashboardQuery.isError) {
    return (
      <>
        <PageHeader title="Dashboard" subtitle="Ringkasan operasional laundry." />
        <ErrorState
          message="Gagal memuat dashboard."
          onRetry={() => dashboardQuery.refetch()}
        />
      </>
    )
  }

  const { summary } = dashboardQuery.data

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Pantau arus uang dan pesanan. Data di sini hanya bisa dilihat."
        action={
          <ButtonLink to="/app/orders" variant="secondary" icon={ClipboardList}>
            Lihat pesanan
          </ButtonLink>
        }
      />

      <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Uang masuk" value={formatRupiah(summary.revenue)} icon={Coins} />
        <StatCard
          label="Piutang"
          value={formatRupiah(summary.receivable)}
          icon={Wallet}
          tone="warning"
        />
        <StatCard
          label="Total pesanan"
          value={summary.totalOrders}
          icon={ClipboardList}
        />
        <StatCard
          label="Pesanan selesai"
          value={summary.completedOrders}
          icon={PackageCheck}
          tone="success"
          hint={`dari ${summary.totalOrders} pesanan`}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <OrderGroupCard
          title="Sedang diproses"
          icon={Truck}
          orders={dashboardQuery.data.inProgressOrders}
          empty="Tidak ada pesanan yang sedang diproses."
        />
        <OrderGroupCard
          title="Selesai"
          icon={PackageCheck}
          orders={dashboardQuery.data.completedOrders}
          empty="Belum ada pesanan selesai."
        />
      </div>

      <p className="mt-6 flex items-center gap-2 text-sm text-muted">
        <ClipboardList aria-hidden="true" className="size-4" />
        Angka dihitung langsung dari pesanan dan pembayaran. Grafik dan metrik
        pelanggan menyusul.
      </p>
    </>
  )
}

function OrderGroupCard({ title, icon: Icon, orders, empty }) {
  return (
    <Card className="p-5">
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
        <span className="flex items-center gap-2">
          <Icon aria-hidden="true" className="size-5" />
          {title}
        </span>
      </SectionTitle>

      {orders.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {orders.map((order) => (
            <li key={order.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <Link
                  to="/app/orders/$orderId"
                  params={{ orderId: order.id }}
                  className="font-semibold text-brand hover:underline"
                >
                  {order.orderCode}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <StatusBadge status={order.status} />
                  <span className="text-xs text-muted">
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <p className="font-bold text-ink">{formatRupiah(order.totalAmount)}</p>
                <p className="text-xs text-muted">{formatDate(order.receivedAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

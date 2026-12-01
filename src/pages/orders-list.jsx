import { useEffect, useMemo, useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { PackageSearch, Plus, SlidersHorizontal, X } from 'lucide-react'

import { listOrders } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from '@/lib/constants'
import { formatDateTime } from '@/lib/format'
import { formatRupiah } from '@/lib/money'
import {
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  PaymentBadge,
  SearchBar,
  SectionTitle,
  Select,
  StatusBadge,
} from '@/components/ui'

const EMPTY_FILTERS = { status: '', search: '', fromDate: '', toDate: '' }

export function OrdersList() {
  const { profile } = useAuth()
  const isOwner = profile?.role === 'owner'
  const isEmployee = profile?.role === 'employee'
  const isStaff = isOwner || isEmployee
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search), 350)
    return () => clearTimeout(timer)
  }, [filters.search])

  const activeFilters = useMemo(() => {
    if (!isStaff) return undefined
    const result = {}
    if (filters.status) result.status = filters.status
    if (debouncedSearch.trim()) result.search = debouncedSearch.trim()
    if (filters.fromDate) result.fromDate = filters.fromDate
    if (filters.toDate) result.toDate = filters.toDate
    return result
  }, [isStaff, filters.status, filters.fromDate, filters.toDate, debouncedSearch])

  const ordersQuery = useQuery({
    queryKey: ['orders', isStaff ? 'all' : 'mine', activeFilters],
    queryFn: () => listOrders({ data: activeFilters }),
  })

  const orders = ordersQuery.data ?? []
  const hasActiveFilter =
    Boolean(filters.status) ||
    Boolean(debouncedSearch) ||
    Boolean(filters.fromDate) ||
    Boolean(filters.toDate)

  const setFilter = (key) => (event) =>
    setFilters((current) => ({ ...current, [key]: event.target.value }))

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS)
    setDebouncedSearch('')
  }

  return (
    <>
      <PageHeader
        title={isStaff ? 'Daftar pesanan' : 'Pesanan saya'}
        subtitle={
          isOwner
            ? 'Lihat pesanan yang sedang diproses dan sudah selesai.'
            : isEmployee
              ? 'Cari dan kelola seluruh pesanan laundry.'
              : 'Pantau status dan pembayaran pesanan Anda.'
        }
        action={
          isEmployee ? (
            <ButtonLink to="/app/orders/new" icon={Plus}>
              Buat pesanan
            </ButtonLink>
          ) : null
        }
      />

      {isStaff ? (
        <Card className="mb-6 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchBar
              value={filters.search}
              onChange={setFilter('search')}
              placeholder="Cari kode, nama, atau telepon…"
            />
            <Button
              variant="secondary"
              icon={SlidersHorizontal}
              aria-expanded={showFilters}
              aria-controls="order-filters"
              onClick={() => setShowFilters((current) => !current)}
              className="shrink-0"
            >
              Filter
            </Button>
            {hasActiveFilter ? (
              <Button variant="ghost" icon={X} onClick={resetFilters} className="shrink-0">
                Hapus
              </Button>
            ) : null}
          </div>

          {showFilters ? (
            <div id="order-filters" className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
              <Field label="Status" htmlFor="filter-status">
                <Select
                  id="filter-status"
                  value={filters.status}
                  onChange={setFilter('status')}
                  placeholder="Semua status"
                  options={ORDER_STATUSES.map((status) => ({
                    value: status,
                    label: ORDER_STATUS_LABELS[status],
                  }))}
                />
              </Field>
              <Field label="Dari tanggal" htmlFor="filter-from">
                <Input
                  id="filter-from"
                  type="date"
                  value={filters.fromDate}
                  onChange={setFilter('fromDate')}
                />
              </Field>
              <Field label="Sampai tanggal" htmlFor="filter-to">
                <Input
                  id="filter-to"
                  type="date"
                  value={filters.toDate}
                  onChange={setFilter('toDate')}
                />
              </Field>
            </div>
          ) : null}
        </Card>
      ) : null}

      <p aria-live="polite" className="mb-3 text-sm font-semibold text-muted">
        {ordersQuery.isLoading ? 'Memuat…' : `${orders.length} pesanan`}
      </p>

      {ordersQuery.isLoading ? (
        <LoadingState />
      ) : ordersQuery.isError ? (
        <ErrorState message="Gagal memuat pesanan." onRetry={() => ordersQuery.refetch()} />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title={hasActiveFilter ? 'Pesanan tidak ditemukan' : 'Belum ada pesanan'}
          description={
            hasActiveFilter
              ? 'Coba ubah kata kunci atau filter pencarian.'
              : isOwner
                ? 'Belum ada pesanan yang tercatat.'
                : isEmployee
                  ? 'Buat pesanan walk-in pertama untuk mulai mencatat transaksi.'
                  : 'Belum ada pesanan atas nama Anda.'
          }
          action={
            hasActiveFilter ? (
              <Button variant="secondary" onClick={resetFilters}>
                Hapus filter
              </Button>
            ) : isEmployee ? (
              <ButtonLink to="/app/orders/new" icon={Plus}>
                Buat pesanan
              </ButtonLink>
            ) : null
          }
        />
      ) : isOwner ? (
        <div className="space-y-8">
          <OrderGroup
            title="Sedang diproses"
            empty="Tidak ada pesanan yang sedang diproses."
            orders={orders.filter((order) => order.status !== 'completed')}
            showCustomer
          />
          <OrderGroup
            title="Selesai"
            empty="Belum ada pesanan selesai."
            orders={orders.filter((order) => order.status === 'completed')}
            showCustomer
          />
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} showCustomer={isStaff} />
          ))}
        </div>
      )}
    </>
  )
}

function OrderCard({ order, showCustomer }) {
  return (
    <Link
      to="/app/orders/$orderId"
      params={{ orderId: order.id }}
      className="block"
    >
      <Card className="p-4 transition-colors hover:border-brand/40 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-bold text-ink">{order.orderCode}</p>
            <p className="text-sm text-muted">
              {showCustomer ? `${order.customerName ?? 'Pelanggan'} · ` : ''}
              {formatDateTime(order.receivedAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={order.status} />
            <PaymentBadge status={order.paymentStatus} />
          </div>
        </div>
        <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3">
          <p className="text-sm text-muted">
            Terbayar {formatRupiah(order.paidAmount)}
          </p>
          <p className="text-lg font-bold text-ink">{formatRupiah(order.totalAmount)}</p>
        </div>
      </Card>
    </Link>
  )
}

function OrderGroup({ title, empty, orders, showCustomer }) {
  return (
    <section>
      <SectionTitle>{title}</SectionTitle>
      {orders.length === 0 ? (
        <p className="mt-3 rounded-lg border border-line bg-canvas p-4 text-center text-sm text-muted">
          {empty}
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} showCustomer={showCustomer} />
          ))}
        </div>
      )}
    </section>
  )
}

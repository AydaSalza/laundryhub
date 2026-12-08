import { useEffect, useMemo, useRef, useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format as formatCalendarDate, isSameDay, isSameMonth, startOfMonth, startOfWeek, subMonths } from 'date-fns'
import { Check, ChevronDown, ChevronLeft, ChevronRight, PackageSearch, Plus, X } from 'lucide-react'

import { listOrders } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from '@/lib/constants'
import { formatDate, formatDateTime } from '@/lib/format'
import { formatRupiah } from '@/lib/money'
import {
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  PaymentBadge,
  SearchBar,
  SectionTitle,
  StatusBadge,
} from '@/components/ui'

const EMPTY_FILTERS = { status: '', search: '', fromDate: '', toDate: '' }
const PAGE_SIZE = 8

export function OrdersList() {
  const { profile } = useAuth()
  const isOwner = profile?.role === 'owner'
  const isEmployee = profile?.role === 'employee'
  const isStaff = isOwner || isEmployee
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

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
    queryKey: ['orders', isStaff ? 'all' : 'mine', activeFilters, currentPage],
    queryFn: () =>
      listOrders({
        data: {
          ...activeFilters,
          page: currentPage,
          pageSize: PAGE_SIZE,
        },
      }),
    placeholderData: (previousData) => previousData,
  })

  const orders = ordersQuery.data?.items ?? []
  const totalOrders = ordersQuery.data?.total ?? 0
  const hasActiveFilter =
    Boolean(filters.status) ||
    Boolean(debouncedSearch) ||
    Boolean(filters.fromDate) ||
    Boolean(filters.toDate)

  const totalPages = Math.max(1, Math.ceil(totalOrders / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)

  const setFilter = (key) => (valueOrEvent) => {
    setCurrentPage(1)
    const value = typeof valueOrEvent === 'string' ? valueOrEvent : valueOrEvent.target.value
    setFilters((current) => ({ ...current, [key]: value }))
  }

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS)
    setDebouncedSearch('')
    setCurrentPage(1)
  }

  return (
    <>
      <PageHeader
        title={isOwner ? 'Semua Pesanan' : isStaff ? 'Daftar pesanan' : 'Pesanan saya'}
        subtitle={
          isOwner
            ? 'Pantau dan telusuri seluruh pesanan dari pelanggan dan karyawan.'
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
        <Card className="mb-6 p-4 sm:p-5">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 border-b border-line pb-4 md:flex-row md:items-end">
              <SearchBar
                value={filters.search}
                onChange={setFilter('search')}
                placeholder="Cari nomor pesanan, nama, atau telepon..."
                className="md:max-w-none md:flex-1"
              />
              <div className="flex items-center justify-between gap-3 md:pb-0.5">
                <span className="text-xs text-muted">
                  {hasActiveFilter ? 'Filter aktif' : 'Gunakan filter untuk mempersempit hasil'}
                </span>
                {hasActiveFilter ? (
                  <Button variant="ghost" icon={X} onClick={resetFilters} className="shrink-0">
                    Reset filter
                  </Button>
                ) : null}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Status pengerjaan" htmlFor="filter-status">
                <StatusFilter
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
                <DateFilter id="filter-from" value={filters.fromDate} onChange={setFilter('fromDate')} />
              </Field>
              <Field label="Sampai tanggal" htmlFor="filter-to">
                <DateFilter id="filter-to" value={filters.toDate} onChange={setFilter('toDate')} />
              </Field>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="mb-3 flex items-center justify-between gap-3">
        <p aria-live="polite" aria-busy={ordersQuery.isFetching || undefined} className="text-sm font-semibold text-muted">
          {ordersQuery.isLoading
            ? 'Memuat...'
            : ordersQuery.isFetching
              ? `${totalOrders} pesanan · Memperbarui...`
              : `${totalOrders} pesanan`}
        </p>
        {!ordersQuery.isLoading && totalOrders > 0 ? (
          <p className="text-sm tabular-nums text-muted">
            Hal. {safePage} / {totalPages}
          </p>
        ) : null}
      </div>

      {ordersQuery.isLoading ? (
        <LoadingState label="Memuat daftar pesanan..." />
      ) : ordersQuery.isError ? (
        <ErrorState message="Gagal memuat daftar pesanan." onRetry={() => ordersQuery.refetch()} />
      ) : totalOrders === 0 ? (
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
              <Button variant="secondary" onClick={resetFilters}>Reset filter</Button>
            ) : isEmployee ? (
              <ButtonLink to="/app/orders/new" icon={Plus}>Buat pesanan</ButtonLink>
            ) : null
          }
        />
      ) : (
        <div className={ordersQuery.isFetching ? 'opacity-60 transition-opacity' : undefined} aria-busy={ordersQuery.isFetching || undefined}>
          {isOwner ? (
            <OwnerOrdersView orders={orders} />
          ) : isEmployee ? (
            <OrdersDataView orders={orders} showCustomer />
          ) : (
            <div className="space-y-3">
              {orders.map((order) => <OrderCard key={order.id} order={order} showCustomer={false} />)}
            </div>
          )}
        </div>
      )}

      {!ordersQuery.isLoading && !ordersQuery.isError && totalOrders > PAGE_SIZE ? (
        <Pagination
          page={safePage}
          totalPages={totalPages}
          loading={ordersQuery.isFetching}
          onPrevious={() => setCurrentPage((page) => Math.max(1, page - 1))}
          onNext={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
        />
      ) : null}
    </>
  )
}

function OwnerOrdersView({ orders }) {
  const inProgress = orders.filter((order) => order.status !== 'completed')
  const completed = orders.filter((order) => order.status === 'completed')

  return (
    <div className="space-y-8">
      <section aria-labelledby="owner-orders-in-progress">
        <SectionTitle>
          <span id="owner-orders-in-progress">Diproses</span>
        </SectionTitle>
        {inProgress.length > 0 ? (
          <OrdersDataView orders={inProgress} showCustomer />
        ) : (
          <p className="rounded-lg border border-line bg-canvas p-4 text-center text-sm text-muted">
            Tidak ada pesanan yang sedang diproses.
          </p>
        )}
      </section>

      <section aria-labelledby="owner-orders-completed">
        <SectionTitle>
          <span id="owner-orders-completed">Selesai</span>
        </SectionTitle>
        {completed.length > 0 ? (
          <OrdersDataView orders={completed} showCustomer />
        ) : (
          <p className="rounded-lg border border-line bg-canvas p-4 text-center text-sm text-muted">
            Belum ada pesanan selesai.
          </p>
        )}
      </section>
    </div>
  )
}

function OrdersDataView({ orders, showCustomer }) {
  return (
    <Card className="overflow-hidden">
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[760px] text-left">
          <thead className="border-b border-line bg-surface-subtle">
            <tr>
              <TableHeader>Nomor pesanan</TableHeader>
              <TableHeader>Pelanggan</TableHeader>
              <TableHeader>Tanggal dibuat</TableHeader>
              <TableHeader>Estimasi selesai</TableHeader>
              <TableHeader>Status</TableHeader>
              <TableHeader>Pembayaran</TableHeader>
              <TableHeader align="right">Total</TableHeader>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.map((order) => (
              <OrderTableRow key={order.id} order={order} showCustomer={showCustomer} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-line lg:hidden">
        {orders.map((order) => <OrderMobileCard key={order.id} order={order} showCustomer={showCustomer} />)}
      </div>
    </Card>
  )
}

function TableHeader({ children, align = 'left' }) {
  return (
    <th scope="col" className={`whitespace-nowrap px-4 py-3 ${align === 'right' ? 'text-right' : 'text-left'} text-xs font-bold uppercase tracking-wide text-muted`}>
      {children}
    </th>
  )
}

function OrderTableRow({ order, showCustomer }) {
  return (
    <tr className="transition-colors hover:bg-canvas">
      <td className="px-4 py-4">
        <Link to="/app/orders/$orderId" params={{ orderId: order.id }} className="font-mono text-xs font-semibold text-brand hover:underline">
          {order.orderCode}
        </Link>
      </td>
      <td className="px-4 py-4 text-sm font-semibold text-ink">{showCustomer ? order.customerName ?? 'Pelanggan' : 'Pesanan saya'}</td>
      <td className="whitespace-nowrap px-4 py-4 text-sm text-muted">{formatDateTime(order.receivedAt)}</td>
      <td className="whitespace-nowrap px-4 py-4 text-sm text-muted">{formatOptionalDate(order.estimatedCompletedAt)}</td>
      <td className="whitespace-nowrap px-4 py-4"><StatusBadge status={order.status} size="compact" /></td>
      <td className="whitespace-nowrap px-4 py-4"><PaymentBadge status={order.paymentStatus} size="compact" /></td>
      <td className="whitespace-nowrap px-4 py-4 text-right text-sm font-semibold tabular-nums text-ink">{formatRupiah(order.totalAmount)}</td>
    </tr>
  )
}

function OrderMobileCard({ order, showCustomer }) {
  return (
    <Link to="/app/orders/$orderId" params={{ orderId: order.id }} className="block p-5 transition-colors hover:bg-canvas active:bg-surface-subtle">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-xs font-semibold text-ink">{order.orderCode}</span>
        <StatusBadge status={order.status} size="compact" />
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-ink">{showCustomer ? order.customerName ?? 'Pelanggan' : 'Pesanan saya'}</h2>
          <p className="mt-1 text-xs text-muted">Dibuat {formatDateTime(order.receivedAt)}</p>
        </div>
        <span className="shrink-0 text-base font-bold tabular-nums text-ink">{formatRupiah(order.totalAmount)}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <span className="text-xs text-muted">Estimasi {formatOptionalDate(order.estimatedCompletedAt)}</span>
        <PaymentBadge status={order.paymentStatus} size="compact" />
      </div>
    </Link>
  )
}

function OrderCard({ order, showCustomer }) {
  return <Card className="p-4"><OrderMobileCard order={order} showCustomer={showCustomer} /></Card>
}

function Pagination({ page, totalPages, loading, onPrevious, onNext }) {
  return (
    <footer className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm tabular-nums text-muted">Halaman {page} dari {totalPages}</span>
      <div className="flex gap-2">
        <Button variant="secondary" loading={loading} disabled={page <= 1} onClick={onPrevious}>Sebelumnya</Button>
        <Button variant="secondary" loading={loading} disabled={page >= totalPages} onClick={onNext}>Berikutnya</Button>
      </div>
    </footer>
  )
}

function formatOptionalDate(value) {
  return value ? formatDate(value) : 'Belum ditentukan'
}

function StatusFilter({ id, value, onChange, placeholder, options }) {
  return (
    <FilterPopover id={id} label={value ? options.find((option) => option.value === value)?.label : placeholder}>
      {({ close }) => (
        <div role="menu" aria-labelledby={id} className="p-1">
          <button type="button" role="menuitemradio" aria-checked={!value} onClick={() => { onChange({ target: { value: '' } }); close() }} className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-sm text-ink hover:bg-canvas">
            Semua status
            {!value ? <Check aria-hidden="true" className="size-4 text-brand" /> : null}
          </button>
          {options.map((option) => (
            <button key={option.value} type="button" role="menuitemradio" aria-checked={value === option.value} onClick={() => { onChange({ target: { value: option.value } }); close() }} className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-sm text-ink hover:bg-canvas">
              {option.label}
              {value === option.value ? <Check aria-hidden="true" className="size-4 text-brand" /> : null}
            </button>
          ))}
        </div>
      )}
    </FilterPopover>
  )
}

function DateFilter({ id, value, onChange }) {
  const selectedDate = value ? new Date(`${value}T00:00:00`) : null
  const selectedLabel = selectedDate
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(selectedDate)
    : 'Pilih tanggal'

  return (
    <FilterPopover id={id} label={selectedLabel} align="right" fitContent>
      {({ close }) => <Calendar value={value} onChange={(nextValue) => { onChange({ target: { value: nextValue } }); close() }} onClear={() => { onChange({ target: { value: '' } }); close() }} />}
    </FilterPopover>
  )
}

function FilterPopover({ id, label, children, align = 'left', fitContent = false }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const close = () => setOpen(false)

  useEffect(() => {
    if (!open) return undefined
    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) close()
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button id={id} type="button" aria-haspopup={fitContent ? 'dialog' : 'menu'} aria-expanded={open} onClick={() => setOpen((current) => !current)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border border-control bg-surface-subtle px-3 text-left text-sm text-ink transition-[border-color,box-shadow] hover:border-brand focus:border-brand focus:ring-3 focus:ring-brand/20">
        <span className={label.startsWith('Pilih') || label === 'Semua status' ? 'text-muted' : 'text-ink'}>{label}</span>
        <ChevronDown aria-hidden="true" className={`size-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <div role={fitContent ? 'dialog' : 'menu'} className={`absolute top-full z-30 mt-2 ${fitContent ? 'w-auto min-w-0' : 'w-full min-w-56'} rounded-xl border border-line bg-surface p-1.5 shadow-overlay ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {children({ close })}
        </div>
      ) : null}
    </div>
  )
}

function Calendar({ value, onChange, onClear }) {
  const [viewDate, setViewDate] = useState(() => value ? new Date(`${value}T00:00:00`) : new Date())
  const monthStart = startOfMonth(viewDate)
  const days = eachDayOfInterval({ start: startOfWeek(monthStart), end: endOfWeek(endOfMonth(viewDate)) })
  const weekdays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

  return (
    <div className="w-72 p-1">
      <div className="flex items-center justify-between gap-2 px-1 pb-3">
        <button type="button" aria-label="Bulan sebelumnya" onClick={() => setViewDate((date) => subMonths(date, 1))} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink">
          <ChevronLeft aria-hidden="true" className="size-4" />
        </button>
        <p className="text-sm font-bold capitalize text-ink">{new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(viewDate)}</p>
        <button type="button" aria-label="Bulan berikutnya" onClick={() => setViewDate((date) => addMonths(date, 1))} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink">
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((day) => <span key={day} className="py-1 text-[11px] font-semibold text-muted">{day}</span>)}
        {days.map((day) => {
          const dayValue = formatCalendarDate(day, 'yyyy-MM-dd')
          const selected = value === dayValue
          return (
            <button key={dayValue} type="button" aria-label={new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' }).format(day)} aria-pressed={selected} onClick={() => onChange(dayValue)} className={`grid size-9 place-items-center rounded-lg text-xs transition-colors ${!isSameMonth(day, monthStart) ? 'text-muted' : 'text-ink'} ${selected ? 'bg-brand font-bold text-white' : 'hover:bg-brand-container hover:text-brand-on-container'} ${isSameDay(day, new Date()) && !selected ? 'ring-1 ring-brand' : ''}`}>
              {formatCalendarDate(day, 'd')}
            </button>
          )
        })}
      </div>
      <button type="button" onClick={onClear} className="mt-3 min-h-11 w-full rounded-lg border border-line text-sm font-semibold text-muted hover:bg-canvas hover:text-ink">
        Hapus tanggal
      </button>
    </div>
  )
}

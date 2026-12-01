import { useState } from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from '@tanstack/react-router'
import { CheckCircle2, CreditCard, Plus, Save, Trash2, Truck } from 'lucide-react'

import {
  getOrder,
  listCustomers,
  listServices,
  recordPayment,
  updateOrderDetails,
  updateOrderStatus,
} from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
} from '@/lib/constants'
import { formatDateTime, toDateInputValue } from '@/lib/format'
import { formatRupiah } from '@/lib/money'
import { useToast } from '@/lib/toast-context'
import { errorMessage } from '@/lib/error-message'
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  KeyValue,
  LoadingState,
  Modal,
  PageHeader,
  PaymentBadge,
  PaymentMethodLabel,
  SectionTitle,
  SegmentedTabs,
  Select,
  StatusBadge,
  StatusSteps,
  Textarea,
  Timeline,
} from '@/components/ui'

export function OrderDetail({ orderId }) {
  const { profile } = useAuth()
  const isOwner = profile?.role === 'owner'
  const canEdit = profile?.role === 'employee'
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [tab, setTab] = useState('detail')

  const orderQuery = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => getOrder({ data: { id: orderId } }),
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['order', orderId] })
    queryClient.invalidateQueries({ queryKey: ['orders'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const statusMutation = useMutation({
    mutationFn: (status) => updateOrderStatus({ data: { orderId, status } }),
    onSuccess: () => {
      refresh()
      toast.success('Status pesanan diperbarui')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  if (orderQuery.isLoading) {
    return <LoadingState label="Memuat detail pesanan…" cards={2} />
  }

  if (orderQuery.isError) {
    return (
      <>
        <PageHeader title="Detail pesanan" showBack onBack={() => navigate({ to: '/app/orders' })} />
        <ErrorState message="Gagal memuat pesanan." onRetry={() => orderQuery.refetch()} />
      </>
    )
  }

  const order = orderQuery.data
  const nextStatus = ORDER_STATUSES[ORDER_STATUSES.indexOf(order.status) + 1]

  return (
    <>
      <PageHeader
        title={order.orderCode}
        subtitle={`Diterima ${formatDateTime(order.receivedAt)}`}
        showBack
        onBack={() => navigate({ to: '/app/orders' })}
        action={
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={order.status} />
            <PaymentBadge status={order.paymentSummary.status} />
          </div>
        }
      />

      <Card className="mb-6 p-4 sm:p-5">
        <StatusSteps current={order.status} />
        {canEdit && nextStatus ? (
          <div className="mt-5 border-t border-line pt-4">
            <Button
              icon={Truck}
              loading={statusMutation.isPending}
              onClick={() => statusMutation.mutate(nextStatus)}
            >
              Lanjut ke {ORDER_STATUS_LABELS[nextStatus]}
            </Button>
            <p className="mt-2 text-sm text-muted">
              Status hanya bisa maju satu langkah. Setiap perubahan tercatat di riwayat.
            </p>
          </div>
        ) : null}
      </Card>

      {canEdit ? (
        <>
          <SegmentedTabs
            label="Bagian detail pesanan"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'detail', label: 'Detail' },
              { value: 'status', label: 'Riwayat' },
              { value: 'payment', label: 'Pembayaran' },
            ]}
          />
          <div className="mt-6">
            {tab === 'detail' ? (
              <StaffDetailTab
                key={`${order.id}-${order.updatedAt}`}
                order={order}
                refresh={refresh}
              />
            ) : tab === 'status' ? (
              <HistoryTab order={order} />
            ) : (
              <PaymentTab order={order} refresh={refresh} isStaff />
            )}
          </div>
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <ReadOnlyDetail order={order} showStaffInfo={isOwner} />
          <div className="space-y-6">
            <HistoryTab order={order} />
            <PaymentTab order={order} isStaff={false} />
          </div>
        </div>
      )}
    </>
  )
}

/* -------------------------------------------------------------------------- */
/* Ringkasan & riwayat                                                        */
/* -------------------------------------------------------------------------- */

function ReadOnlyDetail({ order, showStaffInfo = false }) {
  return (
    <Card className="p-5">
      <SectionTitle>Rincian pesanan</SectionTitle>
      <dl>
        <KeyValue label="Kode pesanan" value={order.orderCode} />
        {showStaffInfo ? <KeyValue label="Pelanggan" value={order.customerName ?? 'Belum diisi'} /> : null}
        {showStaffInfo ? <KeyValue label="Karyawan" value={order.employeeName ?? 'Belum diisi'} /> : null}
        <KeyValue label="Diterima" value={formatDateTime(order.receivedAt)} />
        <KeyValue label="Estimasi selesai" value={formatDateTime(order.estimatedCompletedAt)} />
        <KeyValue label="Selesai" value={formatDateTime(order.completedAt)} />
        {order.notes ? <KeyValue label="Catatan" value={order.notes} /> : null}
      </dl>
      <div className="mt-4 border-t border-line pt-4">
        <p className="mb-2 font-bold text-ink">Layanan</p>
        <ul className="divide-y divide-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <p className="font-semibold text-ink">{item.serviceName}</p>
                <p className="text-sm text-muted">
                  {item.quantity} {item.unit} × {formatRupiah(item.unitPrice)}
                </p>
              </div>
              <p className="font-bold text-ink">{formatRupiah(item.lineTotal)}</p>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

function HistoryTab({ order }) {
  const items = order.statusHistory.map((entry) => ({
    status: entry.status,
    label: ORDER_STATUS_LABELS[entry.status] ?? entry.status,
    time: entry.changed_at,
    note: entry.note,
    done: true,
  }))

  return (
    <Card className="p-5">
      <SectionTitle>Riwayat status</SectionTitle>
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Belum ada riwayat status.</p>
      ) : (
        <Timeline items={items} />
      )}
    </Card>
  )
}

/* -------------------------------------------------------------------------- */
/* Detail staff (editable)                                                    */
/* -------------------------------------------------------------------------- */

function StaffDetailTab({ order, refresh }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const { data: customers } = useQuery({
    queryKey: ['customers'],
    queryFn: () => listCustomers(),
    enabled: order.status !== 'completed',
  })
  const { data: services } = useQuery({
    queryKey: ['services'],
    queryFn: () => listServices(),
    enabled: order.status !== 'completed',
  })

  const [form, setForm] = useState(() => ({
    customerId: order.customerId,
    estimatedCompletedAt: toDateInputValue(order.estimatedCompletedAt),
    notes: order.notes ?? '',
    items: order.items.map((item) => ({
      serviceId: item.serviceId,
      serviceName: item.serviceName,
      unit: item.unit,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  }))
  const [newServiceId, setNewServiceId] = useState('')
  const [newQuantity, setNewQuantity] = useState('')

  const updateMutation = useMutation({
    mutationFn: (payload) => updateOrderDetails({ data: payload }),
    onSuccess: () => {
      refresh()
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      toast.success('Detail pesanan disimpan')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const locked = order.status === 'completed'
  const addItem = () => {
    const service = services?.find((item) => item.id === newServiceId)
    const quantity = Number(newQuantity)
    if (!service || !Number.isFinite(quantity) || quantity <= 0) {
      toast.error('Pilih layanan dan masukkan jumlah yang benar')
      return
    }
    setForm((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          serviceId: service.id,
          serviceName: service.name,
          unit: service.unit,
          quantity,
          unitPrice: service.price,
        },
      ],
    }))
    setNewServiceId('')
    setNewQuantity('')
  }

  const changeQuantity = (index, value) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, quantity: Number(value) } : item,
      ),
    }))
  }

  const removeItem = (index) => {
    setForm((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  const total = form.items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0,
  )

  const save = () => {
    if (form.items.length === 0) {
      toast.error('Pesanan harus memiliki minimal satu layanan')
      return
    }
    if (form.items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      toast.error('Jumlah setiap layanan harus lebih dari nol')
      return
    }
    updateMutation.mutate({
      orderId: order.id,
      customerId: form.customerId,
      estimatedCompletedAt: form.estimatedCompletedAt
        ? new Date(form.estimatedCompletedAt).toISOString()
        : null,
      notes: form.notes,
      items: form.items.map((item) => ({
        serviceId: item.serviceId,
        quantity: item.quantity,
      })),
    })
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="p-5 lg:col-span-2">
        <SectionTitle>Informasi pesanan</SectionTitle>
        {locked ? (
          <p className="mb-4 rounded-lg bg-success/10 p-3 text-sm font-semibold text-success">
            Pesanan sudah selesai. Detail tidak dapat diubah.
          </p>
        ) : null}
        <div className="space-y-4">
          <Field label="Pelanggan" htmlFor="edit-customer">
            <Select
              id="edit-customer"
              value={form.customerId}
              disabled={locked}
              onChange={(event) =>
                setForm((current) => ({ ...current, customerId: event.target.value }))
              }
              options={(customers ?? []).map((customer) => ({
                value: customer.id,
                label: `${customer.full_name}${customer.phone ? ` · ${customer.phone}` : ''}`,
              }))}
            />
          </Field>
          <Field label="Estimasi selesai" htmlFor="edit-estimate" hint="Opsional">
            <Input
              id="edit-estimate"
              type="datetime-local"
              value={form.estimatedCompletedAt}
              disabled={locked}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  estimatedCompletedAt: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Catatan" htmlFor="edit-notes" hint="Opsional">
            <Textarea
              id="edit-notes"
              value={form.notes}
              disabled={locked}
              onChange={(event) =>
                setForm((current) => ({ ...current, notes: event.target.value }))
              }
              placeholder="Catatan khusus untuk pesanan ini"
            />
          </Field>
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <SectionTitle>Layanan</SectionTitle>
          <div className="space-y-3">
            {form.items.map((item, index) => (
              <div key={`${item.serviceId}-${index}`} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{item.serviceName}</p>
                  <p className="text-sm text-muted">
                    {formatRupiah(item.unitPrice)} / {item.unit}
                  </p>
                </div>
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={item.quantity}
                  disabled={locked}
                  aria-label={`Jumlah ${item.serviceName}`}
                  onChange={(event) => changeQuantity(index, event.target.value)}
                  className="sm:w-28"
                />
                <p className="w-28 text-right font-bold text-ink">
                  {formatRupiah(item.quantity * item.unitPrice)}
                </p>
                {!locked ? (
                  <Button
                    variant="ghost"
                    icon={Trash2}
                    aria-label={`Hapus ${item.serviceName}`}
                    onClick={() => removeItem(index)}
                  />
                ) : null}
              </div>
            ))}
          </div>

          {!locked ? (
            <div className="mt-4 flex flex-col gap-2 rounded-lg border border-line bg-canvas p-3 sm:flex-row">
              <Select
                aria-label="Tambah layanan"
                value={newServiceId}
                onChange={(event) => setNewServiceId(event.target.value)}
                placeholder="Pilih layanan"
                options={(services ?? []).map((service) => ({
                  value: service.id,
                  label: `${service.name} · ${formatRupiah(service.price)}/${service.unit}`,
                }))}
                className="flex-1"
              />
              <Input
                type="number"
                min="0.01"
                step="0.01"
                value={newQuantity}
                onChange={(event) => setNewQuantity(event.target.value)}
                placeholder="Jumlah"
                aria-label="Jumlah layanan baru"
                className="sm:w-28"
              />
              <Button variant="secondary" icon={Plus} onClick={addItem}>
                Tambah
              </Button>
            </div>
          ) : null}
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <SectionTitle>Ringkasan</SectionTitle>
          <dl>
            <KeyValue label="Jumlah layanan" value={form.items.length} />
            <KeyValue label="Total pesanan" value={formatRupiah(total)} strong />
          </dl>
          {!locked ? (
            <Button
              className="mt-4"
              fullWidth
              icon={Save}
              loading={updateMutation.isPending}
              onClick={save}
            >
              Simpan perubahan
            </Button>
          ) : null}
        </Card>

        <Card className="p-5">
          <SectionTitle>Informasi lainnya</SectionTitle>
          <dl>
            <KeyValue label="Diterima" value={formatDateTime(order.receivedAt)} />
            <KeyValue label="Karyawan" value={order.employeeName ?? 'Belum diisi'} />
            <KeyValue label="Terakhir diubah" value={formatDateTime(order.updatedAt)} />
          </dl>
        </Card>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Pembayaran                                                                 */
/* -------------------------------------------------------------------------- */

function PaymentTab({ order, refresh, isStaff }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ amount: '', paymentMethod: 'cash', referenceNo: '', notes: '' })
  const queryClient = useQueryClient()

  const paymentMutation = useMutation({
    mutationFn: (payload) => recordPayment({ data: payload }),
    onSuccess: () => {
      refresh()
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      setOpen(false)
      setForm({ amount: '', paymentMethod: 'cash', referenceNo: '', notes: '' })
      toast.success('Pembayaran tercatat')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const summary = order.paymentSummary

  const submit = () => {
    const amount = Number(form.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Masukkan nominal pembayaran yang benar')
      return
    }
    paymentMutation.mutate({
      orderId: order.id,
      amount,
      paymentMethod: form.paymentMethod,
      referenceNo: form.referenceNo || null,
      notes: form.notes || null,
    })
  }

  return (
    <Card className="p-5">
      <SectionTitle
        action={<PaymentBadge status={summary.status} />}
      >
        Pembayaran
      </SectionTitle>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg bg-canvas p-3">
          <p className="text-sm text-muted">Total tagihan</p>
          <p className="mt-1 text-lg font-bold text-ink">{formatRupiah(summary.totalAmount)}</p>
        </div>
        <div className="rounded-lg bg-canvas p-3">
          <p className="text-sm text-muted">Sudah dibayar</p>
          <p className="mt-1 text-lg font-bold text-success">{formatRupiah(summary.paidAmount)}</p>
        </div>
        <div className="rounded-lg bg-canvas p-3">
          <p className="text-sm text-muted">Sisa tagihan</p>
          <p className="mt-1 text-lg font-bold text-warning">{formatRupiah(summary.remaining)}</p>
        </div>
      </div>

      <div className="mt-5">
        <p className="mb-2 font-bold text-ink">Riwayat pembayaran</p>
        {order.payments.length === 0 ? (
          <p className="rounded-lg border border-line bg-canvas p-4 text-center text-sm text-muted">
            Belum ada pembayaran.
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {order.payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div>
                  <p className="font-bold text-ink">{formatRupiah(payment.amount)}</p>
                  <p className="text-sm text-muted">
                    <PaymentMethodLabel method={payment.paymentMethod} /> ·{' '}
                    {formatDateTime(payment.paymentDate)}
                  </p>
                </div>
                {payment.referenceNo ? (
                  <Badge tone="neutral">{payment.referenceNo}</Badge>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      {isStaff && summary.remaining > 0 ? (
        <>
          <Button className="mt-5" icon={CreditCard} onClick={() => setOpen(true)}>
            Catat pembayaran
          </Button>

          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="Catat pembayaran"
            footer={
              <>
                <Button variant="secondary" onClick={() => setOpen(false)}>
                  Batal
                </Button>
                <Button
                  icon={CheckCircle2}
                  loading={paymentMutation.isPending}
                  onClick={submit}
                >
                  Simpan pembayaran
                </Button>
              </>
            }
          >
            <div className="space-y-4">
              <p className="rounded-lg bg-warning/10 p-3 text-sm font-semibold text-warning">
                Sisa tagihan: {formatRupiah(summary.remaining)}
              </p>
              <Field label="Nominal" htmlFor="payment-amount" required>
                <Input
                  id="payment-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  max={summary.remaining}
                  value={form.amount}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, amount: event.target.value }))
                  }
                  placeholder="0"
                />
              </Field>
              <Field label="Metode pembayaran" htmlFor="payment-method" required>
                <Select
                  id="payment-method"
                  value={form.paymentMethod}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, paymentMethod: event.target.value }))
                  }
                  options={PAYMENT_METHODS.map((method) => ({
                    value: method,
                    label: PAYMENT_METHOD_LABELS[method],
                  }))}
                />
              </Field>
              <Field label="Nomor referensi" htmlFor="payment-reference" hint="Opsional">
                <Input
                  id="payment-reference"
                  value={form.referenceNo}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, referenceNo: event.target.value }))
                  }
                  placeholder="Mis. TRX-12345"
                />
              </Field>
              <Field label="Catatan" htmlFor="payment-notes" hint="Opsional">
                <Textarea
                  id="payment-notes"
                  rows={2}
                  value={form.notes}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, notes: event.target.value }))
                  }
                />
              </Field>
            </div>
          </Modal>
        </>
      ) : isStaff ? (
        <p className="mt-5 flex items-center gap-2 text-sm font-semibold text-success">
          <CheckCircle2 aria-hidden="true" className="size-5" />
          Tagihan sudah lunas.
        </p>
      ) : null}
    </Card>
  )
}

export function OrderDetailRoute() {
  const { orderId } = useParams({ from: '/app/orders/$orderId' })
  return <OrderDetail orderId={orderId} />
}

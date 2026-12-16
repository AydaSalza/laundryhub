import { useState } from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CheckCircle2, Plus, Save, Trash2, UserPlus } from 'lucide-react'

import { createOrder, listCustomers, listServices } from '@/lib/api'
import { formatDateTime, fromDateTimeLocalValue } from '@/lib/format'
import { formatRupiah, roundMoney } from '@/lib/money'
import { spring, stepVariants } from '@/lib/motion'
import { useToast } from '@/lib/toast-context'
import { errorMessage } from '@/lib/error-message'
import {
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  KeyValue,
  LoadingState,
  PageHeader,
  SectionTitle,
  Select,
  Textarea,
} from '@/components/ui'

const STEPS = ['Pelanggan', 'Layanan', 'Konfirmasi']

const MODEL2_SUPPORTED_SERVICES = [
  'Bed Cover',
  'Cuci Lipat Kiloan',
  'Cuci Sepatu',
  'Cuci Setrika Kiloan',
  'Express Cuci Setrika (24 Jam)',
  'Gordyn',
  'Jaket',
  'Selimut',
  'Setrika Saja',
  'Sprei, Bantal & Guling',
  'Laundry Express',
  'Laundry Reguler',
]

export function NewOrder() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [customerId, setCustomerId] = useState('')
  const [items, setItems] = useState([])
  const [serviceId, setServiceId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [estimatedCompletedAt, setEstimatedCompletedAt] = useState('')
  const [notes, setNotes] = useState('')
  const [stepError, setStepError] = useState('')

  const customersQuery = useQuery({
    queryKey: ['customers'],
    queryFn: () => listCustomers(),
    enabled: step === 0 || step === 2,
  })
  const servicesQuery = useQuery({
    queryKey: ['services'],
    queryFn: () => listServices(),
  })

  const customers = customersQuery.data ?? []
  const services = servicesQuery.data ?? []

  const mutation = useMutation({
    mutationFn: (payload) => createOrder({ data: payload }),
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Pesanan berhasil dibuat')
      navigate({ to: '/app/orders/$orderId', params: { orderId: order.id } })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const addItem = () => {
    const service = services.find((item) => item.id === serviceId)
    const amount = Number(quantity)
    if (!service || !Number.isFinite(amount) || amount <= 0) {
      setStepError('Pilih layanan dan masukkan jumlah yang lebih besar dari nol.')
      return
    }
    if (amount > 100000) {
      setStepError('Jumlah layanan maksimal 100.000.')
      return
    }
    setItems((current) => {
      const existingIndex = current.findIndex((item) => item.serviceId === service.id)
      if (existingIndex === -1) {
        return [
          ...current,
          {
            serviceId: service.id,
            serviceName: service.name,
            unit: service.unit,
            unitPrice: service.price,
            quantity: roundMoney(amount),
          },
        ]
      }
      return current.map((item, index) =>
        index === existingIndex
          ? { ...item, quantity: roundMoney(item.quantity + amount) }
          : item,
      )
    })
    setServiceId('')
    setQuantity('')
    setStepError('')
  }

  const total = roundMoney(
    items.reduce((sum, item) => sum + roundMoney(item.quantity * item.unitPrice), 0),
  )

  const predictionItems = items.map((item) => ({
    service_name: item.serviceName,
    quantity: item.quantity,
  }))

  const canPredictCompletion =
    items.length > 0 &&
    items.every((item) => MODEL2_SUPPORTED_SERVICES.includes(item.serviceName))

  const completionTimeQuery = useQuery({
    queryKey: ['completion-time', predictionItems],
    enabled: canPredictCompletion,
    retry: false,
    queryFn: async () => {
      const response = await fetch('/api/completion-time', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: predictionItems,
          received_at: new Date().toISOString(),
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result.message || 'Gagal memperkirakan waktu penyelesaian.',
        )
      }

      return result
    },
  })

  const next = () => {
    if (step === 0 && !customerId) {
      setStepError('Pilih pelanggan sebelum melanjutkan.')
      return
    }
    if (step === 1 && (serviceId || quantity)) {
      setStepError('Klik "Tambah" untuk memasukkan layanan yang dipilih, atau kosongkan pilihan.')
      return
    }
    if (step === 1 && items.length === 0) {
      setStepError('Tambahkan minimal satu layanan sebelum melanjutkan.')
      return
    }
    setStepError('')
    setStep((current) => Math.min(current + 1, 2))
  }

  const submit = () => {
    mutation.mutate({
      customerId,
      items: items.map((item) => ({ serviceId: item.serviceId, quantity: item.quantity })),
      estimatedCompletedAt: fromDateTimeLocalValue(estimatedCompletedAt),
      notes: notes || null,
    })
  }

  return (
    <>
      <PageHeader
        title="Buat pesanan"
        subtitle="Catat pesanan walk-in pelanggan."
        showBack
        onBack={() => navigate({ to: '/app/orders' })}
      />

      <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Langkah pembuatan pesanan">
        {STEPS.map((label, index) => (
          <li key={label} className="flex flex-col items-center gap-1 text-center">
            <motion.span
              aria-current={index === step ? 'step' : undefined}
              animate={{ scale: index === step ? 1.08 : 1 }}
              transition={spring}
              className={`grid size-8 place-items-center rounded-full text-sm font-bold ${
                index <= step ? 'bg-brand text-white' : 'bg-canvas text-muted'
              }`}
            >
              {index + 1}
            </motion.span>
            <span className={`text-xs font-semibold ${index <= step ? 'text-ink' : 'text-muted'}`}>
              {label}
            </span>
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <AnimatePresence mode="wait" initial={false}>
          {step === 0 ? (
            <motion.div
              key="customer"
              variants={stepVariants}
              initial="hidden"
              animate="show"
              exit="exit"
            >
            <Card className="p-5">
              <SectionTitle>Pilih pelanggan</SectionTitle>
              {customersQuery.isLoading ? (
                <LoadingState cards={2} />
              ) : customersQuery.isError ? (
                <ErrorState message="Gagal memuat pelanggan." onRetry={() => customersQuery.refetch()} />
              ) : customers.length === 0 ? (
                <EmptyState
                  icon={UserPlus}
                  title="Belum ada pelanggan"
                  description="Buat akun pelanggan lebih dulu sebelum mencatat pesanan."
                  action={
                    <ButtonLink to="/app/customers/new" icon={UserPlus}>
                      Buat akun pelanggan
                    </ButtonLink>
                  }
                />
              ) : (
                <Field label="Pelanggan" htmlFor="order-customer" required error={step === 0 ? stepError : undefined}>
                  <Select
                    id="order-customer"
                    value={customerId}
                    onChange={(event) => {
                      setCustomerId(event.target.value)
                      setStepError('')
                    }}
                    placeholder="Pilih pelanggan"
                    options={customers.map((customer) => ({
                      value: customer.id,
                      label: `${customer.full_name}${customer.phone ? ` · ${customer.phone}` : ''}`,
                    }))}
                  />
                </Field>
              )}
              <div className="mt-5 border-t border-line pt-4">
                <Link
                  to="/app/customers/new"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-brand hover:bg-brand-container hover:text-brand-on-container"
                >
                  <UserPlus aria-hidden="true" className="size-5" />
                  Pelanggan belum punya akun? Buat di sini
                </Link>
              </div>
            </Card>
            </motion.div>
          ) : null}

          {step === 1 ? (
            <motion.div
              key="services"
              variants={stepVariants}
              initial="hidden"
              animate="show"
              exit="exit"
            >
            <Card className="p-5">
              <SectionTitle>Tambah layanan</SectionTitle>
              {servicesQuery.isLoading ? (
                <LoadingState cards={2} />
              ) : servicesQuery.isError ? (
                <ErrorState message="Gagal memuat layanan." onRetry={() => servicesQuery.refetch()} />
              ) : services.length === 0 ? (
                <EmptyState title="Belum ada layanan" description="Hubungi owner untuk menambah layanan." />
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <Field label="Layanan" htmlFor="order-service">
                      <Select
                        id="order-service"
                        value={serviceId}
                        onChange={(event) => {
                          setServiceId(event.target.value)
                          setStepError('')
                        }}
                        placeholder="Pilih layanan"
                        options={services.map((service) => ({
                          value: service.id,
                          label: `${service.name} · ${formatRupiah(service.price)}/${service.unit}`,
                        }))}
                      />
                    </Field>
                  </div>
                  <div className="sm:w-28">
                    <Field label="Jumlah" htmlFor="order-quantity">
                      <Input
                        id="order-quantity"
                        type="number"
                        min="0.01"
                        max="100000"
                        step="0.01"
                        value={quantity}
                        onChange={(event) => {
                          setQuantity(event.target.value)
                          setStepError('')
                        }}
                        placeholder="0"
                      />
                    </Field>
                  </div>
                  <Button variant="secondary" icon={Plus} onClick={addItem}>
                    Tambah
                  </Button>
                </div>
              )}

              <div className="mt-5">
                {items.length === 0 ? (
                  <p className="rounded-lg border border-line bg-canvas p-4 text-center text-sm text-muted">
                    Belum ada layanan ditambahkan.
                  </p>
                ) : (
                  <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
                    <AnimatePresence initial={false}>
                    {items.map((item, index) => (
                      <motion.li
                        key={item.serviceId}
                        layout
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0 }}
                        transition={{ duration: 0.18 }}
                        className="flex flex-wrap items-center justify-between gap-2 p-3"
                      >
                        <div>
                          <p className="font-semibold text-ink">{item.serviceName}</p>
                          <p className="text-sm text-muted">
                            {item.quantity} {item.unit} × {formatRupiah(item.unitPrice)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-ink">{formatRupiah(roundMoney(item.quantity * item.unitPrice))}</p>
                          <Button
                            variant="ghost"
                            icon={Trash2}
                            aria-label={`Hapus ${item.serviceName}`}
                            onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                          />
                        </div>
                      </motion.li>
                    ))}
                    </AnimatePresence>
                  </ul>
                )}
                {stepError ? <p role="alert" className="mt-2 text-sm font-medium text-danger">{stepError}</p> : null}
              </div>

              <div className="mt-5 space-y-4 border-t border-line pt-5">
                <Field label="Estimasi selesai" htmlFor="new-estimate" hint="Opsional">
                  <Input
                    id="new-estimate"
                    type="datetime-local"
                    value={estimatedCompletedAt}
                    onChange={(event) => setEstimatedCompletedAt(event.target.value)}
                  />
                </Field>
                {items.length > 0 ? (
                  <div className="rounded-lg border border-line bg-canvas p-4">
                    <p className="font-semibold text-ink">
                      Perkiraan waktu penyelesaian
                    </p>

                    {canPredictCompletion ? (
                      completionTimeQuery.isLoading ? (
                        <p className="mt-2 text-sm text-muted">
                          Sedang menghitung perkiraan...
                        </p>
                      ) : completionTimeQuery.isError ? (
                        <p role="alert" className="mt-2 text-sm text-danger">
                          {completionTimeQuery.error.message}
                        </p>
                      ) : completionTimeQuery.data?.out_of_range ? (
                        <div className="mt-2">
                          <p className="text-sm font-semibold text-danger">
                            Jumlah di luar data, perkiraan tidak tersedia.
                          </p>
                          {completionTimeQuery.data.warnings?.map((warning) => (
                            <p key={warning} className="mt-1 text-xs text-danger">
                              {warning}
                            </p>
                          ))}
                          <p className="mt-2 text-xs text-muted">
                            Konfirmasi estimasi waktu ke pemilik laundry.
                          </p>
                        </div>
                      ) : completionTimeQuery.data ? (
                        <div className="mt-2">
                          <p className="text-2xl font-bold text-brand">
                            Sekitar{' '}
                            {Math.round(
                              completionTimeQuery.data.predicted_hours,
                            ).toLocaleString('id-ID')}{' '}
                            jam
                          </p>
                          <p className="text-sm text-muted">
                            Kemungkinan besar antara{' '}
                            {Math.round(
                              completionTimeQuery.data.range_80_hours[0],
                            ).toLocaleString('id-ID')}{' '}
                            dan{' '}
                            {Math.round(
                              completionTimeQuery.data.range_80_hours[1],
                            ).toLocaleString('id-ID')}{' '}
                            jam (sekitar{' '}
                            {completionTimeQuery.data.predicted_days.toLocaleString(
                              'id-ID',
                              { maximumFractionDigits: 1 },
                            )}{' '}
                            hari)
                          </p>
                          {completionTimeQuery.data.warnings?.map((warning) => (
                            <p key={warning} className="mt-2 text-xs font-medium text-danger">
                              {warning}
                            </p>
                          ))}
                          {completionTimeQuery.data.items?.some((item) => item.capacity_extra_hours > 0) ? (
                            <p className="mt-2 text-xs text-muted">
                              Termasuk tambahan waktu untuk jumlah besar (asumsi kapasitas).
                            </p>
                          ) : null}
                          {completionTimeQuery.data.validated_by_data === false ? (
                            <div className="mt-3 rounded-md border border-danger/40 bg-danger/5 p-3 text-xs text-danger">
                              <p className="font-semibold">
                                Pesanan lebih dari satu layanan
                                {(() => {
                                  const longestItem = [...(completionTimeQuery.data.items ?? [])].sort(
                                    (a, b) => b.predicted_hours - a.predicted_hours,
                                  )[0]
                                  return longestItem
                                    ? ` (layanan terlama: ${longestItem.service_name})`
                                    : ''
                                })()}
                              </p>
                              <p className="mt-1">
                                Perkiraan mengikuti layanan yang paling lama (asumsi: semua item dikerjakan bersamaan dan diserahkan sekaligus). Jika dikerjakan bergantian, waktu bisa lebih lama.
                              </p>
                            </div>
                          ) : null}
                          <p className="mt-2 text-xs text-muted">
                            Perkiraan berdasarkan data simulasi, bukan jaminan
                            waktu penyelesaian.
                          </p>
                        </div>
                      ) : null
                    ) : (
                      <p className="mt-2 text-sm text-muted">
                        Salah satu layanan belum didukung oleh model perkiraan.
                      </p>
                    )}
                  </div>
                ) : null}
                <Field label="Catatan" htmlFor="new-notes" hint="Opsional">
                  <Textarea
                    id="new-notes"
                    rows={3}
                    maxLength={1000}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Misal: jangan gunakan pelembut"
                  />
                </Field>
              </div>
            </Card>
            </motion.div>
          ) : null}

          {step === 2 ? (
            <motion.div
              key="confirmation"
              variants={stepVariants}
              initial="hidden"
              animate="show"
              exit="exit"
            >
            <Card className="p-5">
              <SectionTitle>Periksa pesanan</SectionTitle>
              <dl>
                <KeyValue
                  label="Pelanggan"
                  value={customers.find((customer) => customer.id === customerId)?.full_name ?? 'Belum dipilih'}
                />
                <KeyValue label="Jumlah layanan" value={items.length} />
                <KeyValue
                  label="Estimasi selesai"
                  value={
                    estimatedCompletedAt
                      ? formatDateTime(fromDateTimeLocalValue(estimatedCompletedAt))
                      : 'Tidak diisi'
                  }
                />
              </dl>
              <div className="mt-4 border-t border-line pt-4">
                <ul className="divide-y divide-line">
                  {items.map((item, index) => (
                    <li key={`${item.serviceId}-${index}`} className="flex items-center justify-between gap-3 py-2">
                      <span className="text-sm text-ink">
                        {item.quantity} {item.unit} · {item.serviceName}
                      </span>
                      <span className="font-semibold text-ink">
                        {formatRupiah(roundMoney(item.quantity * item.unitPrice))}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              {notes ? (
                <p className="mt-4 rounded-lg bg-canvas p-3 text-sm text-muted">Catatan: {notes}</p>
              ) : null}
            </Card>
            </motion.div>
          ) : null}
          </AnimatePresence>

          <div className="flex items-center justify-between gap-3">
            <Button
              variant="secondary"
              icon={ArrowLeft}
              className="flex-1 sm:flex-none"
              disabled={step === 0}
              onClick={() => {
                setStepError('')
                setStep((current) => Math.max(current - 1, 0))
              }}
            >
              Kembali
            </Button>
            {step < 2 ? (
              <Button icon={ArrowRight} className="flex-1 sm:flex-none" onClick={next}>
                Lanjut
              </Button>
            ) : (
              <Button icon={Save} className="flex-1 sm:flex-none" loading={mutation.isPending} onClick={submit}>
                Simpan pesanan
              </Button>
            )}
          </div>
        </div>

        <Card className="h-fit p-5 lg:sticky lg:top-24">
          <SectionTitle>Ringkasan</SectionTitle>
          <dl>
            <KeyValue label="Pelanggan" value={customers.find((c) => c.id === customerId)?.full_name ?? 'Belum dipilih'} />
            <KeyValue label="Layanan" value={items.length} />
            <KeyValue label="Total" value={formatRupiah(total)} strong />
          </dl>
          <p className="mt-4 flex items-start gap-2 rounded-lg bg-brand-container p-3 text-sm text-brand-on-container">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Harga diambil dari data layanan saat pesanan disimpan.
          </p>
        </Card>
      </div>
    </>
  )
}

import { useState } from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Info, Pencil, Plus, Shirt } from 'lucide-react'

import { createService, listAllServices, updateService } from '@/lib/api'
import { SERVICE_UNITS } from '@/lib/constants'
import { formatRupiah } from '@/lib/money'
import { useToast } from '@/lib/toast-context'
import { errorMessage } from '@/lib/error-message'
import { cardVariant, rowVariant, stagger } from '@/lib/motion'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui'

const EMPTY_FORM = { name: '', description: '', unit: 'kg', price: '', isActive: true }

export function ServicesPage() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})

  const servicesQuery = useQuery({ queryKey: ['services', 'all'], queryFn: () => listAllServices() })

  const mutation = useMutation({
    mutationFn: (payload) =>
      payload.id
        ? updateService({ data: payload })
        : createService({ data: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      setEditing(null)
      setErrors({})
      toast.success(editing?.id ? 'Layanan diperbarui' : 'Layanan ditambahkan')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const openCreate = () => {
    setEditing({ isNew: true })
    setForm(EMPTY_FORM)
    setErrors({})
  }

  const openEdit = (service) => {
    setEditing(service)
    setErrors({})
    setForm({
      name: service.name,
      description: service.description ?? '',
      unit: service.unit,
      price: String(service.price),
      isActive: service.isActive,
    })
  }

  const submit = (event) => {
    event.preventDefault()
    const price = Number(form.price)
    const nextErrors = {}
    if (form.name.trim().length < 2) nextErrors.name = 'Nama layanan minimal 2 karakter.'
    if (!Number.isFinite(price) || price <= 0) nextErrors.price = 'Masukkan harga lebih besar dari nol.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      unit: form.unit,
      price,
      isActive: form.isActive,
    }
    if (editing?.id) payload.id = editing.id
    mutation.mutate(payload)
  }

  const services = servicesQuery.data ?? []
  const activeCount = services.filter((service) => service.isActive).length

  return (
    <>
      <PageHeader
        title="Kelola layanan"
        subtitle="Atur daftar layanan, satuan, tarif, dan status untuk transaksi baru."
        action={<Button icon={Plus} onClick={openCreate}>Tambah layanan</Button>}
      />

      {/* Catatan statis ini tidak bergantung pada data, jadi tampil sejak render
          pertama dan tidak ikut tergeser saat daftar selesai dimuat. */}
      <aside className="mb-4 flex items-start gap-3 rounded-xl border border-line bg-surface-subtle p-4 text-sm leading-5 text-muted">
        <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand" />
        <p>Perubahan tarif dan status berlaku untuk pesanan baru. Pesanan yang sudah tercatat tetap menggunakan harga saat transaksi dibuat.</p>
      </aside>

      {servicesQuery.isLoading ? (
        <LoadingState />
      ) : servicesQuery.isError ? (
        <ErrorState message="Gagal memuat layanan." onRetry={() => servicesQuery.refetch()} />
      ) : services.length === 0 ? (
        <EmptyState
          icon={Shirt}
          title="Belum ada layanan"
          description="Tambahkan layanan pertama agar karyawan dapat mulai mencatat pesanan walk-in."
          action={<Button icon={Plus} onClick={openCreate}>Tambah layanan</Button>}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <p className="text-sm font-semibold text-ink">{services.length} layanan</p>
            <p className="text-sm text-muted">
              {activeCount} aktif<span aria-hidden="true"> · </span>{services.length - activeCount} nonaktif
            </p>
          </div>

          <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead className="border-b border-line bg-canvas">
                  <tr>
                    <TableHeader>Nama layanan</TableHeader>
                    <TableHeader>Deskripsi</TableHeader>
                    <TableHeader>Satuan</TableHeader>
                    <TableHeader className="text-right">Harga</TableHeader>
                    <TableHeader>Status</TableHeader>
                    <TableHeader className="text-right">Aksi</TableHeader>
                  </tr>
                </thead>
                <motion.tbody variants={stagger(0.04)} initial="hidden" animate="show" className="divide-y divide-line">
                  {services.map((service) => (
                    <motion.tr key={service.id} variants={rowVariant} className="transition-colors hover:bg-canvas/70">
                      <td className="px-4 py-3.5 font-semibold text-ink">{service.name}</td>
                      <td className="max-w-sm px-4 py-3.5 text-sm text-muted">{service.description || 'Belum ada keterangan layanan.'}</td>
                      <td className="px-4 py-3.5 text-sm text-ink">{service.unit}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-ink">{formatRupiah(service.price)}</td>
                      <td className="px-4 py-3.5"><Badge size="compact" tone={service.isActive ? 'success' : 'neutral'}>{service.isActive ? 'Aktif' : 'Nonaktif'}</Badge></td>
                      <td className="px-4 py-3.5 text-right"><Button variant="ghost" icon={Pencil} onClick={() => openEdit(service)}>Ubah</Button></td>
                    </motion.tr>
                  ))}
                </motion.tbody>
              </table>
            </div>
          </div>

          <motion.ul
            aria-label="Daftar layanan"
            variants={stagger(0.045)}
            initial="hidden"
            animate="show"
            className="grid gap-3 sm:grid-cols-2 md:hidden"
          >
            {services.map((service) => (
              <motion.li key={service.id} variants={cardVariant} whileHover={{ y: -3 }} transition={{ duration: 0.18 }}>
                <Card className="flex h-full flex-col p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-bold text-ink">{service.name}</h2>
                      <p className="mt-1 text-sm leading-5 text-muted">{service.description || 'Belum ada keterangan layanan.'}</p>
                    </div>
                    <Badge size="compact" tone={service.isActive ? 'success' : 'neutral'}>{service.isActive ? 'Aktif' : 'Nonaktif'}</Badge>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3">
                    <div>
                      <p className="text-xs text-muted">Harga per {service.unit}</p>
                      <p className="mt-0.5 text-lg font-bold tabular-nums text-ink">{formatRupiah(service.price)}</p>
                    </div>
                    <Button variant="secondary" icon={Pencil} onClick={() => openEdit(service)}>Ubah</Button>
                  </div>
                </Card>
              </motion.li>
            ))}
          </motion.ul>
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => {
          if (mutation.isPending) return
          setEditing(null)
          setErrors({})
        }}
        dismissible={!mutation.isPending}
        title={editing?.id ? 'Ubah layanan' : 'Tambah layanan'}
        footer={
          <>
            <Button variant="secondary" disabled={mutation.isPending} onClick={() => { setEditing(null); setErrors({}) }}>Batal</Button>
            <Button type="submit" form="service-form" icon={Plus} loading={mutation.isPending}>Simpan</Button>
          </>
        }
      >
        <form id="service-form" onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Nama layanan" htmlFor="service-name" required error={errors.name}>
            <Input
              id="service-name"
              value={form.name}
              onChange={(event) => {
                setForm((current) => ({ ...current, name: event.target.value }))
                setErrors((current) => ({ ...current, name: undefined }))
              }}
              placeholder="Mis. Cuci Setrika Kiloan"
            />
          </Field>
          <Field label="Keterangan" htmlFor="service-description" hint="Opsional">
            <Textarea
              id="service-description"
              rows={2}
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Satuan" htmlFor="service-unit">
              <Select
                id="service-unit"
                value={form.unit}
                onChange={(event) => setForm((current) => ({ ...current, unit: event.target.value }))}
                options={SERVICE_UNITS.map((unit) => ({ value: unit, label: unit }))}
              />
            </Field>
            <Field label="Harga per satuan" htmlFor="service-price" required error={errors.price}>
              <Input
                id="service-price"
                type="number"
                min="0.01"
                step="0.01"
                value={form.price}
                onChange={(event) => {
                  setForm((current) => ({ ...current, price: event.target.value }))
                  setErrors((current) => ({ ...current, price: undefined }))
                }}
                placeholder="0"
              />
            </Field>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))}
              className="size-5 accent-brand"
            />
            Layanan aktif ditampilkan ke pelanggan
          </label>
        </form>
      </Modal>
    </>
  )
}

function TableHeader({ children, className = '' }) {
  return <th scope="col" className={`whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-muted ${className}`}>{children}</th>
}

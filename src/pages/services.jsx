import { useState } from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Shirt } from 'lucide-react'

import { createService, listAllServices, updateService } from '@/lib/api'
import { SERVICE_UNITS } from '@/lib/constants'
import { formatRupiah } from '@/lib/money'
import { useToast } from '@/lib/toast-context'
import { errorMessage } from '@/lib/error-message'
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

  const servicesQuery = useQuery({ queryKey: ['services', 'all'], queryFn: () => listAllServices() })

  const mutation = useMutation({
    mutationFn: (payload) =>
      payload.id
        ? updateService({ data: payload })
        : createService({ data: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['services'] })
      setEditing(null)
      toast.success(editing?.id ? 'Layanan diperbarui' : 'Layanan ditambahkan')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const openCreate = () => {
    setEditing({ isNew: true })
    setForm(EMPTY_FORM)
  }

  const openEdit = (service) => {
    setEditing(service)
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
    if (form.name.trim().length < 2 || !Number.isFinite(price) || price <= 0) {
      toast.error('Nama dan harga layanan wajib diisi dengan benar')
      return
    }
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

  return (
    <>
      <PageHeader
        title="Kelola layanan"
        subtitle="Atur nama, satuan, dan harga layanan laundry."
        action={<Button icon={Plus} onClick={openCreate}>Tambah layanan</Button>}
      />

      {servicesQuery.isLoading ? (
        <LoadingState />
      ) : servicesQuery.isError ? (
        <ErrorState message="Gagal memuat layanan." onRetry={() => servicesQuery.refetch()} />
      ) : servicesQuery.data.length === 0 ? (
        <EmptyState
          icon={Shirt}
          title="Belum ada layanan"
          description="Tambahkan layanan pertama agar pesanan bisa dibuat."
          action={<Button icon={Plus} onClick={openCreate}>Tambah layanan</Button>}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {servicesQuery.data.map((service) => (
            <Card key={service.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate font-bold text-ink">{service.name}</h2>
                  <p className="text-sm text-muted">{service.description || 'Tanpa keterangan'}</p>
                </div>
                <Badge tone={service.isActive ? 'success' : 'neutral'}>
                  {service.isActive ? 'Aktif' : 'Nonaktif'}
                </Badge>
              </div>
              <p className="mt-4 text-2xl font-bold text-brand">
                {formatRupiah(service.price)}
                <span className="ml-1 text-sm font-normal text-muted">/ {service.unit}</span>
              </p>
              <Button
                className="mt-4"
                variant="secondary"
                icon={Pencil}
                onClick={() => openEdit(service)}
              >
                Ubah
              </Button>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Ubah layanan' : 'Tambah layanan'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Batal</Button>
            <Button icon={Plus} loading={mutation.isPending} onClick={submit}>
              Simpan
            </Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Nama layanan" htmlFor="service-name" required>
            <Input
              id="service-name"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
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
            <Field label="Harga per satuan" htmlFor="service-price" required>
              <Input
                id="service-price"
                type="number"
                min="0.01"
                step="0.01"
                value={form.price}
                onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))}
                placeholder="0"
              />
            </Field>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))}
              className="size-5 accent-[#0E7490]"
            />
            Layanan aktif ditampilkan ke pelanggan
          </label>
        </form>
      </Modal>
    </>
  )
}

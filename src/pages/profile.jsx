import { useState } from 'react'

import { useMutation } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Save, User } from 'lucide-react'

import { updateMyProfile } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { formatDate } from '@/lib/format'
import { useToast } from '@/lib/toast-context'
import { errorMessage } from '@/lib/error-message'
import { fadeUp, stagger } from '@/lib/motion'
import { Badge, Button, Card, Field, Input, KeyValue, PageHeader, SectionTitle } from '@/components/ui'

const ROLE_LABELS = { owner: 'Owner', employee: 'Karyawan', customer: 'Pelanggan' }

export function ProfilePage() {
  const { profile, user, refresh } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({
    fullName: profile?.full_name ?? '',
    phone: profile?.phone ?? '',
  })
  const [nameError, setNameError] = useState('')
  const [dirty, setDirty] = useState(false)

  // Profil bisa baru tersedia setelah mount (SSR/hidrasi) atau berubah karena
  // refresh. Sinkronkan form hanya selama pengguna belum mengubah isinya.
  const profileName = profile?.full_name ?? ''
  const profilePhone = profile?.phone ?? ''
  if (!dirty && (form.fullName !== profileName || form.phone !== profilePhone)) {
    setForm({ fullName: profileName, phone: profilePhone })
  }

  const mutation = useMutation({
    mutationFn: (payload) => updateMyProfile({ data: payload }),
    onSuccess: async () => {
      setDirty(false)
      await refresh()
      toast.success('Profil diperbarui')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const submit = (event) => {
    event.preventDefault()
    if (form.fullName.trim().length < 2) {
      setNameError('Nama lengkap minimal 2 karakter.')
      return
    }
    setNameError('')
    mutation.mutate({
      fullName: form.fullName.trim(),
      phone: form.phone.trim() || null,
    })
  }

  return (
    <>
      <PageHeader title="Profil" subtitle="Perbarui data kontak Anda." />

      <motion.div
        variants={stagger(0.06)}
        initial="hidden"
        animate="show"
        className="grid gap-6 lg:grid-cols-2"
      >
        <motion.div variants={fadeUp} whileHover={{ y: -2 }} transition={{ duration: 0.18 }}>
        <Card className="p-5 sm:p-6">
          <SectionTitle>Data diri</SectionTitle>
          <div className="mb-5 flex items-center gap-3 rounded-lg bg-canvas p-3">
            <span className="grid size-12 place-items-center rounded-full bg-brand text-white">
              <User aria-hidden="true" className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-bold text-ink">{profile?.full_name}</p>
              <Badge tone="brand">{ROLE_LABELS[profile?.role] ?? profile?.role}</Badge>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label="Nama lengkap" htmlFor="profile-name" required error={nameError}>
              <Input
                id="profile-name"
                value={form.fullName}
                onChange={(event) => {
                  setForm((current) => ({ ...current, fullName: event.target.value }))
                  setDirty(true)
                  setNameError('')
                }}
              />
            </Field>
            <Field label="Telepon" htmlFor="profile-phone" hint="Opsional">
              <Input
                id="profile-phone"
                type="tel"
                value={form.phone}
                onChange={(event) => {
                  setForm((current) => ({ ...current, phone: event.target.value }))
                  setDirty(true)
                }}
                placeholder="08xxxxxxxxxx"
              />
            </Field>
            <Button type="submit" fullWidth icon={Save} loading={mutation.isPending}>
              Simpan perubahan
            </Button>
          </form>
        </Card>
        </motion.div>

        <motion.div variants={fadeUp} whileHover={{ y: -2 }} transition={{ duration: 0.18 }}>
        <Card className="p-5 sm:p-6">
          <SectionTitle>Informasi akun</SectionTitle>
          <dl>
            <KeyValue label="Email" value={user?.email ?? 'Belum diisi'} />
            <KeyValue label="Peran" value={ROLE_LABELS[profile?.role] ?? profile?.role} />
            <KeyValue label="Bergabung" value={formatDate(profile?.created_at)} />
            <KeyValue label="ID akun" value={<span className="font-mono text-xs">{profile?.id}</span>} />
          </dl>
          <p className="mt-5 rounded-lg bg-brand-container p-3 text-sm text-brand-on-container">
            Peran akun ditetapkan oleh administrator dan tidak dapat diubah sendiri.
          </p>
        </Card>
        </motion.div>
      </motion.div>
    </>
  )
}

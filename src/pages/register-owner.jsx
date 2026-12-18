import { useState } from 'react'

import { useMutation, useQuery } from '@tanstack/react-query'
import { Loader2, UserPlus } from 'lucide-react'

import { AuthNotice } from '@/components/auth-notice'
import { AuthFooter, AuthShell, AuthTextLink } from '@/components/auth-shell'
import { PasswordField } from '@/components/password-field'
import { Button, Field, Input } from '@/components/ui'
import { getOwnerRegistrationStatus, registerFirstOwner } from '@/lib/api'
import { errorMessage } from '@/lib/error-message'
import { useToast } from '@/lib/toast-context'

const EMPTY_FORM = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  setupKey: '',
}
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function RegisterOwnerPage() {
  const toast = useToast()
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [success, setSuccess] = useState(null)

  const statusQuery = useQuery({
    queryKey: ['owner-registration-status'],
    queryFn: () => getOwnerRegistrationStatus(),
    retry: false,
  })

  const mutation = useMutation({
    mutationFn: (payload) => registerFirstOwner({ data: payload }),
    onSuccess: (result) => setSuccess(result),
    onError: (error) => {
      const message = errorMessage(error)
      setErrors((current) => ({ ...current, form: message }))
      toast.error(message)
    },
  })

  const update = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }))
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }))
  }

  const submit = (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (form.fullName.trim().length < 2) nextErrors.fullName = 'Masukkan nama minimal 2 karakter.'
    if (!EMAIL_PATTERN.test(form.email.trim())) nextErrors.email = 'Masukkan alamat email yang valid.'
    if (form.password.length < 8) nextErrors.password = 'Kata sandi minimal 8 karakter.'
    if (form.password.length > 72) nextErrors.password = 'Kata sandi maksimal 72 karakter.'
    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Konfirmasi kata sandi tidak cocok.'
    }
    if (form.phone.trim().length > 30) nextErrors.phone = 'Nomor telepon maksimal 30 karakter.'
    if (!form.setupKey.trim()) nextErrors.setupKey = 'Kode setup owner wajib diisi.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    mutation.mutate({
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      password: form.password,
      confirmPassword: form.confirmPassword,
      setupKey: form.setupKey.trim(),
    })
  }

  if (statusQuery.isLoading) {
    return (
      <AuthShell title="Setup owner" subtitle="Memeriksa status pendaftaran owner.">
        <p className="flex items-center gap-2 text-sm text-muted">
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          Memuat status pendaftaran...
        </p>
      </AuthShell>
    )
  }

  if (statusQuery.isError) {
    return (
      <AuthShell
        title="Setup owner"
        subtitle="Status pendaftaran owner belum dapat diperiksa."
        footer={
          <AuthFooter>
            <AuthTextLink to="/login">Kembali ke halaman masuk</AuthTextLink>
          </AuthFooter>
        }
      >
        <AuthNotice variant="danger" title="Status belum dapat diperiksa">
          {errorMessage(statusQuery.error, 'Gagal memeriksa status owner.')}
        </AuthNotice>
      </AuthShell>
    )
  }

  if (!statusQuery.data?.canRegister) {
    return (
      <AuthShell
        title="Pendaftaran owner ditutup"
        subtitle="Aplikasi ini sudah memiliki owner. Akun owner kedua tidak dapat dibuat dari halaman publik."
        footer={
          <AuthFooter>
            <AuthTextLink to="/login">Masuk ke akun owner</AuthTextLink>
          </AuthFooter>
        }
      >
        <AuthNotice variant="success" title="Owner sudah terdaftar">
          Jika Anda kehilangan akses, gunakan lupa kata sandi atau hubungi administrator Supabase
          untuk pemulihan akun.
        </AuthNotice>
      </AuthShell>
    )
  }

  if (!statusQuery.data?.setupConfigured) {
    return (
      <AuthShell
        title="Setup owner belum siap"
        subtitle="Administrator perlu mengisi kode setup owner terlebih dahulu."
        footer={
          <AuthFooter>
            <AuthTextLink to="/login">Kembali ke halaman masuk</AuthTextLink>
          </AuthFooter>
        }
      >
        <AuthNotice variant="warning" title="Kode setup belum diatur">
          Isi environment variable server <code className="font-mono font-semibold">OWNER_SETUP_KEY</code>{' '}
          dengan nilai acak minimal 32 karakter, lalu redeploy aplikasi.
        </AuthNotice>
      </AuthShell>
    )
  }

  if (success) {
    return (
      <AuthShell
        title="Owner berhasil dibuat"
        subtitle="Akun owner sudah aktif. Masuk menggunakan email dan kata sandi yang baru Anda buat."
        footer={
          <AuthFooter>
            <AuthTextLink to="/login">Masuk ke akun owner</AuthTextLink>
          </AuthFooter>
        }
      >
        <div className="space-y-4">
          <AuthNotice variant="success" title="Akun owner aktif">
            <span className="break-all font-semibold">{success.email}</span>
          </AuthNotice>
          <p className="text-sm leading-6 text-muted">
            Simpan email dan kata sandi Anda. Gunakan menu lupa kata sandi jika perlu mengatur
            ulang kata sandi.
          </p>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Setup owner pertama"
      subtitle="Halaman ini hanya aktif jika belum ada owner. Kode setup wajib diisi untuk mencegah pengambilalihan akun."
      footer={
        <AuthFooter>
          <p>
            Sudah punya akun? <AuthTextLink to="/login">Masuk</AuthTextLink>
          </p>
        </AuthFooter>
      }
    >
      <div className="space-y-5">
        <AuthNotice variant="info">
          Owner hanya dapat didaftarkan satu kali. Setelah akun ini dibuat, halaman setup owner
          akan ditutup.
        </AuthNotice>

        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Nama lengkap" htmlFor="owner-name" required error={errors.fullName}>
            <Input
              id="owner-name"
              autoComplete="name"
              value={form.fullName}
              onChange={update('fullName')}
              placeholder="Nama owner"
            />
          </Field>
          <Field label="Email" htmlFor="owner-email" required error={errors.email}>
            <Input
              id="owner-email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              placeholder="owner@email.com"
            />
          </Field>
          <Field label="Telepon" htmlFor="owner-phone" hint="Opsional" error={errors.phone}>
            <Input
              id="owner-phone"
              type="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={update('phone')}
              placeholder="08xxxxxxxxxx"
            />
          </Field>
          <PasswordField
            id="owner-password"
            label="Kata sandi"
            value={form.password}
            onChange={update('password')}
            error={errors.password}
            autoComplete="new-password"
            hint="Minimal 8 karakter."
          />
          <PasswordField
            id="owner-confirm-password"
            label="Konfirmasi kata sandi"
            value={form.confirmPassword}
            onChange={update('confirmPassword')}
            error={errors.confirmPassword}
            autoComplete="new-password"
          />
          <PasswordField
            id="owner-setup-key"
            label="Kode setup owner"
            value={form.setupKey}
            onChange={update('setupKey')}
            error={errors.setupKey}
            autoComplete="off"
            hint="Diambil dari environment variable server, bukan dari email."
            placeholder="Masukkan kode setup"
          />

          {errors.form ? <AuthNotice variant="danger">{errors.form}</AuthNotice> : null}

          <Button type="submit" fullWidth icon={UserPlus} loading={mutation.isPending}>
            Buat akun owner
          </Button>
        </form>
      </div>
    </AuthShell>
  )
}

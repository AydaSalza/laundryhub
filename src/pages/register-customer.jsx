import { useState } from 'react'

import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { UserPlus } from 'lucide-react'

import { AuthDivider } from '@/components/auth-divider'
import { AuthNotice } from '@/components/auth-notice'
import { AuthFooter, AuthShell, AuthTextLink } from '@/components/auth-shell'
import { GoogleButton } from '@/components/google-button'
import { PasswordField } from '@/components/password-field'
import { Button, ButtonLink, Field, Input } from '@/components/ui'
import { registerCustomer } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { errorMessage } from '@/lib/error-message'
import { useToast } from '@/lib/toast-context'

const EMPTY_FORM = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
}
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function RegisterCustomerPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { loginWithGoogle, refresh } = useAuth()
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [success, setSuccess] = useState(null)
  const [googleLoading, setGoogleLoading] = useState(false)

  const mutation = useMutation({
    mutationFn: (payload) => registerCustomer({ data: payload }),
    onSuccess: async (result) => {
      if (!result.requiresEmailConfirmation) {
        await refresh()
        toast.success('Akun berhasil dibuat')
        navigate({ to: '/app', replace: true })
        return
      }
      setSuccess(result)
    },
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
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    mutation.mutate({
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      password: form.password,
      confirmPassword: form.confirmPassword,
    })
  }

  const handleGoogle = async () => {
    setGoogleLoading(true)
    try {
      await loginWithGoogle()
    } catch (error) {
      const message = errorMessage(error, 'Gagal membuka login Google.')
      setErrors((current) => ({ ...current, form: message }))
      toast.error(message)
      setGoogleLoading(false)
    }
  }

  if (success) {
    return (
      <AuthShell
        title="Periksa email Anda"
        subtitle="Pendaftaran hampir selesai. Buka tautan verifikasi yang kami kirim untuk mengaktifkan akun."
      >
        <div className="space-y-4">
          <AuthNotice variant="success" title="Tautan verifikasi dikirim">
            <span className="break-all font-semibold text-success-on-container">
              {success.email}
            </span>
          </AuthNotice>
          <p className="text-sm leading-6 text-muted">
            Jika email sudah pernah dibuatkan akun oleh karyawan, gunakan menu lupa kata sandi
            atau masuk dengan Google. Jangan membuat akun baru dengan email yang sama.
          </p>
          <ButtonLink to="/login" variant="secondary" fullWidth>
            Kembali ke halaman masuk
          </ButtonLink>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Daftar sebagai pelanggan"
      subtitle="Buat akun untuk memantau status cucian dan riwayat pesanan Anda."
      footer={
        <AuthFooter>
          <p>
            Sudah punya akun? <AuthTextLink to="/login">Masuk</AuthTextLink>
          </p>
        </AuthFooter>
      }
    >
      <div className="space-y-5">
        <GoogleButton loading={googleLoading} onClick={handleGoogle}>
          Daftar dengan Google
        </GoogleButton>

        <AuthDivider />

        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Nama lengkap" htmlFor="register-name" required error={errors.fullName}>
            <Input
              id="register-name"
              autoComplete="name"
              value={form.fullName}
              onChange={update('fullName')}
              placeholder="Nama pelanggan"
            />
          </Field>
          <Field label="Email" htmlFor="register-email" required error={errors.email}>
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              placeholder="nama@email.com"
            />
          </Field>
          <Field label="Telepon" htmlFor="register-phone" hint="Opsional" error={errors.phone}>
            <Input
              id="register-phone"
              type="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={update('phone')}
              placeholder="08xxxxxxxxxx"
            />
          </Field>
          <PasswordField
            id="register-password"
            label="Kata sandi"
            value={form.password}
            onChange={update('password')}
            error={errors.password}
            autoComplete="new-password"
            hint="Minimal 8 karakter."
          />
          <PasswordField
            id="register-confirm-password"
            label="Konfirmasi kata sandi"
            value={form.confirmPassword}
            onChange={update('confirmPassword')}
            error={errors.confirmPassword}
            autoComplete="new-password"
          />

          {errors.form ? <AuthNotice variant="danger">{errors.form}</AuthNotice> : null}

          <Button type="submit" fullWidth icon={UserPlus} loading={mutation.isPending}>
            Buat akun
          </Button>
        </form>

        <p className="text-xs leading-5 text-muted">
          Akun baru selalu mendapat akses pelanggan. Akun karyawan dibuat oleh owner.
        </p>
      </div>
    </AuthShell>
  )
}

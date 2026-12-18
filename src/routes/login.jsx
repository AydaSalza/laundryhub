import { useEffect, useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ChevronDown, LogIn } from 'lucide-react'

import { AuthDivider } from '@/components/auth-divider'
import { AuthNotice } from '@/components/auth-notice'
import { AuthFooter, AuthShell, AuthTextLink } from '@/components/auth-shell'
import { GoogleButton } from '@/components/google-button'
import { PasswordField } from '@/components/password-field'
import { Button, Field, Input } from '@/components/ui'
import { getOwnerRegistrationStatus } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { errorMessage } from '@/lib/error-message'
import { useToast } from '@/lib/toast-context'

const AUTH_ERROR_MESSAGES = {
  callback: 'Tautan masuk tidak valid atau sudah kedaluwarsa. Silakan coba lagi.',
  google_role:
    'Login Google hanya untuk akun pelanggan. Owner dan karyawan silakan masuk dengan email dan kata sandi.',
  auth_cancelled: 'Login Google dibatalkan atau izin akun tidak diberikan. Silakan coba lagi.',
  auth_provider:
    'Google atau Supabase menolak permintaan login. Periksa konfigurasi provider Google lalu coba lagi.',
  auth_session:
    'Sesi login Google sudah kedaluwarsa atau cookie browser tidak terbaca. Buka ulang halaman login, izinkan cookie situs ini, lalu coba lagi.',
  auth_exchange:
    'Kode login Google gagal ditukar menjadi sesi. Coba ulangi dari halaman login; jika masih gagal, periksa konfigurasi Supabase Auth.',
  auth_config:
    'Layanan autentikasi di server belum dikonfigurasi dengan benar. Hubungi administrator.',
  auth_profile_missing:
    'Akun Google berhasil masuk tetapi profil pelanggan belum tersedia. Hubungi admin laundry agar profil dibuat.',
  auth_profile_error:
    'Profil pelanggan gagal dimuat. Coba lagi beberapa saat lagi atau hubungi admin laundry.',
  auth_role: 'Akun ini tidak diizinkan masuk melalui tautan tersebut.',
}

export const Route = createFileRoute('/login')({
  validateSearch: (search) => ({
    authError: typeof search.authError === 'string' ? search.authError : undefined,
  }),
  component: LoginPage,
})

const EMPTY = { email: '', password: '' }

// Selaras dengan validasi server (`z.email()`): wajib ada bagian lokal,
// karakter @, domain, dan titik pada domain.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function LoginPage() {
  const { authError } = Route.useSearch()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState(() =>
    authError ? { form: AUTH_ERROR_MESSAGES[authError] ?? AUTH_ERROR_MESSAGES.callback } : {},
  )
  const [submitting, setSubmitting] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const { login, loginWithGoogle, profile, isLoading } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  const ownerStatusQuery = useQuery({
    queryKey: ['owner-registration-status'],
    queryFn: () => getOwnerRegistrationStatus(),
    retry: false,
    staleTime: 5 * 60_000,
  })
  const ownerSetupOpen = Boolean(
    ownerStatusQuery.data?.canRegister && ownerStatusQuery.data?.setupConfigured,
  )

  useEffect(() => {
    if (!isLoading && profile) navigate({ to: '/app', replace: true })
  }, [isLoading, profile, navigate])

  const update = (key) => (event) => {
    setValues((current) => ({ ...current, [key]: event.target.value }))
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = {}

    if (!EMAIL_PATTERN.test(values.email.trim())) nextErrors.email = 'Masukkan alamat email yang valid'
    if (values.password.length < 6) nextErrors.password = 'Minimal 6 karakter'

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      return
    }

    setSubmitting(true)
    try {
      await login({ email: values.email.trim(), password: values.password })
      toast.success('Selamat datang kembali')
      navigate({ to: '/app', replace: true })
    } catch (error) {
      const message = errorMessage(error)
      toast.error(message)
      setErrors({ form: message })
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogle = async () => {
    setGoogleLoading(true)
    try {
      await loginWithGoogle()
    } catch (error) {
      const message = errorMessage(error, 'Gagal membuka login Google.')
      toast.error(message)
      setErrors({ form: message })
      setGoogleLoading(false)
    }
  }

  return (
    <AuthShell
      title="Masuk ke akun"
      subtitle="Kelola pesanan, status, dan pembayaran dari satu tempat."
      footer={
        <AuthFooter>
          <p>
            Belum punya akun?{' '}
            <AuthTextLink to="/register">Daftar sebagai pelanggan</AuthTextLink>
          </p>
          {ownerSetupOpen ? (
            <p className="mt-2">
              Belum ada owner?{' '}
              <AuthTextLink to="/register-owner">Setup owner pertama</AuthTextLink>
            </p>
          ) : null}

          <details className="group auth-disclosure mt-4 rounded-[10px] border border-line bg-canvas">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-[10px] px-3.5 text-xs font-semibold text-muted transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
              Butuh bantuan akses?
              <ChevronDown
                aria-hidden="true"
                className="auth-disclosure-icon size-4 shrink-0 transition-transform"
              />
            </summary>
            <p className="px-3.5 pb-3.5 text-xs leading-5 text-muted">
              Akun karyawan dibuat oleh owner. Jika Anda staf laundry, minta owner membuatkan akun
              untuk Anda.
            </p>
          </details>
        </AuthFooter>
      }
    >
      <div className="space-y-5">
        <GoogleButton loading={googleLoading} onClick={handleGoogle}>
          Masuk dengan Google
        </GoogleButton>

        <AuthDivider />

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Field label="Email" htmlFor="email" required error={errors.email}>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              value={values.email}
              onChange={update('email')}
              placeholder="nama@email.com"
              error={errors.email}
            />
          </Field>

          <PasswordField
            id="password"
            label="Kata sandi"
            value={values.password}
            onChange={update('password')}
            error={errors.password}
            autoComplete="current-password"
            labelAction={
              <AuthTextLink
                to="/forgot-password"
                className="-my-2 inline-flex min-h-11 items-center px-1 text-xs"
              >
                Lupa kata sandi?
              </AuthTextLink>
            }
          />

          {errors.form ? <AuthNotice variant="danger">{errors.form}</AuthNotice> : null}

          <Button type="submit" fullWidth loading={submitting} icon={LogIn}>
            Masuk
          </Button>
        </form>
      </div>
    </AuthShell>
  )
}

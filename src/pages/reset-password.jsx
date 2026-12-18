import { useState } from 'react'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { KeyRound, Loader2 } from 'lucide-react'

import { AuthNotice } from '@/components/auth-notice'
import { AuthFooter, AuthShell, AuthTextLink } from '@/components/auth-shell'
import { PasswordField } from '@/components/password-field'
import { Button } from '@/components/ui'
import { resetPasswordWithRecovery } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { errorMessage } from '@/lib/error-message'
import { useToast } from '@/lib/toast-context'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const { user, isLoading } = useAuth()
  const [form, setForm] = useState({ password: '', confirmPassword: '' })
  const [errors, setErrors] = useState({})

  const mutation = useMutation({
    mutationFn: (payload) => resetPasswordWithRecovery({ data: payload }),
    onSuccess: () => {
      queryClient.clear()
      toast.success('Kata sandi berhasil diperbarui. Silakan masuk kembali.')
      navigate({ to: '/login', replace: true })
    },
    onError: (error) => {
      const message = errorMessage(error, 'Gagal memperbarui kata sandi.')
      setErrors((current) => ({ ...current, form: message }))
      toast.error(message)
    },
  })

  const submit = (event) => {
    event.preventDefault()
    const nextErrors = {}
    if (form.password.length < 8) nextErrors.password = 'Kata sandi minimal 8 karakter.'
    if (form.password.length > 72) nextErrors.password = 'Kata sandi maksimal 72 karakter.'
    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Konfirmasi kata sandi tidak cocok.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }
    setErrors({})
    mutation.mutate(form)
  }

  if (isLoading) {
    return (
      <AuthShell title="Atur kata sandi baru" subtitle="Memeriksa sesi pemulihan akun.">
        <p className="flex items-center gap-2 text-sm text-muted">
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          Memuat sesi pemulihan...
        </p>
      </AuthShell>
    )
  }

  if (!user) {
    return (
      <AuthShell
        title="Tautan reset tidak valid"
        subtitle="Sesi pemulihan tidak ditemukan atau sudah kedaluwarsa."
        footer={
          <AuthFooter>
            <AuthTextLink to="/forgot-password">Minta tautan reset baru</AuthTextLink>
          </AuthFooter>
        }
      >
        <AuthNotice variant="danger" title="Sesi pemulihan tidak ditemukan">
          Buka kembali tautan dari email reset password. Jika tautan sudah kedaluwarsa, minta
          tautan baru dari halaman lupa kata sandi.
        </AuthNotice>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Atur kata sandi baru"
      subtitle="Masukkan kata sandi baru untuk akun Anda. Setelah berhasil, Anda akan diminta masuk kembali."
      footer={
        <AuthFooter>
          <AuthTextLink to="/login">Kembali ke halaman masuk</AuthTextLink>
        </AuthFooter>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <PasswordField
          id="reset-password"
          label="Kata sandi baru"
          value={form.password}
          onChange={(event) => {
            setForm((current) => ({ ...current, password: event.target.value }))
            setErrors((current) => ({ ...current, password: undefined, form: undefined }))
          }}
          error={errors.password}
          autoComplete="new-password"
          hint="Minimal 8 karakter."
        />
        <PasswordField
          id="reset-confirm-password"
          label="Konfirmasi kata sandi baru"
          value={form.confirmPassword}
          onChange={(event) => {
            setForm((current) => ({ ...current, confirmPassword: event.target.value }))
            setErrors((current) => ({ ...current, confirmPassword: undefined, form: undefined }))
          }}
          error={errors.confirmPassword}
          autoComplete="new-password"
        />

        {errors.form ? <AuthNotice variant="danger">{errors.form}</AuthNotice> : null}

        <Button type="submit" fullWidth icon={KeyRound} loading={mutation.isPending}>
          Simpan kata sandi baru
        </Button>
      </form>
    </AuthShell>
  )
}

import { useState } from 'react'

import { useMutation } from '@tanstack/react-query'
import { Send } from 'lucide-react'

import { AuthNotice } from '@/components/auth-notice'
import { AuthFooter, AuthShell, AuthTextLink } from '@/components/auth-shell'
import { Button, Field, Input } from '@/components/ui'
import { requestPasswordReset } from '@/lib/api'
import { errorMessage } from '@/lib/error-message'
import { useToast } from '@/lib/toast-context'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ForgotPasswordPage() {
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState({})
  const [sent, setSent] = useState(false)

  const mutation = useMutation({
    mutationFn: (value) => requestPasswordReset({ data: { email: value } }),
    onSuccess: () => setSent(true),
    onError: (err) => {
      const message = errorMessage(err, 'Gagal meminta tautan reset.')
      setErrors({ form: message })
      toast.error(message)
    },
  })

  const submit = (event) => {
    event.preventDefault()
    if (!EMAIL_PATTERN.test(email.trim())) {
      setErrors({ email: 'Masukkan alamat email yang valid.' })
      return
    }
    setErrors({})
    mutation.mutate(email.trim())
  }

  if (sent) {
    return (
      <AuthShell
        title="Periksa email Anda"
        subtitle="Jika email terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim."
        footer={
          <AuthFooter>
            <AuthTextLink to="/login">Kembali ke halaman masuk</AuthTextLink>
          </AuthFooter>
        }
      >
        <div className="space-y-4">
          <AuthNotice variant="success" title="Tautan reset dikirim">
            Periksa kotak masuk dan folder spam. Tautan reset berlaku terbatas dan hanya dapat
            dipakai satu kali.
          </AuthNotice>
          <p className="text-sm leading-6 text-muted">
            Jika Anda mendaftar dengan Google, Anda juga dapat kembali ke halaman masuk dan memilih
            tombol Google.
          </p>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Lupa kata sandi"
      subtitle="Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat kata sandi baru."
      footer={
        <AuthFooter>
          <p>
            Ingat kata sandi? <AuthTextLink to="/login">Masuk</AuthTextLink>
          </p>
        </AuthFooter>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Email" htmlFor="forgot-email" required error={errors.email}>
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              setErrors((current) => ({ ...current, email: undefined, form: undefined }))
            }}
            placeholder="nama@email.com"
            error={errors.email}
          />
        </Field>
        {errors.form ? <AuthNotice variant="danger">{errors.form}</AuthNotice> : null}
        <Button type="submit" fullWidth icon={Send} loading={mutation.isPending}>
          Kirim tautan reset
        </Button>
      </form>
      <p className="mt-5 text-xs leading-5 text-muted">
        Demi keamanan, halaman ini tidak memberi tahu apakah sebuah email terdaftar atau tidak.
      </p>
    </AuthShell>
  )
}

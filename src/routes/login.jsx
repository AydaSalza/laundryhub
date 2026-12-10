import { useEffect, useState } from 'react'

import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'framer-motion'
import { Eye, EyeOff, LockKeyhole, LogIn, Mail, WashingMachine } from 'lucide-react'

import { useAuth } from '@/lib/auth-context'
import { useToast } from '@/lib/toast-context'
import { errorMessage } from '@/lib/error-message'
import { fadeUp, spring, stagger } from '@/lib/motion'
import { Button, Card, Field, Input } from '@/components/ui'

export const Route = createFileRoute('/login')({
  component: LoginPage,
})

const EMPTY = { email: '', password: '' }

// Selaras dengan validasi server (`z.email()`): wajib ada bagian lokal,
// karakter @, domain, dan titik pada domain.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function LoginPage() {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const { login, profile, isLoading } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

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

  return (
    <motion.main
      variants={stagger(0.07, 0.05)}
      initial="hidden"
      animate="show"
      className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10"
    >
      <div className="w-full max-w-md">
        <motion.div variants={fadeUp} className="mb-7 text-center">
          <motion.span
            whileHover={{ rotate: -6, scale: 1.05 }}
            transition={spring}
            className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand text-white"
          >
            <WashingMachine aria-hidden="true" className="size-8" />
          </motion.span>
          <h1 className="mt-4 text-2xl font-bold text-ink sm:text-3xl">LaundryHub</h1>
          <p className="mt-1 text-sm text-muted sm:text-base">
            Masuk memakai akun owner, karyawan, atau pelanggan.
          </p>
        </motion.div>

        <motion.div variants={fadeUp}>
        <Card className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Field label="Email" htmlFor="email" required error={errors.email}>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted"
                />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className="pl-11"
                  value={values.email}
                  onChange={update('email')}
                  placeholder="nama@email.com"
                  error={errors.email}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                />
              </div>
            </Field>

            <Field label="Kata sandi" htmlFor="password" required error={errors.password}>
              <div className="relative">
                <LockKeyhole
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted"
                />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="pl-11 pr-12"
                  value={values.password}
                  onChange={update('password')}
                  placeholder="••••••••"
                  error={errors.password}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                />
                <button
                  type="button"
                  className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-ink active:bg-line"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="size-5" />
                  ) : (
                    <Eye aria-hidden="true" className="size-5" />
                  )}
                </button>
              </div>
            </Field>

            <AnimatePresence initial={false}>
              {errors.form ? (
                <motion.p
                  key="form-error"
                  role="alert"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-lg border border-danger/20 bg-danger-container p-3 text-sm font-semibold text-danger-on-container"
                >
                  {errors.form}
                </motion.p>
              ) : null}
            </AnimatePresence>

            <motion.div whileTap={{ scale: 0.99 }}>
              <Button type="submit" fullWidth loading={submitting} icon={LogIn}>
                Masuk
              </Button>
            </motion.div>
          </form>

          <p className="mt-4 flex items-start gap-2 text-sm text-muted">
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Akun pelanggan dibuatkan oleh karyawan di lokasi laundry.
          </p>
        </Card>
        </motion.div>
      </div>
    </motion.main>
  )
}

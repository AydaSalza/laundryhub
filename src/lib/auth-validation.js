import { z } from 'zod'

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 72
export const OWNER_SETUP_KEY_MIN = 32

export const fullNameSchema = z.string().trim().min(2, 'Nama minimal 2 karakter').max(150)
export const emailSchema = z.email().transform((value) => value.trim().toLowerCase())
export const phoneSchema = z
  .string()
  .trim()
  .max(30, 'Nomor telepon maksimal 30 karakter')
  .optional()

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, 'Kata sandi minimal 8 karakter')
  .max(PASSWORD_MAX, 'Kata sandi maksimal 72 karakter')

export function withPasswordConfirmation(schema) {
  return schema.superRefine((value, ctx) => {
    if (value.password !== value.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Konfirmasi kata sandi tidak cocok.',
      })
    }
  })
}

/**
 * Skema registrasi customer. Sengaja tidak memiliki field role: role selalu
 * ditetapkan trigger database menjadi 'customer'.
 */
export const customerRegistrationSchema = withPasswordConfirmation(
  z.object({
    fullName: fullNameSchema,
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1).max(PASSWORD_MAX),
  }),
)

/**
 * Skema bootstrap owner pertama. Role tidak pernah datang dari klien; role
 * owner hanya diberikan server lewat Admin API setelah kode setup cocok.
 */
export const ownerRegistrationSchema = withPasswordConfirmation(
  z.object({
    fullName: fullNameSchema,
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1).max(PASSWORD_MAX),
    setupKey: z.string().min(1, 'Kode setup owner wajib diisi').max(200),
  }),
)

export const passwordResetRequestSchema = z.object({
  email: emailSchema,
})

export const passwordResetSchema = withPasswordConfirmation(
  z.object({
    password: passwordSchema,
    confirmPassword: z.string().min(1).max(PASSWORD_MAX),
  }),
)

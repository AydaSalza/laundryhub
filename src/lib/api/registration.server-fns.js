import { createServerFn } from '@tanstack/react-start'

import {
  OWNER_SETUP_KEY_MIN,
  customerRegistrationSchema,
  ownerRegistrationSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
} from '@/lib/auth-validation'
import { isSecureAppUrl, resolveAppUrl } from '@/lib/app-url'
import { ApiError, requireUser } from '@/lib/server/authz.server'

const RECOVERY_COOKIE = 'lh_recovery'
const RECOVERY_PENDING_COOKIE = 'lh_recovery_pending'
const RECOVERY_COOKIE_MAX_AGE = 60 * 60
const OAUTH_PENDING_COOKIE = 'lh_oauth_pending'
const OAUTH_FLOW_COOKIE = 'lh_oauth_flow'
const OAUTH_PENDING_COOKIE_MAX_AGE = 10 * 60

function getAppUrl() {
  try {
    return resolveAppUrl()
  } catch {
    throw new ApiError('Konfigurasi alamat aplikasi belum lengkap.', 503)
  }
}

function safeAuthError(error, fallback) {
  const message = error?.message ?? ''
  const code = error?.code ?? ''

  if (code === 'over_request_rate_limit' || /rate limit|too many requests/i.test(message)) {
    return new ApiError('Terlalu banyak percobaan. Coba lagi beberapa saat lagi.', 429)
  }

  if (code === 'weak_password' || /password.*(weak|least|short|character|easy|pwned)/i.test(message)) {
    return new ApiError('Kata sandi terlalu lemah. Gunakan minimal 8 karakter.', 400)
  }

  if (code === 'email_exists' || /already|registered|exists/i.test(message)) {
    return new ApiError(
      'Email sudah terdaftar. Gunakan lupa kata sandi atau masuk dengan Google.',
      409,
    )
  }

  return new ApiError(fallback, 400)
}

async function getAdminClient() {
  const { getSupabaseAdminClient } = await import('../../../lib/supabase-admin.js')
  try {
    return getSupabaseAdminClient()
  } catch {
    throw new ApiError('Layanan akun server belum dikonfigurasi. Hubungi administrator.', 503)
  }
}

async function countOwners(admin) {
  const { count, error } = await admin
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'owner')

  if (error) throw new ApiError('Gagal memeriksa status owner.', 500)
  return count ?? 0
}

/**
 * Registrasi customer mandiri. Role tidak pernah diambil dari input klien;
 * trigger handle_new_user() selalu membuat profil dengan role customer.
 */
export const registerCustomer = createServerFn({ method: 'POST' })
  .validator(customerRegistrationSchema)
  .handler(async ({ data }) => {
    const { getSupabaseServerClient } = await import('../../../lib/supabase-server.js')
    const supabase = getSupabaseServerClient()
    const appUrl = getAppUrl()

    const { data: result, error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          full_name: data.fullName,
          phone: data.phone?.trim() || null,
        },
        emailRedirectTo: `${appUrl}/auth/callback`,
      },
    })

    if (error) {
      throw safeAuthError(error, 'Pendaftaran belum dapat diproses. Coba lagi.')
    }

    return {
      ok: true,
      email: data.email,
      requiresEmailConfirmation: !result.session,
    }
  })

/** Status apakah owner pertama masih boleh didaftarkan. */
export const getOwnerRegistrationStatus = createServerFn({ method: 'GET' }).handler(
  async () => {
    const setupKey = (process.env.OWNER_SETUP_KEY || '').trim()
    const setupConfigured = setupKey.length >= OWNER_SETUP_KEY_MIN

    try {
      const admin = await getAdminClient()
      const ownerCount = await countOwners(admin)

      return {
        canRegister: ownerCount === 0,
        setupConfigured,
      }
    } catch (error) {
      // Halaman login tetap dapat tampil walau Admin API belum dikonfigurasi.
      if (error instanceof ApiError && error.status === 503) {
        return { canRegister: false, setupConfigured }
      }
      throw error
    }
  },
)

/**
 * Bootstrap satu owner. Hanya berhasil jika belum ada owner dan kode setup
 * server cocok. Role owner ditetapkan lewat Admin API, bukan input klien.
 * Unique partial index profiles_single_owner_idx menjadi pengaman terakhir
 * bila dua permintaan registrasi masuk bersamaan.
 */
export const registerFirstOwner = createServerFn({ method: 'POST' })
  .validator(ownerRegistrationSchema)
  .handler(async ({ data }) => {
    const setupKey = (process.env.OWNER_SETUP_KEY || '').trim()
    if (setupKey.length < OWNER_SETUP_KEY_MIN) {
      throw new ApiError(
        'Pendaftaran owner belum dikonfigurasi. Hubungi administrator.',
        503,
      )
    }

    const { timingSafeEqual } = await import('node:crypto')
    const provided = Buffer.from(data.setupKey.trim())
    const expected = Buffer.from(setupKey)
    const matches =
      provided.length === expected.length && timingSafeEqual(provided, expected)

    if (!matches) {
      throw new ApiError('Kode setup owner tidak valid.', 403)
    }

    const admin = await getAdminClient()
    if ((await countOwners(admin)) > 0) {
      throw new ApiError('Pendaftaran owner sudah ditutup.', 409)
    }

    const { data: created, error } = await admin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        full_name: data.fullName,
        phone: data.phone?.trim() || null,
      },
    })

    if (error) {
      throw safeAuthError(error, 'Gagal membuat akun owner.')
    }

    if (!created.user) {
      throw new ApiError('Gagal membuat akun owner.', 400)
    }

    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .update({ role: 'owner' })
      .eq('id', created.user.id)
      .select('id, full_name, phone, role, created_at')
      .maybeSingle()

    if (profileError || !profile || profile.role !== 'owner') {
      await admin.auth.admin.deleteUser(created.user.id).catch(() => {})
      const duplicateOwner =
        profileError?.code === '23505' ||
        /duplicate|unique|owner/i.test(profileError?.message ?? '')
      throw new ApiError(
        duplicateOwner
          ? 'Pendaftaran owner sudah ditutup.'
          : 'Profil owner gagal dibuat. Hubungi administrator.',
        duplicateOwner ? 409 : 500,
      )
    }

    return {
      ok: true,
      email: created.user.email ?? data.email,
      fullName: profile.full_name,
    }
  })

/**
 * Memulai login/daftar dengan Google. URL otorisasi dibuat di server agar
 * PKCE code verifier tersimpan di cookie httpOnly lewat Supabase SSR.
 * redirectTo sengaja tanpa query string agar cocok persis dengan Redirect
 * URLs Supabase (tanpa wildcard); tujuan akhir ditentukan di callback.
 */
export const startGoogleOAuth = createServerFn({ method: 'POST' }).handler(async () => {
  const { getSupabaseServerClient } = await import('../../../lib/supabase-server.js')
  const { setCookie } = await import('@tanstack/react-start/server')
  const supabase = getSupabaseServerClient()
  const appUrl = getAppUrl()

  const { data: oauth, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${appUrl}/auth/callback`,
      skipBrowserRedirect: true,
      queryParams: { prompt: 'select_account' },
    },
  })

  if (error || !oauth?.url) {
    throw new ApiError('Login dengan Google belum dapat diproses. Coba lagi.', 400)
  }

  // Callback memakai penanda ini untuk memastikan akun Google hanya untuk
  // pelanggan, bukan owner atau karyawan.
  setCookie(OAUTH_PENDING_COOKIE, '1', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureAppUrl(appUrl),
    path: '/',
    maxAge: OAUTH_PENDING_COOKIE_MAX_AGE,
  })

  // Simpan flow id PKCE agar callback memakai slot verifier milik flow ini
  // dan tidak bergantung pada cookie verifier legacy yang bisa tertimpa flow lain.
  if (typeof oauth.flowId === 'string' && oauth.flowId.length > 0) {
    setCookie(OAUTH_FLOW_COOKIE, oauth.flowId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecureAppUrl(appUrl),
      path: '/',
      maxAge: OAUTH_PENDING_COOKIE_MAX_AGE,
    })
  }

  return { url: oauth.url }
})

/**
 * Meminta tautan reset password. Respons selalu generik agar tidak membocorkan
 * apakah sebuah email terdaftar.
 */
export const requestPasswordReset = createServerFn({ method: 'POST' })
  .validator(passwordResetRequestSchema)
  .handler(async ({ data }) => {
    const { getSupabaseServerClient } = await import('../../../lib/supabase-server.js')
    const { setCookie } = await import('@tanstack/react-start/server')
    const supabase = getSupabaseServerClient()
    const appUrl = getAppUrl()

    const { error } = await supabase.auth.resetPasswordForEmail(data.email, {
      redirectTo: `${appUrl}/auth/callback`,
    })

    if (
      error?.code === 'over_request_rate_limit' ||
      /rate limit|too many/i.test(error?.message ?? '')
    ) {
      throw new ApiError('Terlalu banyak permintaan. Coba lagi beberapa saat lagi.', 429)
    }

    // Penanda bahwa callback berikutnya di browser ini adalah alur recovery.
    // Tanpa penanda ini, callback akan mengarah ke /app seperti login biasa.
    setCookie(RECOVERY_PENDING_COOKIE, '1', {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecureAppUrl(appUrl),
      path: '/',
      maxAge: RECOVERY_COOKIE_MAX_AGE,
    })

    return { ok: true }
  })

/**
 * Menyelesaikan reset password. Cookie recovery hanya ditulis oleh route
 * callback setelah authorization code berhasil ditukar menjadi sesi.
 */
export const resetPasswordWithRecovery = createServerFn({ method: 'POST' })
  .validator(passwordResetSchema)
  .handler(async ({ data }) => {
    const { getCookie, deleteCookie } = await import('@tanstack/react-start/server')
    if (getCookie(RECOVERY_COOKIE) !== '1') {
      throw new ApiError('Sesi reset kata sandi tidak valid atau sudah kedaluwarsa.', 403)
    }

    const { supabase } = await requireUser()
    const { error } = await supabase.auth.updateUser({ password: data.password })

    if (error) {
      throw safeAuthError(error, 'Gagal memperbarui kata sandi.')
    }

    deleteCookie(RECOVERY_COOKIE, { path: '/' })
    deleteCookie(RECOVERY_PENDING_COOKIE, { path: '/' })
    await supabase.auth.signOut().catch(() => {})

    return { ok: true }
  })

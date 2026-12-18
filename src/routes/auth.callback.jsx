import { createFileRoute } from '@tanstack/react-router'
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'

import { safeNextPath } from '../lib/auth-redirect.js'
import { getSupabaseServerClient } from '../../lib/supabase-server.js'

const RECOVERY_COOKIE = 'lh_recovery'
const RECOVERY_PENDING_COOKIE = 'lh_recovery_pending'
const RECOVERY_COOKIE_MAX_AGE = 15 * 60

function redirectBase(request) {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '')
  if (configured) return configured
  return new URL(request.url).origin
}

function clearPendingRecovery() {
  deleteCookie(RECOVERY_PENDING_COOKIE, { path: '/' })
}

/**
 * Callback tunggal untuk OAuth Google, verifikasi email, dan recovery password.
 * Authorization code ditukar menjadi sesi di server agar cookie Supabase SSR
 * ditulis dengan benar dan token tidak pernah masuk ke log browser.
 *
 * redirectTo dari Supabase sengaja tanpa query string agar cocok dengan
 * daftar Redirect URLs. Tujuan /reset-password ditentukan dari cookie penanda
 * yang ditulis saat meminta reset password, bukan dari query string.
 */
export const Route = createFileRoute('/auth/callback')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const code = url.searchParams.get('code')
        const baseUrl = redirectBase(request)
        const supabase = getSupabaseServerClient()

        const authFailed = code
          ? Boolean((await supabase.auth.exchangeCodeForSession(code)).error)
          : true

        if (authFailed) {
          clearPendingRecovery()
          return Response.redirect(`${baseUrl}/login?authError=callback`, 302)
        }

        const recoveryPending = getCookie(RECOVERY_PENDING_COOKIE) === '1'
        const next = recoveryPending
          ? '/reset-password'
          : safeNextPath(url.searchParams.get('next'))

        if (recoveryPending || next === '/reset-password') {
          clearPendingRecovery()
          setCookie(RECOVERY_COOKIE, '1', {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
            path: '/',
            maxAge: RECOVERY_COOKIE_MAX_AGE,
          })
        }

        return Response.redirect(`${baseUrl}${next}`, 302)
      },
    },
  },
})

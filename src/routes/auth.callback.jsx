import { createFileRoute } from '@tanstack/react-router'
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'

import { isSecureAppUrl, resolveAppUrl } from '../lib/app-url.js'
import { safeNextPath } from '../lib/auth-redirect.js'
import {
  exchangeCallbackError,
  profileCallbackError,
  providerCallbackError,
  validPkceFlowId,
} from '../lib/auth-flow-errors.js'
import { getSupabaseServerClient } from '../../lib/supabase-server.js'

const RECOVERY_COOKIE = 'lh_recovery'
const RECOVERY_PENDING_COOKIE = 'lh_recovery_pending'
const OAUTH_PENDING_COOKIE = 'lh_oauth_pending'
const OAUTH_FLOW_COOKIE = 'lh_oauth_flow'
const RECOVERY_COOKIE_MAX_AGE = 15 * 60
const MAX_CODE_LENGTH = 1024
const NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-cache, no-store, must-revalidate, max-age=0',
  Pragma: 'no-cache',
  Expires: '0',
}

function redirectResponse(url) {
  return new Response(null, {
    status: 302,
    headers: { ...NO_STORE_HEADERS, Location: url },
  })
}

function clearPendingRecovery() {
  deleteCookie(RECOVERY_PENDING_COOKIE, { path: '/' })
}

function clearPendingOAuth() {
  deleteCookie(OAUTH_PENDING_COOKIE, { path: '/' })
  deleteCookie(OAUTH_FLOW_COOKIE, { path: '/' })
}

function redirectToLogin(baseUrl, authError) {
  return redirectResponse(`${baseUrl}/login?authError=${authError}`)
}

function failCallback(baseUrl, authError) {
  clearPendingRecovery()
  clearPendingOAuth()
  return redirectToLogin(baseUrl, authError)
}

function redirectBase() {
  try {
    return resolveAppUrl()
  } catch {
    return null
  }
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
        const baseUrl = redirectBase()
        if (!baseUrl) {
          return new Response('Konfigurasi aplikasi belum lengkap.', {
            status: 503,
            headers: { ...NO_STORE_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' },
          })
        }

        const providerError = url.searchParams.get('error')
        const oauthPending = getCookie(OAUTH_PENDING_COOKIE) === '1'
        const recoveryPending = getCookie(RECOVERY_PENDING_COOKIE) === '1'

        if (providerError) {
          return failCallback(baseUrl, providerCallbackError(providerError))
        }

        const code = url.searchParams.get('code')

        if (!code || code.length > MAX_CODE_LENGTH) {
          return failCallback(baseUrl, 'callback')
        }

        let supabase
        try {
          supabase = getSupabaseServerClient()
        } catch {
          return failCallback(baseUrl, 'auth_config')
        }

        const flowId = validPkceFlowId(getCookie(OAUTH_FLOW_COOKIE))
        let authData
        try {
          const { data, error } = await supabase.auth.exchangeCodeForSession(
            code,
            flowId ? { flowId } : undefined,
          )
          if (error || !data?.user) {
            return failCallback(baseUrl, exchangeCallbackError(error))
          }
          authData = data
        } catch (error) {
          return failCallback(baseUrl, exchangeCallbackError(error))
        }

        clearPendingOAuth()

        if (!recoveryPending) {
          const profileResult = await supabase
            .from('profiles')
            .select('role')
            .eq('id', authData.user.id)
            .maybeSingle()

          const profileErrorCode = profileCallbackError(profileResult, { oauthPending })
          if (profileErrorCode) {
            await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
            return failCallback(baseUrl, profileErrorCode)
          }
        }

        const requestedNext = recoveryPending
          ? '/reset-password'
          : safeNextPath(url.searchParams.get('next'))
        const next =
          !recoveryPending && requestedNext === '/reset-password' ? '/app' : requestedNext

        if (recoveryPending) {
          clearPendingRecovery()
          setCookie(RECOVERY_COOKIE, '1', {
            httpOnly: true,
            sameSite: 'lax',
            secure: isSecureAppUrl(baseUrl),
            path: '/',
            maxAge: RECOVERY_COOKIE_MAX_AGE,
          })
        }

        return redirectResponse(`${baseUrl}${next}`)
      },
    },
  },
})

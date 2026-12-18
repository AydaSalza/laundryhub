/**
 * Pemetaan error alur autentikasi ke kode pendek yang aman ditampilkan di URL
 * dan pesan login. Modul ini murni (tanpa runtime server) agar dapat diuji
 * tanpa database atau Supabase.
 */

const SESSION_FLOW_ERROR_CODES = new Set([
  'pkce_code_verifier_not_found',
  'flow_state_not_found',
  'flow_state_expired',
  'bad_oauth_state',
  'session_not_found',
  'session_expired',
])

const RECOVERABLE_SIGN_OUT_CODES = new Set([
  'refresh_token_not_found',
  'refresh_token_already_used',
  'session_expired',
  'session_not_found',
  'user_not_found',
  'bad_jwt',
])

const PKCE_FLOW_ID_PATTERN = /^[a-zA-Z0-9_-]{8,64}$/

export function providerCallbackError(errorParam) {
  return errorParam === 'access_denied' ? 'auth_cancelled' : 'auth_provider'
}

export function exchangeCallbackError(error) {
  if (!error) return 'auth_exchange'

  const code = typeof error.code === 'string' ? error.code : ''
  const name = typeof error.name === 'string' ? error.name : ''

  if (
    name === 'AuthPKCECodeVerifierMissingError' ||
    SESSION_FLOW_ERROR_CODES.has(code)
  ) {
    return 'auth_session'
  }

  return 'auth_exchange'
}

export function profileCallbackError(profileResult, { oauthPending = false } = {}) {
  const profile = profileResult?.data ?? null
  const error = profileResult?.error ?? null

  if (error) return 'auth_profile_error'
  if (!profile) return 'auth_profile_missing'
  if (profile.role !== 'customer') {
    return oauthPending ? 'google_role' : 'auth_role'
  }

  return null
}

export function validPkceFlowId(value) {
  return typeof value === 'string' && PKCE_FLOW_ID_PATTERN.test(value) ? value : null
}

export function isRecoverableSignOutError(error) {
  if (!error) return true

  const code = typeof error.code === 'string' ? error.code : ''
  const name = typeof error.name === 'string' ? error.name : ''

  if (name === 'AuthSessionMissingError') return true
  if (RECOVERABLE_SIGN_OUT_CODES.has(code)) return true

  return error.status === 401 || error.status === 403 || error.status === 404
}

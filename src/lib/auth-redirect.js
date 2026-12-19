const DEFAULT_NEXT = '/app'
const RESET_PASSWORD = '/reset-password'
const INTERNAL_BASE = 'http://internal.invalid'
const MAX_NEXT_LENGTH = 2048

/**
 * Membersihkan parameter `next` pada callback auth agar tidak menjadi open
 * redirect. Hanya path internal aplikasi yang dikenal yang diizinkan.
 * URL dinormalisasi lebih dulu sehingga trik seperti `/app/../login` atau
 * `//evil.example` ikut ditolak.
 */
export function safeNextPath(value, fallback = DEFAULT_NEXT) {
  if (typeof value !== 'string') return fallback

  const candidate = value.trim()
  if (candidate.length > MAX_NEXT_LENGTH) return fallback
  if (!candidate.startsWith('/') || candidate.startsWith('//')) return fallback
  if (candidate.includes('\\')) return fallback

  let url
  try {
    url = new URL(candidate, INTERNAL_BASE)
  } catch {
    return fallback
  }

  if (url.origin !== INTERNAL_BASE) return fallback

  if (url.pathname === RESET_PASSWORD) return RESET_PASSWORD

  if (url.pathname === DEFAULT_NEXT || url.pathname.startsWith(`${DEFAULT_NEXT}/`)) {
    return `${url.pathname}${url.search}`
  }

  return fallback
}

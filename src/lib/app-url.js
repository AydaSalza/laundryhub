const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

/**
 * Menormalkan APP_URL menjadi origin tunggal. Host non-loopback wajib HTTPS
 * dan URL tidak boleh memiliki path, query, hash, atau kredensial.
 */
export function normalizeAppUrl(value) {
  const candidate = String(value ?? '').trim()
  if (!candidate) return null

  let url
  try {
    url = new URL(candidate)
  } catch {
    return null
  }

  if (url.username || url.password || url.search || url.hash) return null
  if (url.pathname !== '/' && url.pathname !== '') return null

  const isLoopback = LOOPBACK_HOSTS.has(url.hostname.toLowerCase())
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback)) {
    return null
  }

  return url.origin
}

export function resolveAppUrl(
  raw = process.env.APP_URL,
  nodeEnv = process.env.NODE_ENV,
) {
  const value = String(raw ?? '').trim()
  if (!value) {
    if (nodeEnv === 'development' || nodeEnv === 'test') {
      return 'http://localhost:3000'
    }
    throw new Error('APP_URL belum dikonfigurasi')
  }

  const normalized = normalizeAppUrl(value)
  if (!normalized) {
    throw new Error('APP_URL tidak valid')
  }
  return normalized
}

export function isSecureAppUrl(value) {
  return String(value ?? '').trim().startsWith('https://')
}

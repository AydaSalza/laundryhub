const FALLBACK = 'Permintaan gagal, silakan coba lagi'

/**
 * Server function melempar validator Zod sebagai string JSON.
 * Fungsi ini mengubahnya jadi pesan yang bisa dibaca pengguna.
 */
export function errorMessage(error, fallback = FALLBACK) {
  const raw = error?.message
  if (typeof raw !== 'string' || !raw.trim()) return fallback

  if (/expected object, received undefined/i.test(raw)) {
    return 'Data tidak lengkap. Silakan muat ulang halaman lalu coba lagi.'
  }

  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      const messages = parsed
        .map((issue) => (typeof issue?.message === 'string' ? issue.message : null))
        .filter(Boolean)
      return messages.length ? messages.join('; ') : fallback
    }
    if (parsed && typeof parsed.message === 'string') return parsed.message
  } catch {
    // Pesan bukan JSON — pakai pesan asli.
  }

  return raw
}

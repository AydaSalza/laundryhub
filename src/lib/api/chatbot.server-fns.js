import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { ApiError, requireRole } from '@/lib/server/authz.server'

const DEFAULT_AI_SERVICE_URL = 'http://127.0.0.1:8001'
const AI_REQUEST_TIMEOUT_MS = 20000

const chatInputSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Pesan tidak boleh kosong')
    .max(1000, 'Pesan maksimal 1000 karakter'),
})

/**
 * Mengirim pertanyaan pengguna ke layanan FastAPI AI-service secara server-to-server.
 * Hanya peran terverifikasi `customer` dan `employee` yang diizinkan.
 */
export const sendChatMessage = createServerFn({ method: 'POST' })
  .validator(chatInputSchema)
  .handler(async ({ data }) => {
    const { profile } = await requireRole('customer', 'employee')

    const aiServiceUrl = (process.env.AI_SERVICE_URL || DEFAULT_AI_SERVICE_URL).trim()
    const aiServiceToken = (process.env.AI_SERVICE_TOKEN || '').trim()

    if (!aiServiceToken) {
      throw new ApiError('Layanan asisten AI belum dikonfigurasi.', 503)
    }

    const endpoint = `${aiServiceUrl.replace(/\/$/, '')}/chat`

    let response
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Service-Token': aiServiceToken,
        },
        body: JSON.stringify({
          message: data.message,
          role: profile.role,
        }),
        signal: AbortSignal.timeout(AI_REQUEST_TIMEOUT_MS),
      })
    } catch (error) {
      if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
        throw new ApiError(
          'Permintaan ke asisten AI melewati batas waktu. Silakan coba lagi.',
          504,
        )
      }
      throw new ApiError(
        'Layanan asisten AI sedang tidak dapat dihubungi. Silakan coba beberapa saat lagi.',
        503,
      )
    }

    const result = await response.json().catch(() => null)

    if (!response.ok || !result || result.success !== true || typeof result.reply !== 'string') {
      const safeError =
        typeof result?.error === 'string' && result.error.trim()
          ? result.error
          : 'Layanan asisten AI gagal memproses permintaan.'
      throw new ApiError(safeError, response.status >= 400 ? response.status : 502)
    }

    return {
      success: true,
      reply: result.reply,
      mode: result.mode ?? 'llm',
    }
  })

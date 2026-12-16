import { createFileRoute } from '@tanstack/react-router'

const MAX_ITEMS = 20
const HAS_TIMEZONE = /(Z|[+-]\d{2}:?\d{2})$/i

function readItems(body) {
  // Format baru: { items: [{ service_name, quantity }], received_at }
  // Format lama: { service_name, quantity, total_amount, received_at }
  if (Array.isArray(body?.items)) return body.items
  if (body?.service_name !== undefined) {
    return [{ service_name: body.service_name, quantity: body.quantity }]
  }
  return []
}

function errorResponse(message, status) {
  return Response.json({ status: 'error', message }, { status })
}

export const Route = createFileRoute('/api/completion-time')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiUrl =
          process.env.FORECASTING_URL ||
          (process.env.NODE_ENV === 'development'
            ? 'http://127.0.0.1:8000'
            : null)

        if (!apiUrl) {
          return errorResponse('Layanan forecasting belum dikonfigurasi.', 503)
        }

        let body

        try {
          body = await request.json()
        } catch {
          return errorResponse('Format request JSON tidak valid.', 400)
        }

        const rawItems = readItems(body)
        const itemsValid =
          rawItems.length > 0 &&
          rawItems.length <= MAX_ITEMS &&
          rawItems.every(
            (item) =>
              item &&
              typeof item.service_name === 'string' &&
              item.service_name.trim() &&
              typeof item.quantity === 'number' &&
              Number.isFinite(item.quantity) &&
              item.quantity > 0,
          )

        if (!itemsValid) {
          return errorResponse(
            'Data layanan atau jumlah tidak lengkap atau tidak valid.',
            400,
          )
        }

        const receivedAt =
          typeof body?.received_at === 'string' ? body.received_at.trim() : ''

        if (!receivedAt || !Number.isFinite(Date.parse(receivedAt))) {
          return errorResponse('Waktu penerimaan tidak valid.', 400)
        }

        if (!HAS_TIMEZONE.test(receivedAt)) {
          return errorResponse('Waktu penerimaan harus menyertakan zona waktu.', 400)
        }

        try {
          const response = await fetch(
            `${apiUrl.replace(/\/$/, '')}/predict/completion-time`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                items: rawItems.map((item) => ({
                  service_name: item.service_name.trim(),
                  quantity: item.quantity,
                })),
                received_at: receivedAt,
              }),
              cache: 'no-store',
            },
          )

          let result = null
          try {
            result = await response.json()
          } catch {
            result = null
          }

          if (!response.ok) {
            const detail = typeof result?.detail === 'string' ? result.detail : null
            return errorResponse(
              detail || 'Gagal memprediksi waktu penyelesaian.',
              response.status,
            )
          }

          if (!result) {
            return errorResponse('Respons layanan prediksi tidak valid.', 502)
          }

          return Response.json(result, {
            headers: { 'Cache-Control': 'no-store' },
          })
        } catch (error) {
          console.error('Completion Time API error:', error)
          return errorResponse(
            'Layanan prediksi waktu penyelesaian tidak dapat dihubungi.',
            503,
          )
        }
      },
    },
  },
})
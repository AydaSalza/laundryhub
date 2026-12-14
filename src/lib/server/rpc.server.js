import '@tanstack/react-start/server-only'

import { ApiError } from './authz.server.js'
import { resolveErrorStatus } from './rpc-error-status.js'

const KNOWN_ERRORS = [
  ['Akses ditolak', 403],
  ['Pesanan tidak ditemukan', 404],
  ['Pelanggan tidak ditemukan', 400],
  ['Gagal membuat kode pesanan unik', 500],
  ['Item pesanan tidak boleh kosong', 400],
  ['Layanan tidak ditemukan', 400],
  ['Jumlah layanan harus lebih dari nol', 400],
  ['Pesanan yang sudah selesai tidak dapat diubah', 400],
  ['Pesanan dengan pembayaran tidak dapat mengubah layanan', 400],
  ['Status harus berurutan', 400],
  ['Jumlah pembayaran harus lebih dari nol', 400],
  ['Jumlah pembayaran melebihi sisa tagihan', 400],
  ['Filter status tidak valid', 400],
]

export function throwRpcError(error, fallback) {
  if (!error) return

  const message = error.message ?? ''
  const match = KNOWN_ERRORS.find(([needle]) => message.includes(needle))
  const status = match?.[1] ?? resolveErrorStatus(error.code) ?? 500

  // Hanya pesan bisnis yang dikenal yang diteruskan; detail SQL internal
  // tetap diganti dengan pesan fallback yang aman.
  throw new ApiError(match ? message : fallback, status)
}

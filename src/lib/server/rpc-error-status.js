/**
 * Pemetaan kode error PostgreSQL/PostgREST ke status HTTP.
 *
 * Modul ini sengaja tidak mengimpor apa pun dari server runtime sehingga dapat
 * diuji sebagai unit test murni tanpa koneksi database.
 */

const POSTGREST_STATUS = {
  // .single() tidak menemukan baris.
  PGRST116: 404,
  // JWT tidak valid/kedaluwarsa.
  PGRST301: 401,
}

const CONFLICT_CODES = new Set([
  // serialization_failure
  '40001',
  // deadlock_detected
  '40P01',
])

/**
 * @param {unknown} code kode SQLSTATE atau kode error PostgREST
 * @returns {number|null} status HTTP, atau null bila kode tidak tersedia
 */
export function resolveErrorStatus(code) {
  if (typeof code !== 'string' || code.length === 0) return null
  if (POSTGREST_STATUS[code]) return POSTGREST_STATUS[code]

  // insufficient_privilege (termasuk RLS/otorisasi)
  if (code === '42501') return 403
  // no_data_found dari RPC (P0002)
  if (code === 'P0002') return 404
  // Integritas data: unique_violation, foreign_key_violation, dll.
  if (CONFLICT_CODES.has(code) || code.startsWith('23')) return 409
  // Data exception (validasi input) dan raise_exception biasa.
  if (code.startsWith('22') || code === 'P0001') return 400

  // Kode tak dikenal dianggap kegagalan internal.
  return 500
}

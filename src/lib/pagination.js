/**
 * Batas dan perhitungan pagination yang dipakai bersama server function.
 * Modul murni agar dapat diuji tanpa runtime server/database.
 */

/** Ukuran halaman maksimum yang diterima dari klien. */
export const MAX_PAGE_SIZE = 50

/** Ukuran halaman default bila klien tidak mengirimkannya. */
export const DEFAULT_PAGE_SIZE = 8

/** Batas keras jumlah baris per panggilan RPC search_orders_page. */
export const MAX_RPC_LIMIT = 200

/**
 * @param {unknown} value ukuran halaman dari input klien
 * @param {number} fallback nilai bila tidak diisi
 * @returns {number} bilangan bulat 1..MAX_PAGE_SIZE
 */
export function clampPageSize(value, fallback = DEFAULT_PAGE_SIZE) {
  const number = Number(value)
  if (!Number.isFinite(number) || number < 1) {
    return fallback
  }
  return Math.min(Math.floor(number), MAX_PAGE_SIZE)
}

/**
 * @param {unknown} page nomor halaman (1-based)
 * @param {number} pageSize ukuran halaman yang sudah divalidasi
 * @returns {number} offset non-negatif
 */
export function pageOffset(page, pageSize) {
  const number = Number(page)
  const safePage = Number.isFinite(number) && number >= 1 ? Math.floor(number) : 1
  const safeSize = Number.isFinite(pageSize) && pageSize >= 1 ? Math.floor(pageSize) : DEFAULT_PAGE_SIZE
  return (safePage - 1) * safeSize
}

/**
 * Postgres `numeric` dikirim Supabase sebagai string. Helper ini mengubahnya
 * jadi number untuk perhitungan ringan di UI/server function.
 */
export function toNumber(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

export function roundMoney(value) {
  return Math.round((toNumber(value) + Number.EPSILON) * 100) / 100
}

/** Format Rupiah: `formatRupiah(7000)` → "Rp7.000". */
export function formatRupiah(value, { precise = false } = {}) {
  const amount = roundMoney(value)
  const hasFraction = !Number.isInteger(amount)

  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: precise && hasFraction ? 2 : 0,
    maximumFractionDigits: precise ? 2 : 0,
  }).format(amount)
}

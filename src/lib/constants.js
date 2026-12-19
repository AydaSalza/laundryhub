/** Konstanta yang dipakai bersama frontend dan server function. */

export const ROLES = ['owner', 'employee', 'customer']

export const ORDER_STATUSES = [
  'received',
  'washing',
  'drying',
  'ironing',
  'completed',
]

export const PAYMENT_METHODS = ['cash', 'transfer', 'qris']

export const SERVICE_UNITS = ['kg', 'pcs', 'pasang']

/** Label tampilan (bahasa Indonesia) — boleh dipakai langsung di UI. */
export const ORDER_STATUS_LABELS = {
  received: 'Diterima',
  washing: 'Dicuci',
  drying: 'Dikeringkan',
  ironing: 'Disetrika',
  completed: 'Selesai',
}

export const PAYMENT_METHOD_LABELS = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
}

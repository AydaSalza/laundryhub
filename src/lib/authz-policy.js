/**
 * Kebijakan peran murni agar dapat diuji tanpa session/database.
 * Dipakai oleh requireRole() di authz.server.js.
 */

/**
 * @param {unknown} role role profil pengguna (bisa null bila profil belum ada)
 * @param {readonly string[]} allowedRoles daftar role yang diizinkan
 * @returns {boolean}
 */
export function hasAllowedRole(role, allowedRoles) {
  if (typeof role !== 'string' || role.length === 0) return false
  return allowedRoles.includes(role)
}

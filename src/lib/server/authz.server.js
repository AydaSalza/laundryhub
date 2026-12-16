import '@tanstack/react-start/server-only'

import { hasAllowedRole } from '../../lib/authz-policy.js'
import { getSupabaseServerClient } from '../../../lib/supabase-server.js'
import { resolveErrorStatus } from './rpc-error-status.js'

/** Error yang aman dikirim ke frontend (tanpa detail query/internal). */
export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function getCurrentSession() {
  const supabase = getSupabaseServerClient()

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return { user: null, profile: null, supabase }
  }

  // RLS mengizinkan pengguna membaca profilnya sendiri.
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role, created_at')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    throw new ApiError('Gagal memuat profil pengguna', 500)
  }

  return {
    user: { id: user.id, email: user.email ?? null },
    profile: profile ?? null,
    supabase,
  }
}

export async function requireUser() {
  const session = await getCurrentSession()

  if (!session.user || !session.profile) {
    throw new ApiError('Anda harus login terlebih dahulu', 401)
  }

  return session
}

export async function requireRole(...allowedRoles) {
  const session = await requireUser()

  if (!hasAllowedRole(session.profile.role, allowedRoles)) {
    throw new ApiError('Akses ditolak untuk peran Anda', 403)
  }

  return session
}

export function throwIfError(error, message = 'Operasi database gagal', status) {
  if (!error) return
  throw new ApiError(message, status ?? resolveErrorStatus(error.code) ?? 500)
}

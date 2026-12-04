import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import {
  ApiError,
  getCurrentSession,
  requireRole,
  requireUser,
  throwIfError,
} from '@/lib/server/authz.server'

/** Session + profil pengguna yang sedang login (null bila belum login). */
export const getSession = createServerFn({ method: 'GET' }).handler(async () => {
  const { user, profile } = await getCurrentSession()
  return { user, profile }
})

export const signIn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      email: z.email().transform((value) => value.trim().toLowerCase()),
      password: z.string().min(6),
    }),
  )
  .handler(async ({ data }) => {
    const { getSupabaseServerClient } = await import(
      '../../../lib/supabase-server.js'
    )
    const supabase = getSupabaseServerClient()

    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    })

    throwIfError(error, 'Email atau password salah')

    const {
      data: { user },
    } = await supabase.auth.getUser()

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, full_name, phone, role, created_at')
      .eq('id', authData.user.id)
      .maybeSingle()

    return {
      user: { id: user?.id ?? authData.user.id, email: user?.email ?? data.email },
      profile,
    }
  })

/**
 * Employee membuatkan akun pelanggan yang belum punya akun (walk-in).
 * Owner tidak memiliki akses ke fungsi ini. Memakai Admin API karena employee
 * tidak boleh menginsert auth.users ataupun profil orang lain lewat RLS.
 * Trigger handle_new_user() mengisi profil dengan role 'customer' otomatis.
 *
 * Kata sandi sementara dikembalikan HANYA sekali pada respons ini.
 */
export const createCustomerByStaff = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      fullName: z.string().min(2).max(150),
      email: z.email().transform((value) => value.trim().toLowerCase()),
      phone: z.string().max(30).optional(),
    }),
  )
  .handler(async ({ data }) => {
    await requireRole('employee')

    const { getSupabaseAdminClient } = await import(
      '../../../lib/supabase-admin.js'
    )
    const { randomBytes } = await import('node:crypto')
    const admin = getSupabaseAdminClient()

    const temporaryPassword = `${randomBytes(9).toString('base64url')}Aa1!`

    const { data: created, error } = await admin.auth.admin.createUser({
      email: data.email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: {
        full_name: data.fullName.trim(),
        phone: data.phone?.trim() || null,
      },
    })

    if (error) {
      const isDuplicate =
        error.code === 'email_exists' ||
        /already|registered|exists/i.test(error.message ?? '')
      throw new ApiError(
        isDuplicate ? 'Email sudah digunakan' : 'Gagal membuat akun pelanggan',
        400,
      )
    }

    if (!created.user) {
      throw new ApiError('Gagal membuat akun pelanggan', 400)
    }

    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('id, full_name, phone, role, created_at')
      .eq('id', created.user.id)
      .maybeSingle()

    if (profileError || !profile || profile.role !== 'customer') {
      throw new ApiError('Profil pelanggan gagal dibuat', 400)
    }

    return { ...profile, email: created.user.email, temporaryPassword }
  })

/** Daftar owner & karyawan — owner saja. */
export const listStaff = createServerFn({ method: 'GET' }).handler(async () => {
  const { supabase } = await requireRole('owner')

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role, created_at')
    .in('role', ['owner', 'employee'])
    .order('full_name', { ascending: true })

  throwIfError(error, 'Gagal memuat karyawan')
  return data ?? []
})

export const signOut = createServerFn({ method: 'POST' }).handler(async () => {
  const { getSupabaseServerClient } = await import(
    '../../../lib/supabase-server.js'
  )
  const supabase = getSupabaseServerClient()

  const { error } = await supabase.auth.signOut()
  throwIfError(error, 'Gagal keluar')

  return { ok: true }
})

export const updateMyProfile = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      fullName: z.string().min(2).max(150).optional(),
      phone: z.string().max(30).nullable().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { supabase, user } = await requireUser()

    const patch = {}
    if (data.fullName !== undefined) patch.full_name = data.fullName
    if (data.phone !== undefined) patch.phone = data.phone

    const { data: profile, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', user.id)
      .select('id, full_name, phone, role, created_at')
      .single()

    throwIfError(error, 'Gagal memperbarui profil')
    return profile
  })

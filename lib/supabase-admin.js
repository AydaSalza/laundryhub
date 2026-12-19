import 'dotenv/config'
import '@tanstack/react-start/server-only'

import { createClient } from '@supabase/supabase-js'

/**
 * Supabase Admin client — SERVER ONLY.
 *
 * Dipakai hanya untuk operasi yang tidak bisa dilakukan dengan JWT pengguna,
 * misalnya membuat akun pelanggan oleh karyawan atau akun employee oleh owner.
 * Secret key TIDAK boleh
 * diekspor ke variabel VITE_* atau diimpor dari file client mana pun.
 */
export function getSupabaseAdminClient() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL
  const secretKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !secretKey) {
    throw new Error('SUPABASE_SECRET_KEY belum diisi (server only)')
  }

  return createClient(supabaseUrl, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

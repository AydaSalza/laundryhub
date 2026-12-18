import 'dotenv/config'
import '@tanstack/react-start/server-only'

import { createServerClient } from '@supabase/ssr'
import {
  deleteCookie,
  getCookie,
  getCookies,
  setCookie,
  setResponseHeader,
} from '@tanstack/react-start/server'

/**
 * Supabase client untuk server function / route handler.
 *
 * Session diambil dari cookie yang ditulis createBrowserClient, sehingga
 * JWT pengguna ikut terkirim ke PostgREST dan RLS mengevaluasi hak akses.
 * Tidak ada service_role key di sini: privilege ditentukan RLS, bukan kode.
 */
export function getSupabaseServerClient() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !publishableKey) {
    throw new Error('Supabase environment variables are missing!')
  }

  const configuredAppUrl = (process.env.APP_URL || '').trim()
  const secureCookies = configuredAppUrl
    ? configuredAppUrl.startsWith('https://')
    : process.env.NODE_ENV === 'production'

  return createServerClient(supabaseUrl, publishableKey, {
    cookieOptions: {
      path: '/',
      sameSite: 'lax',
      secure: secureCookies,
      httpOnly: false,
    },
    cookies: {
      getAll() {
        return Object.entries(getCookies()).map(([name, value]) => ({
          name,
          value,
        }))
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value, options } of cookiesToSet) {
          if (!value || (options?.maxAge ?? 1) <= 0) {
            deleteCookie(name, options)
          } else {
            setCookie(name, value, options)
          }
        }
        for (const [name, value] of Object.entries(headers ?? {})) {
          setResponseHeader(name, value)
        }
      },
    },
  })
}

/** Helper satu baris untuk kode yang hanya butuh cookie tertentu. */
export const readCookie = getCookie

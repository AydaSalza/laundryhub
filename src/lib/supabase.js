import { createBrowserClient } from '@supabase/ssr'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL

const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error('Supabase environment variables are missing!')
}

/**
 * Client browser. Cookies auth ditulis oleh @supabase/ssr sehingga sesi
 * bisa dibaca ulang oleh server function lewat lib/supabase-server.js.
 * Jangan memakai service_role key di sini — RLS harus tetap berlaku.
 */
export const supabase = createBrowserClient(supabaseUrl, supabasePublishableKey)

/**
 * Supabase client helper placeholder.
 * Add `@supabase/supabase-js` and configure VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
 * in `.env.local` when connecting a live database.
 */

export interface SupabaseConfig {
  url: string
  anonKey: string
  isConfigured: boolean
}

export function getSupabaseConfig(): SupabaseConfig {
  const url = import.meta.env.VITE_SUPABASE_URL ?? ''
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

  return {
    url,
    anonKey,
    isConfigured: Boolean(url && anonKey),
  }
}

export function isSupabaseReady(): boolean {
  return getSupabaseConfig().isConfigured
}

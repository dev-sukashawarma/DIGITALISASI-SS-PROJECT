import { createServerClient } from '@supabase/ssr'
import { SESSION_COOKIE_MAX_AGE_SEC } from './password-policy'

const cookieDomain = process.env.NEXT_PUBLIC_COOKIE_DOMAIN || undefined

type CookieToSet = { name: string; value: string; options?: Record<string, unknown> }

/**
 * Buat server client untuk middleware / RSC.
 * `getAll`/`setAll` di-inject oleh pemanggil (next/headers cookies, atau request/response middleware).
 */
export function createSupabaseServerClient(
  cookieAdapter: {
    getAll: () => { name: string; value: string }[]
    setAll: (cookies: CookieToSet[]) => void
  },
  options?: { maxAge?: number }
) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://khpkoreaaucvyqfhynfq.supabase.co'
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

  return createServerClient(
    url,
    anonKey,
    {
      cookieOptions: {
        domain: cookieDomain,
        path: '/',
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: options?.maxAge ?? SESSION_COOKIE_MAX_AGE_SEC,
      },
      cookies: {
        getAll: cookieAdapter.getAll,
        setAll: cookieAdapter.setAll,
      },
    }
  )
}

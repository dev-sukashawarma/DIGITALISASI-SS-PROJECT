// @ts-nocheck
import { NextResponse, type NextRequest } from 'next/server'
import {
  createSupabaseServerClient,
  enforceAppAccess,
  hasActiveSessionCookieWrite,
  resolveUserId,
  type CapturedCookieItem,
} from '@suka/auth'

async function refreshOAuthSessionCookies(request: NextRequest): Promise<NextResponse> {
  const response = NextResponse.next()
  // Anti-clickjacking wajib di halaman consent OAuth 2.1.
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('Content-Security-Policy', "frame-ancestors 'none'")
  response.headers.set('Cache-Control', 'no-store')

  if (request.method !== 'GET') return response
  const allCookies = request.cookies.getAll()
  if (!allCookies.some((c) => c.name.startsWith('sb-'))) return response

  // Refresh cookie SSO Supabase secara aman di middleware (tanpa redirect ke Portal)
  // agar RSC /oauth/authorize tidak merotasi refresh token tanpa bisa menulis Set-Cookie.
  const capturedCookies: CapturedCookieItem[] = []
  const supabase = createSupabaseServerClient({
    getAll: () => allCookies,
    setAll: (cookiesToSet) => {
      if (!hasActiveSessionCookieWrite(cookiesToSet)) return
      cookiesToSet.forEach(({ name, value, options }) => {
        capturedCookies.push({ name, value, options })
        response.cookies.set(name, value, options as Parameters<typeof response.cookies.set>[2])
      })
    },
  })

  try {
    await resolveUserId(supabase, process.env.SUPABASE_JWT_SECRET, {
      cookies: allCookies,
      isPrefetch: false,
      getCapturedCookies: () => capturedCookies,
      replayCookies: (replayed) => {
        if (!hasActiveSessionCookieWrite(replayed)) return
        replayed.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options as Parameters<typeof response.cookies.set>[2])
        })
      },
    })
  } catch {
    // Tetap tampilkan halaman /oauth/authorize (fallback form login inline).
  }

  return response
}

export async function middleware(request: NextRequest) {
  // Rute publik → langsung lolos tanpa cek auth
  if (request.nextUrl.pathname.startsWith('/public/')) {
    return NextResponse.next()
  }

  // SUKA Bot: route memeriksa sesi + is_owner_or_admin() sendiri. enforceAppAccess
  // akan me-redirect role owner (tak punya admin-dashboard di ROLE_APP_ACCESS) dan
  // preflight CORS dari portal.
  if (request.nextUrl.pathname.startsWith('/api/asisten/')) {
    return NextResponse.next()
  }

  // Hermes Agent (VPS): route memeriksa kunci API per bot sendiri
  // (lib/hermes/server/autentikasi). Tanpa bypass ini enforceAppAccess me-redirect
  // panggilan tanpa cookie ke portal.
  if (request.nextUrl.pathname.startsWith('/api/hermes/')) {
    return NextResponse.next()
  }

  // MCP Connector OAuth 2.1 (ChatGPT / Claude):
  // - /oauth/* mendapat header anti-clickjacking + refresh cookie SSO aman tanpa redirect Portal.
  // - /api/mcp, /api/oauth/*, /.well-known/* memeriksa token/OAuth sendiri.
  const p = request.nextUrl.pathname
  if (p.startsWith('/oauth/')) {
    return refreshOAuthSessionCookies(request)
  }
  if (
    p === '/api/mcp' ||
    p.startsWith('/api/mcp/') ||
    p.startsWith('/api/oauth/') ||
    p.startsWith('/.well-known/')
  ) {
    return NextResponse.next()
  }

  // Skip enforceAppAccess untuk localhost development
  if (request.nextUrl.hostname === 'localhost') {
    return undefined
  }
  return enforceAppAccess(request, 'admin-dashboard', { rootRewritePath: '/dashboard' })
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|login|public/|manifest.webmanifest|sw.js|workbox-|icons/|.*\\.(?:js|css|map|png|jpg|jpeg|svg|webp|gif|ico|woff2?|ttf|otf)$).*)'],
}

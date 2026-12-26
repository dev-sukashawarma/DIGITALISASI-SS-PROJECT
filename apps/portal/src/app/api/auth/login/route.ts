import { NextResponse, type NextRequest } from 'next/server'
import {
  LOGIN_MAX_IDENTIFIER_FAILS,
  LOGIN_RATE_LIMIT_WINDOW_MIN,
  LONG_LIVED_COOKIE_MAX_AGE_SEC,
  SESSION_COOKIE_MAX_AGE_SEC,
  checkAuthRateLimit,
  createSupabaseServerClient,
  createSupabaseServiceClient,
  enforceMinimumAuthDelay,
  extractClientIp,
  getOutletStaff,
  isExemptFromPasswordChange,
  isTrustedAuthOrigin,
  recordAuthAttempt,
  requiresPasswordChange,
  resolveLoginCandidates,
} from '@suka/auth'

type LoginBody = {
  identifier?: unknown
  password?: unknown
  company_url?: unknown
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now()

  if (!isTrustedAuthOrigin(request.headers.get('origin'), request.nextUrl.origin)) {
    return NextResponse.json(
      { ok: false, error: 'Permintaan tidak diizinkan.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  let body: LoginBody
  try {
    body = (await request.json()) as LoginBody
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Format permintaan tidak valid.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const rawIdentifier = typeof body.identifier === 'string' ? body.identifier : ''
  const rawPassword = typeof body.password === 'string' ? body.password : ''
  const honeypot = typeof body.company_url === 'string' ? body.company_url.trim() : ''

  const cleanId = rawIdentifier.trim()
  const cleanPassword = rawPassword.trim()

  if (!cleanId || !cleanPassword || cleanId.length > 160 || rawPassword.length > 256) {
    await enforceMinimumAuthDelay(startedAt)
    return NextResponse.json(
      { ok: false, error: 'Email atau kata sandi salah.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const clientIp = extractClientIp(request.headers)
  const serviceClient = createSupabaseServiceClient()

  // Honeypot terisi -> bot otomatis. Catat percobaan gagal & balas error generik.
  if (honeypot.length > 0) {
    await recordAuthAttempt(clientIp, cleanId, false, serviceClient)
    await enforceMinimumAuthDelay(startedAt)
    return NextResponse.json(
      { ok: false, error: 'Email atau kata sandi salah.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  // Cek rate-limit per akun & per IP sebelum memanggil GoTrue
  const rateStatus = await checkAuthRateLimit(clientIp, cleanId, serviceClient)
  if (!rateStatus.allowed) {
    const waitMinutes = Math.max(1, Math.ceil(rateStatus.retryAfterSec / 60))
    return NextResponse.json(
      {
        ok: false,
        error: `Terlalu banyak percobaan gagal (maks. ${LOGIN_MAX_IDENTIFIER_FAILS}× dalam ${LOGIN_RATE_LIMIT_WINDOW_MIN} menit). Demi keamanan, silakan tunggu sekitar ${waitMinutes} menit lalu coba kembali.`,
      },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store',
          'Retry-After': String(rateStatus.retryAfterSec),
        },
      }
    )
  }

  const pendingCookies: Array<{ name: string; value: string; options?: Record<string, unknown> }> = []

  const supabase = createSupabaseServerClient({
    getAll: () => request.cookies.getAll(),
    setAll: (cookies) => {
      pendingCookies.length = 0
      for (const cookie of cookies) {
        pendingCookies.push(cookie)
      }
    },
  })

  const candidateEmails = await resolveLoginCandidates(cleanId, serviceClient)
  const passwordVariants = rawPassword !== cleanPassword ? [cleanPassword, rawPassword] : [cleanPassword]

  let authUser: { id: string } | null = null

  outer: for (const candidate of candidateEmails) {
    for (const pwd of passwordVariants) {
      const res = await supabase.auth.signInWithPassword({ email: candidate, password: pwd })
      if (!res.error && res.data?.user) {
        authUser = res.data.user
        break outer
      }
    }
  }

  if (!authUser) {
    await recordAuthAttempt(clientIp, cleanId, false, serviceClient)
    const afterStatus = await checkAuthRateLimit(clientIp, cleanId, serviceClient)
    await enforceMinimumAuthDelay(startedAt)

    if (!afterStatus.allowed) {
      const waitMinutes = Math.max(1, Math.ceil(afterStatus.retryAfterSec / 60))
      return NextResponse.json(
        {
          ok: false,
          error: `Terlalu banyak percobaan gagal (maks. ${LOGIN_MAX_IDENTIFIER_FAILS}× dalam ${LOGIN_RATE_LIMIT_WINDOW_MIN} menit). Akun terkunci sementara, silakan tunggu sekitar ${waitMinutes} menit lalu coba kembali.`,
        },
        {
          status: 429,
          headers: {
            'Cache-Control': 'no-store',
            'Retry-After': String(afterStatus.retryAfterSec),
          },
        }
      )
    }

    const hint = !cleanId.includes('@')
      ? ' Jika Anda admin/owner/leader/regional manager, gunakan email lengkap.'
      : ''
    const remainNote = ` (Sisa percobaan: ${afterStatus.remainingAttempts}× sebelum terkunci ${LOGIN_RATE_LIMIT_WINDOW_MIN} menit.)`
    return NextResponse.json(
      { ok: false, error: `Email atau kata sandi salah.${hint}${remainNote}` },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  // Verifikasi profil & status aktif staff di server sebelum mengeluarkan cookie sesi
  const { staff } = await getOutletStaff(supabase, authUser.id)

  if (!staff) {
    await supabase.auth.signOut().catch(() => {})
    await enforceMinimumAuthDelay(startedAt)
    return NextResponse.json(
      { ok: false, error: 'Akun Anda belum terdaftar sebagai staff. Hubungi admin.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  if (staff.status !== 'active') {
    await supabase.auth.signOut().catch(() => {})
    await enforceMinimumAuthDelay(startedAt)
    return NextResponse.json(
      { ok: false, error: 'Akun Anda nonaktif. Hubungi admin untuk mengaktifkan kembali.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  await recordAuthAttempt(clientIp, cleanId, true, serviceClient)

  const mustChangePassword = requiresPasswordChange(staff)
  const targetMaxAge = isExemptFromPasswordChange(staff)
    ? LONG_LIVED_COOKIE_MAX_AGE_SEC
    : SESSION_COOKIE_MAX_AGE_SEC

  const response = NextResponse.json(
    { ok: true, role: staff.role, mustChangePassword },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  )

  const cookieDomain = process.env.NEXT_PUBLIC_COOKIE_DOMAIN || undefined
  const securePart = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  const activeNames = new Set(
    pendingCookies
      .filter((c) => Boolean(c.value) && !(typeof c.options?.maxAge === 'number' && c.options.maxAge <= 0))
      .map((c) => c.name)
  )

  const cleanupNames = new Set<string>(['_suka_gate'])
  for (const { name } of request.cookies.getAll()) {
    if (name.startsWith('sb-') || name === '_suka_gate') cleanupNames.add(name)
  }
  for (const { name } of pendingCookies) {
    const match = /^(sb-[a-z0-9_-]+-auth-token)(?:\.\d+)?$/i.exec(name)
    if (match) {
      cleanupNames.add(match[1])
      for (let i = 0; i <= 5; i++) cleanupNames.add(`${match[1]}.${i}`)
    }
  }

  for (const name of cleanupNames) {
    if (activeNames.has(name)) continue
    response.cookies.set(name, '', {
      path: '/',
      ...(cookieDomain ? { domain: cookieDomain } : {}),
      maxAge: 0,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    })
  }

  for (const { name, value, options } of pendingCookies) {
    if (!activeNames.has(name)) continue
    response.cookies.set(name, value, {
      ...(options as Parameters<typeof response.cookies.set>[2]),
      maxAge: targetMaxAge,
    })
  }

  // Append penghapusan host-only PALING AKHIR setelah seluruh response.cookies.set selesai
  if (cookieDomain) {
    for (const name of cleanupNames) {
      response.headers.append('Set-Cookie', `${name}=; Path=/; Max-Age=0; SameSite=Lax${securePart}`)
    }
  }

  return response
}

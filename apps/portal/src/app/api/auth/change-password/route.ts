import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import {
  GATE_COOKIE,
  LOGIN_MAX_IDENTIFIER_FAILS,
  LOGIN_RATE_LIMIT_WINDOW_MIN,
  LONG_LIVED_COOKIE_MAX_AGE_SEC,
  SESSION_COOKIE_MAX_AGE_SEC,
  checkAuthRateLimit,
  createSupabaseServerClient,
  createSupabaseServiceClient,
  enforceMinimumAuthDelay,
  extractClientIp,
  getVerifiedUserId,
  isExemptFromPasswordChange,
  isTrustedAuthOrigin,
  recordAuthAttempt,
  validatePasswordStrength,
} from '@suka/auth'

type ChangePasswordBody = {
  currentPassword?: unknown
  newPassword?: unknown
  confirmPassword?: unknown
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now()

  if (!isTrustedAuthOrigin(request.headers.get('origin'), request.nextUrl.origin)) {
    return NextResponse.json(
      { ok: false, error: 'Permintaan tidak diizinkan.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  let body: ChangePasswordBody
  try {
    body = (await request.json()) as ChangePasswordBody
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Format permintaan tidak valid.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : ''

  if (!currentPassword || !newPassword || !confirmPassword) {
    return NextResponse.json(
      { ok: false, error: 'Semua kolom kata sandi wajib diisi.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  if (newPassword !== confirmPassword) {
    return NextResponse.json(
      { ok: false, error: 'Konfirmasi kata sandi baru tidak cocok.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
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

  const userId = await getVerifiedUserId(supabase, request.cookies.getAll())
  if (!userId) {
    return NextResponse.json(
      { ok: false, error: 'Sesi Anda sudah berakhir. Silakan login kembali.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const { data: userRes, error: userErr } = await supabase.auth.getUser()
  const authUser = userRes?.user
  if (userErr || !authUser?.email || authUser.id !== userId) {
    return NextResponse.json(
      { ok: false, error: 'Sesi Anda tidak valid. Silakan login kembali.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const serviceClient = createSupabaseServiceClient()
  const db = serviceClient ?? supabase
  const { data: staff, error: staffErr } = await db
    .from('outlet_staff')
    .select('id, name, username, email, role, status, account_category, must_change_password')
    .eq('id', authUser.id)
    .maybeSingle()

  if (staffErr || !staff || staff.status !== 'active') {
    return NextResponse.json(
      { ok: false, error: 'Akun staff tidak ditemukan atau sudah nonaktif.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const validation = validatePasswordStrength(newPassword, {
    oldPassword: currentPassword,
    username: staff.username,
    email: authUser.email || staff.email,
  })
  if (!validation.valid) {
    return NextResponse.json(
      { ok: false, error: validation.errors[0], errors: validation.errors },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const clientIp = extractClientIp(request.headers)
  const rateKey = `pwd:${authUser.email.toLowerCase()}`
  const rateStatus = await checkAuthRateLimit(clientIp, rateKey, serviceClient)
  if (!rateStatus.allowed) {
    const waitMinutes = Math.max(1, Math.ceil(rateStatus.retryAfterSec / 60))
    return NextResponse.json(
      {
        ok: false,
        error: `Terlalu banyak percobaan gagal (maks. ${LOGIN_MAX_IDENTIFIER_FAILS}× dalam ${LOGIN_RATE_LIMIT_WINDOW_MIN} menit). Silakan tunggu sekitar ${waitMinutes} menit lalu coba kembali.`,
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

  // Verifikasi kata sandi lama memakai client sementara agar cookie sesi tidak berubah saat gagal
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://khpkoreaaucvyqfhynfq.supabase.co'
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  const verifyClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const verifyRes = await verifyClient.auth.signInWithPassword({
    email: authUser.email,
    password: currentPassword,
  })

  if (verifyRes.error || !verifyRes.data?.user || verifyRes.data.user.id !== authUser.id) {
    await recordAuthAttempt(clientIp, rateKey, false, serviceClient)
    const afterStatus = await checkAuthRateLimit(clientIp, rateKey, serviceClient)
    await enforceMinimumAuthDelay(startedAt)
    if (!afterStatus.allowed) {
      const waitMinutes = Math.max(1, Math.ceil(afterStatus.retryAfterSec / 60))
      return NextResponse.json(
        {
          ok: false,
          error: `Terlalu banyak percobaan gagal (maks. ${LOGIN_MAX_IDENTIFIER_FAILS}× dalam ${LOGIN_RATE_LIMIT_WINDOW_MIN} menit). Silakan tunggu sekitar ${waitMinutes} menit lalu coba kembali.`,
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
    return NextResponse.json(
      {
        ok: false,
        error: `Kata sandi lama tidak sesuai. (Sisa percobaan: ${afterStatus.remainingAttempts}× sebelum terkunci ${LOGIN_RATE_LIMIT_WINDOW_MIN} menit.)`,
      },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  // Update kata sandi di Supabase Auth
  if (serviceClient) {
    const { error: updateErr } = await serviceClient.auth.admin.updateUserById(authUser.id, {
      password: newPassword,
    })
    if (updateErr) {
      return NextResponse.json(
        { ok: false, error: 'Gagal memperbarui kata sandi. Silakan coba lagi.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      )
    }
  } else {
    const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword })
    if (updateErr) {
      return NextResponse.json(
        { ok: false, error: 'Gagal memperbarui kata sandi. Silakan coba lagi.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      )
    }
  }

  // Buat sesi baru di browser ini dengan kata sandi baru, lalu cabut semua sesi perangkat lain
  pendingCookies.length = 0
  const reLogin = await supabase.auth.signInWithPassword({
    email: authUser.email,
    password: newPassword,
  })
  if (!reLogin.error && reLogin.data?.session) {
    try {
      await supabase.auth.signOut({ scope: 'others' })
    } catch {
      // Tetap lanjutkan pembaruan flag agar user tidak terjebak
    }
  }

  // Update flag must_change_password = false dan password_changed_at = now()
  const changedAt = new Date().toISOString()
  const { error: flagErr } = await db
    .from('outlet_staff')
    .update({
      must_change_password: false,
      password_changed_at: changedAt,
    })
    .eq('id', authUser.id)

  if (flagErr) {
    return NextResponse.json(
      { ok: false, error: 'Kata sandi berubah, tetapi status akun gagal diperbarui. Hubungi admin.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  await recordAuthAttempt(clientIp, rateKey, true, serviceClient)

  // Catat audit log (best-effort)
  try {
    await db.from('staff_activity_logs').insert({
      staff_id: authUser.id,
      action_type: 'RESET_PASSWORD',
      title: 'Pembaruan Kata Sandi Wajib',
      description: 'Pengguna memperbarui kata sandi melalui portal SSO dan sesi perangkat lain dicabut.',
      actor_id: authUser.id,
      actor_name: staff.name || staff.username || authUser.email,
      metadata: {
        ip: clientIp,
        user_agent: request.headers.get('user-agent') || null,
        changed_at: changedAt,
      },
    })
  } catch {
    // Jangan ganggu alur user bila log gagal ditulis
  }

  const response = NextResponse.json(
    { ok: true, role: staff.role },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  )

  const cookieDomain = process.env.NEXT_PUBLIC_COOKIE_DOMAIN || undefined
  const securePart = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  const targetMaxAge = isExemptFromPasswordChange(staff)
    ? LONG_LIVED_COOKIE_MAX_AGE_SEC
    : SESSION_COOKIE_MAX_AGE_SEC

  const activeNames = new Set(
    pendingCookies
      .filter((c) => Boolean(c.value) && !(typeof c.options?.maxAge === 'number' && c.options.maxAge <= 0))
      .map((c) => c.name)
  )

  // Bersihkan cookie gate lama (dan cookie sesi lama yang tidak aktif) agar middleware langsung baca status terbaru
  const cleanupNames = new Set<string>([GATE_COOKIE])
  for (const { name } of request.cookies.getAll()) {
    if (name.startsWith('sb-') || name === GATE_COOKIE) cleanupNames.add(name)
  }
  for (const name of cleanupNames) {
    if (activeNames.has(name) && name !== GATE_COOKIE) continue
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

  // Hapus host-only gate cookie & sesi lama supaya tidak menutupi cookie domain baru
  if (cookieDomain) {
    response.headers.append('Set-Cookie', `${GATE_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${securePart}`)
    for (const name of cleanupNames) {
      if (name === GATE_COOKIE) continue
      response.headers.append('Set-Cookie', `${name}=; Path=/; Max-Age=0; SameSite=Lax${securePart}`)
    }
  }

  return response
}

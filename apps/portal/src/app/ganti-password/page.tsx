'use client'

import { useState, useMemo, FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
  BrandProvider,
  createSupabaseBrowserClient,
  evaluatePasswordChecks,
  safeTrustedReturnUrl,
  useBrand,
} from '@suka/auth'
import { Button, Input } from '@suka/design-system'
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
} from 'lucide-react'

export default function GantiPasswordPage() {
  return (
    <BrandProvider>
      <GantiPasswordForm />
    </BrandProvider>
  )
}

function GantiPasswordForm() {
  const { brandName, brandLogo } = useBrand()
  const router = useRouter()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  const checks = useMemo(() => evaluatePasswordChecks(newPassword), [newPassword])
  const allChecksPass =
    checks.minLength &&
    checks.hasLower &&
    checks.hasUpper &&
    checks.hasNumber &&
    checks.hasSymbol
  const matchesConfirm = newPassword.length > 0 && newPassword === confirmPassword
  const differentFromOld = currentPassword.length > 0 && newPassword !== currentPassword
  const canSubmit = !loading && !success && allChecksPass && matchesConfirm && differentFromOld

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setError(null)
    setLoading(true)

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      })

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        role?: string
        error?: string
      }

      if (!res.ok || !payload.ok) {
        setLoading(false)
        setError(payload.error || 'Gagal memperbarui kata sandi.')
        return
      }

      setSuccess(true)

      const host = typeof window !== 'undefined' ? window.location.hostname : ''
      const isLocal = host.includes('localhost') || host.includes('127.0.0.1')

      if (payload.role && ['mitra', 'korlap'].includes(payload.role)) {
        const adminUrl =
          process.env.NEXT_PUBLIC_APP_URL_ADMIN_DASHBOARD ||
          (isLocal ? 'http://localhost:3005' : 'https://admin.sukashawarma.com')
        setTimeout(() => {
          window.location.href = adminUrl
        }, 700)
        return
      }

      const rawNext =
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('next') : null
      const safeNext = safeTrustedReturnUrl(rawNext, isLocal)

      setTimeout(() => {
        if (safeNext) {
          window.location.href = safeNext
        } else {
          router.replace('/launcher')
          router.refresh()
        }
      }, 700)
    } catch {
      setLoading(false)
      setError('Gagal terhubung ke server. Periksa koneksi internet Anda lalu coba kembali.')
    }
  }

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    const supabase = createSupabaseBrowserClient()
    try {
      await Promise.race([
        Promise.allSettled([
          fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store' }),
          supabase.auth.signOut(),
        ]),
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ])
    } catch {}
    router.replace('/')
    router.refresh()
  }

  const rules = [
    { ok: checks.minLength, label: 'Minimal 8 karakter' },
    { ok: checks.hasUpper, label: 'Minimal 1 huruf besar (A-Z)' },
    { ok: checks.hasLower, label: 'Minimal 1 huruf kecil (a-z)' },
    { ok: checks.hasNumber, label: 'Minimal 1 angka (0-9)' },
    { ok: checks.hasSymbol, label: 'Minimal 1 simbol (!@#$%^&*)' },
  ]

  return (
    <main className="min-h-[100dvh] w-full flex items-center justify-center bg-suka-cream bg-grain p-4 sm:p-6 overflow-y-auto relative">
      <div className="absolute top-[-15%] left-[-15%] w-[55vw] h-[55vw] rounded-full bg-suka-orange/15 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-15%] right-[-15%] w-[55vw] h-[55vw] rounded-full bg-suka-brown/10 blur-[120px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-xl border border-suka-gray-200 p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-suka-cream rounded-2xl p-1.5 border border-suka-gray-200 flex items-center justify-center overflow-hidden shrink-0">
            <img
              src={brandLogo || '/logo.png'}
              alt={brandName || 'Suka Shawarma'}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-suka-orange">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Pembaruan Keamanan Wajib</span>
            </div>
            <h1 className="text-xl font-black text-suka-brown font-display leading-tight">
              Perbarui Kata Sandi
            </h1>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-suka-gray-600 leading-relaxed">
          Demi keamanan akun operasional, seluruh staf wajib memperbarui kata sandi sebelum
          mengakses portal. Sesi di perangkat lain akan otomatis dikeluarkan setelah kata sandi
          diperbarui.
        </p>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Kata sandi berhasil diperbarui. Mengalihkan ke portal...</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="currentPassword" className="block text-xs font-bold text-suka-brown">
              Kata Sandi Lama
            </label>
            <div className="relative">
              <Input
                id="currentPassword"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan kata sandi lama"
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={showCurrent ? 'Sembunyikan kata sandi lama' : 'Tampilkan kata sandi lama'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-suka-gray-400 hover:text-suka-brown cursor-pointer"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="newPassword" className="block text-xs font-bold text-suka-brown">
              Kata Sandi Baru
            </label>
            <div className="relative">
              <Input
                id="newPassword"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Buat kata sandi baru yang kuat"
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-suka-gray-400 hover:text-suka-brown cursor-pointer"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-suka-cream/70 border border-suka-gray-200 p-3 space-y-1.5">
            {rules.map((r) => (
              <div
                key={r.label}
                className={`flex items-center gap-2 text-xs font-medium ${
                  r.ok ? 'text-emerald-700' : 'text-suka-gray-500'
                }`}
              >
                {r.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 shrink-0 opacity-60" />
                )}
                <span>{r.label}</span>
              </div>
            ))}
            {newPassword.length > 0 && currentPassword.length > 0 && !differentFromOld && (
              <div className="flex items-center gap-2 text-xs font-semibold text-red-600 pt-0.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Kata sandi baru harus berbeda dari kata sandi lama</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirmPassword" className="block text-xs font-bold text-suka-brown">
              Konfirmasi Kata Sandi Baru
            </label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Sembunyikan konfirmasi' : 'Tampilkan konfirmasi'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-suka-gray-400 hover:text-suka-brown cursor-pointer"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {confirmPassword.length > 0 && !matchesConfirm && (
              <p className="text-xs font-semibold text-red-600">Konfirmasi kata sandi tidak cocok.</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={!canSubmit}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyimpan Kata Sandi...</span>
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4" />
                <span>Simpan & Lanjutkan</span>
              </>
            )}
          </Button>
        </form>

        <div className="pt-2 border-t border-suka-gray-200 flex justify-center">
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-suka-gray-500 hover:text-suka-brown cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{loggingOut ? 'Keluar...' : 'Keluar / Ganti Akun'}</span>
          </button>
        </div>
      </div>
    </main>
  )
}

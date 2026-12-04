'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ShieldCheck, Lock, AlertTriangle, LogOut, CheckCircle2 } from 'lucide-react'
import { createSupabaseBrowserClient, normalizeLoginIdentifier } from '@suka/auth'
import { INFO_SCOPE_MCP, type McpScope } from '@/lib/mcpConnector/scope'

type AuthState =
  | { kind: 'unauthenticated' }
  | { kind: 'forbidden'; name: string; role: string }
  | { kind: 'authorized'; userId: string; name: string; role: 'owner' | 'admin' | 'developer'; canHrRinci: boolean }

interface Props {
  authState: AuthState
  clientName: string
  redirectHost: string
  marcomBridgeAktif: boolean
  defaultScopes: McpScope[]
  oauthParams: {
    client_id: string
    redirect_uri: string
    state: string
    code_challenge: string
    code_challenge_method: string
    resource: string
  }
}

export default function OAuthAuthorizeClient({
  authState,
  clientName,
  redirectHost,
  marcomBridgeAktif,
  defaultScopes,
  oauthParams,
}: Props) {
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  const [signOutLoading, setSignOutLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [selectedScopes, setSelectedScopes] = useState<Set<McpScope>>(() => new Set(defaultScopes))
  const [submitting, setSubmitting] = useState<'approve' | 'deny' | null>(null)

  const activeUserKey = authState.kind === 'authorized' ? `${authState.userId}:${authState.role}` : authState.kind
  useEffect(() => {
    setSelectedScopes(new Set(defaultScopes))
    setErrorMsg(null)
  }, [activeUserKey])

  const visibleScopes =
    authState.kind === 'authorized'
      ? INFO_SCOPE_MCP.filter((s) => !s.sensitif || authState.canHrRinci)
      : []
  const visibleSelectedCount = visibleScopes.filter((s) => selectedScopes.has(s.id)).length

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    setErrorMsg(null)
    setLoginLoading(true)
    try {
      const supabase = createSupabaseBrowserClient()
      const email = normalizeLoginIdentifier(identifier)
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setErrorMsg('Username/email atau password salah. Pastikan memakai akun Owner/Admin Suka Shawarma.')
        return
      }
      setPassword('')
      router.refresh()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke akun Suka Shawarma.')
    } finally {
      setLoginLoading(false)
    }
  }

  async function handleSignOut() {
    setErrorMsg(null)
    setSignOutLoading(true)
    try {
      const supabase = createSupabaseBrowserClient()
      await supabase.auth.signOut()
      setIdentifier('')
      setPassword('')
      setSelectedScopes(new Set(defaultScopes))
      router.refresh()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal keluar dari akun saat ini.')
    } finally {
      setSignOutLoading(false)
    }
  }

  function toggleScope(id: McpScope) {
    setSelectedScopes((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function submitDecision(decision: 'approve' | 'deny') {
    setErrorMsg(null)
    const allowedVisible = visibleScopes.filter((s) => selectedScopes.has(s.id)).map((s) => s.id)
    if (decision === 'approve' && allowedVisible.length === 0) {
      setErrorMsg('Pilih minimal satu domain data untuk dibagikan.')
      return
    }
    setSubmitting(decision)
    try {
      const res = await fetch('/api/oauth/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          ...oauthParams,
          scopes: allowedVisible,
        }),
      })
      let json: any = null
      try {
        json = await res.json()
      } catch {
        json = null
      }
      if (!res.ok || !json?.ok || !json?.redirectTo) {
        setErrorMsg(json?.pesan || `Gagal memproses otorisasi (HTTP ${res.status}).`)
        setSubmitting(null)
        return
      }
      window.location.href = json.redirectTo
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Koneksi gagal.')
      setSubmitting(null)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-white to-amber-50/40 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
              <ShieldCheck size={14} />
              Suka Shawarma MCP Connector
            </div>
            <h1 className="mt-2 text-xl font-bold text-slate-900">
              Hubungkan ke {clientName}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Callback terverifikasi: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">{redirectHost}</code>
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        {authState.kind === 'unauthenticated' && (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <p className="text-sm text-slate-600">
              Masuk dengan akun <strong>Owner / Admin / Developer</strong> Suka Shawarma untuk menyetujui koneksi MCP baca-saja ini.
            </p>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Username atau Email
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="mis. owner atau nama@ss.com"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={loginLoading}
                className="flex-1 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {loginLoading ? 'Memverifikasi...' : 'Masuk & Lanjutkan'}
              </button>
              <button
                type="button"
                onClick={() => submitDecision('deny')}
                disabled={submitting !== null}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {authState.kind === 'forbidden' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle size={16} />
                Akses Tidak Diizinkan
              </div>
              <p className="mt-1.5 text-amber-800">
                Anda sedang masuk sebagai <strong>{authState.name}</strong> (role: <code>{authState.role}</code>).
                MCP Connector hanya tersedia untuk akun aktif dengan role <strong>owner</strong>, <strong>admin</strong>, atau <strong>developer</strong>.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={signOutLoading}
                onClick={handleSignOut}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <LogOut size={16} />
                {signOutLoading ? 'Keluar...' : 'Ganti Akun'}
              </button>
              <button
                type="button"
                onClick={() => submitDecision('deny')}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batalkan
              </button>
            </div>
          </div>
        )}

        {authState.kind === 'authorized' && (
          <div className="mt-5 space-y-5">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
              <div>
                <span className="text-slate-500">Masuk sebagai: </span>
                <strong className="text-slate-900">{authState.name}</strong>
                <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 font-semibold uppercase text-blue-700">
                  {authState.role}
                </span>
              </div>
              <button
                type="button"
                disabled={signOutLoading}
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800 disabled:opacity-50"
              >
                <LogOut size={13} />
                {signOutLoading ? 'Keluar...' : 'Ganti'}
              </button>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
              <Lock size={15} className="mt-0.5 shrink-0 text-emerald-700" />
              <p>
                <strong>Mode Baca-Saja (Read-Only):</strong> {clientName} hanya dapat membaca data operasional dari domain yang Anda centang dan tidak dapat mengubah atau menghapus data apa pun. Koneksi dapat dicabut kapan saja dari Admin Dashboard.
              </p>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Pilih Domain Data ({visibleSelectedCount} dipilih)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedScopes(
                      new Set(
                        INFO_SCOPE_MCP.filter((s) => !s.sensitif).map((s) => s.id),
                      ),
                    )
                  }
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  Reset Default
                </button>
              </div>

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {visibleScopes.map((scope) => {
                  const checked = selectedScopes.has(scope.id)
                  return (
                    <label
                      key={scope.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                        checked
                          ? scope.sensitif
                            ? 'border-amber-400 bg-amber-50/60'
                            : 'border-blue-300 bg-blue-50/40'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleScope(scope.id)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">{scope.label}</span>
                          {scope.sensitif && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                              Sensitif · Owner/Developer
                            </span>
                          )}
                          {scope.id === 'marcom' && !marcomBridgeAktif && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                              Bridge env belum diset
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">{scope.deskripsi}</p>
                      </div>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => submitDecision('approve')}
                disabled={submitting !== null || visibleSelectedCount === 0}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
              >
                <CheckCircle2 size={16} />
                {submitting === 'approve' ? 'Menyambungkan...' : `Izinkan ${clientName}`}
              </button>
              <button
                type="button"
                onClick={() => submitDecision('deny')}
                disabled={submitting !== null}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {submitting === 'deny' ? 'Menolak...' : 'Tolak'}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

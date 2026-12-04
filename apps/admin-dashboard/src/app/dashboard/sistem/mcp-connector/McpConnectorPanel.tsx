'use client'

import { useState, useTransition } from 'react'
import { Check, Copy, Plug, ShieldAlert, Trash2, Terminal, MessageSquare, Sparkles } from 'lucide-react'
import { cabutSemuaSesiAktif, cabutSesiMcp } from './actions'

export interface SesiMcpRow {
  id: string
  client_id: string
  client_name: string
  user_id: string
  user_name: string
  user_role: string
  scope: string[]
  access_expires_at: string
  refresh_expires_at: string
  revoked: boolean
  expired?: boolean
  revoked_at: string | null
  last_used_at: string | null
  last_ip: string | null
  created_at: string
}

export interface LogMcpRow {
  id: number
  client_name: string | null
  user_name: string | null
  method: string | null
  alat: string | null
  status: 'ok' | 'galat' | 'ditolak'
  alasan: string | null
  ip: string | null
  durasi_ms: number | null
  at: string
}

interface Props {
  mcpUrl: string
  marcomBridgeAktif: boolean
  marcomBridgeUrl: string | null
  sesiAktif: SesiMcpRow[]
  sesiRiwayat: SesiMcpRow[]
  logs: LogMcpRow[]
}

function formatWaktu(iso: string | null): string {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function McpConnectorPanel({
  mcpUrl,
  marcomBridgeAktif,
  marcomBridgeUrl,
  sesiAktif,
  sesiRiwayat,
  logs,
}: Props) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [pesan, setPesan] = useState<{ tipe: 'ok' | 'err'; teks: string } | null>(null)
  const [isPending, startTransition] = useTransition()

  const claudeCodeCmd = `claude mcp add --transport http suka-shawarma ${mcpUrl}`
  const sesiDicabut = sesiRiwayat

  async function salin(key: string, teks: string) {
    try {
      await navigator.clipboard.writeText(teks)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000)
    } catch {
      setPesan({ tipe: 'err', teks: 'Gagal menyalin ke clipboard.' })
    }
  }

  function handleRevoke(id: string, label: string) {
    if (!confirm(`Putuskan koneksi "${label}" sekarang? Klien AI harus login ulang bila ingin tersambung lagi.`)) {
      return
    }
    setPesan(null)
    startTransition(async () => {
      const res = await cabutSesiMcp(id)
      if (!res.ok) setPesan({ tipe: 'err', teks: res.pesan })
      else setPesan({ tipe: 'ok', teks: `Koneksi "${label}" berhasil dicabut.` })
    })
  }

  function handleRevokeAll() {
    if (!confirm(`Cabut SEMUA (${sesiAktif.length}) koneksi MCP aktif sekarang?`)) {
      return
    }
    setPesan(null)
    startTransition(async () => {
      const res = await cabutSemuaSesiAktif()
      if (!res.ok) setPesan({ tipe: 'err', teks: res.pesan })
      else setPesan({ tipe: 'ok', teks: `${res.jumlah} koneksi aktif berhasil dicabut.` })
    })
  }

  return (
    <div className="space-y-6">
      {pesan && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            pesan.tipe === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {pesan.teks}
        </div>
      )}

      {/* Endpoint & Status Bridge */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Plug size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">URL Server MCP (OAuth 2.1)</h2>
              <p className="text-xs text-slate-500">Tempelkan URL ini di ChatGPT atau Claude. OAuth akan terdeteksi otomatis.</p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              marcomBridgeAktif
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-800'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${marcomBridgeAktif ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {marcomBridgeAktif
              ? `Bridge Marcom Aktif (${marcomBridgeUrl})`
              : 'Bridge Marcom Belum Aktif (set HERMES_MARCOM_API_KEY di env)'}
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <code className="flex-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900">
            {mcpUrl}
          </code>
          <button
            type="button"
            onClick={() => salin('url', mcpUrl)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            {copiedKey === 'url' ? <Check size={15} /> : <Copy size={15} />}
            {copiedKey === 'url' ? 'Tersalin' : 'Salin URL'}
          </button>
        </div>

        {/* Panduan Singkat per Klien */}
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <MessageSquare size={14} className="text-emerald-600" />
              ChatGPT (Web / Mobile)
            </div>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-slate-600">
              <li>Buka <strong>Settings → Apps &amp; Connectors</strong> (aktifkan Developer Mode jika diminta).</li>
              <li>Klik <strong>Create / Add Connector</strong>, tempel URL di atas.</li>
              <li>Pilih autentikasi <strong>OAuth</strong>, lalu klik <strong>Connect</strong> &amp; login akun Suka Shawarma.</li>
            </ol>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Sparkles size={14} className="text-amber-600" />
              Claude.ai (Web / Mobile / Desktop)
            </div>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-slate-600">
              <li>Buka <strong>Settings → Connectors → Add Custom Connector</strong>.</li>
              <li>Isi nama <em>Suka Shawarma</em> dan tempel URL di atas.</li>
              <li>Klik <strong>Connect</strong>, login akun Owner/Admin, lalu pilih domain data.</li>
            </ol>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Terminal size={14} className="text-blue-600" />
                Claude Code (CLI)
              </div>
              <button
                type="button"
                onClick={() => salin('cli', claudeCodeCmd)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                {copiedKey === 'cli' ? <Check size={11} /> : <Copy size={11} />}
                {copiedKey === 'cli' ? 'Tersalin' : 'Salin'}
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-2.5 text-[11px] text-slate-100">
              {claudeCodeCmd}
            </pre>
            <p className="mt-1.5 text-[11px] text-slate-500">Lalu jalankan <code>/mcp</code> di Claude Code untuk login OAuth.</p>
          </div>
        </div>
      </section>

      {/* Koneksi Aktif */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Koneksi Aktif ({sesiAktif.length})
            </h2>
            <p className="text-xs text-slate-500">
              Token diperpanjang otomatis (sliding 90 hari) saat aktif. Cabut kapan saja untuk langsung memutus akses.
            </p>
          </div>
          {sesiAktif.length > 0 && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleRevokeAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              <ShieldAlert size={14} />
              Cabut Semua Sesi Aktif
            </button>
          )}
        </div>

        {sesiAktif.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            Belum ada koneksi ChatGPT atau Claude yang aktif.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Klien</th>
                  <th className="py-2 pr-3 font-semibold">Pengguna</th>
                  <th className="py-2 pr-3 font-semibold">Domain Diizinkan</th>
                  <th className="py-2 pr-3 font-semibold">Terakhir Dipakai</th>
                  <th className="py-2 pr-3 font-semibold">Refresh s/d</th>
                  <th className="py-2 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sesiAktif.map((s) => (
                  <tr key={s.id} className="align-top">
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-900">{s.client_name}</div>
                      <div className="font-mono text-[11px] text-slate-400">{s.client_id}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-medium text-slate-800">{s.user_name}</div>
                      <span className="mt-0.5 inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-blue-700">
                        {s.user_role}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {s.scope.map((sc) => (
                          <span
                            key={sc}
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              sc === 'hr_rinci'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {sc}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-600">
                      <div>{formatWaktu(s.last_used_at)}</div>
                      {s.last_ip && <div className="font-mono text-[11px] text-slate-400">{s.last_ip}</div>}
                    </td>
                    <td className="py-3 pr-3 text-slate-600">{formatWaktu(s.refresh_expires_at)}</td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRevoke(s.id, `${s.client_name} (${s.user_name})`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 size={13} />
                        Cabut
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {sesiDicabut.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-700">
              Riwayat koneksi dicabut / kedaluwarsa ({sesiDicabut.length})
            </summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-500">
                <tbody className="divide-y divide-slate-100">
                  {sesiDicabut.slice(0, 20).map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-3 font-medium">{s.client_name}</td>
                      <td className="py-2 pr-3">{s.user_name} ({s.user_role})</td>
                      <td className="py-2 pr-3">{s.scope.join(', ')}</td>
                      <td className="py-2 text-right">
                        {s.revoked ? `Dicabut ${formatWaktu(s.revoked_at)}` : `Kedaluwarsa ${formatWaktu(s.refresh_expires_at)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </section>

      {/* Audit Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Audit Log Terbaru (60 Terakhir)</h2>
        <p className="text-xs text-slate-500">Mencatat setiap pemanggilan alat dan event OAuth tanpa menyimpan isi jawaban sensitif.</p>

        {logs.length === 0 ? (
          <p className="mt-4 text-center text-sm text-slate-500">Belum ada aktivitas tercatat.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Waktu (WIB)</th>
                  <th className="py-2 pr-3 font-semibold">Klien / Staf</th>
                  <th className="py-2 pr-3 font-semibold">Method / Alat</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Durasi</th>
                  <th className="py-2 font-semibold">Catatan / IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap py-2 pr-3 text-slate-600">{formatWaktu(l.at)}</td>
                    <td className="py-2 pr-3">
                      <div className="font-medium text-slate-800">{l.client_name || '—'}</div>
                      {l.user_name && <div className="text-[11px] text-slate-500">{l.user_name}</div>}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-800">
                      {l.alat || l.method || '—'}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          l.status === 'ok'
                            ? 'bg-emerald-50 text-emerald-700'
                            : l.status === 'ditolak'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 text-slate-600">
                      {l.durasi_ms !== null ? `${l.durasi_ms} ms` : '—'}
                    </td>
                    <td className="py-2 text-slate-500">
                      {l.alasan && <div className="max-w-xs truncate" title={l.alasan}>{l.alasan}</div>}
                      {l.ip && <div className="font-mono text-[10px] text-slate-400">{l.ip}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

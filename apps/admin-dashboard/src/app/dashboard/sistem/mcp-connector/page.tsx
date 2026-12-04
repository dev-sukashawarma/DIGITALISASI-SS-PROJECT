import { headers } from 'next/headers'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/authz'
import { createServiceClient } from '@/lib/supabase/server'
import { originPublik } from '@/lib/mcpConnector/crypto'
import { konfigurasiMarcomBridge } from '@/lib/mcpConnector/marcomBridge'
import McpConnectorPanel, { type LogMcpRow, type SesiMcpRow } from './McpConnectorPanel'

export const dynamic = 'force-dynamic'

const SESSION_SELECT =
  'id, client_id, client_name, user_id, scope, access_expires_at, refresh_expires_at, revoked, revoked_at, last_used_at, last_ip, created_at'

export default async function HalamanMcpConnector() {
  await requireRole(['owner', 'admin'])
  const hdrs = await headers()
  const origin = originPublik(hdrs, 'https://admin.sukashawarma.com')
  const mcpUrl = `${origin}/api/mcp`
  const marcomBridge = konfigurasiMarcomBridge()

  let svc: any
  try {
    svc = createServiceClient()
  } catch (e) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          {e instanceof Error ? e.message : 'Konfigurasi server Supabase belum lengkap.'}
        </div>
      </div>
    )
  }

  const nowIso = new Date().toISOString()

  // Pisahkan sesi aktif vs riwayat (dicabut/kedaluwarsa) agar sesi aktif tidak pernah tertimbun limit 100.
  const [aktifRes, riwayatRes, logRes] = await Promise.all([
    svc
      .from('mcp_oauth_session')
      .select(SESSION_SELECT)
      .eq('revoked', false)
      .gt('refresh_expires_at', nowIso)
      .order('last_used_at', { ascending: false, nullsFirst: false })
      .limit(200),
    svc
      .from('mcp_oauth_session')
      .select(SESSION_SELECT)
      .or(`revoked.eq.true,refresh_expires_at.lte.${nowIso}`)
      .order('created_at', { ascending: false })
      .limit(40),
    svc
      .from('mcp_oauth_log')
      .select('id, session_id, user_id, client_name, method, alat, status, alasan, ip, durasi_ms, at')
      .order('at', { ascending: false })
      .limit(60),
  ])

  const userIds = new Set<string>()
  for (const r of aktifRes.data ?? []) if (r.user_id) userIds.add(String(r.user_id))
  for (const r of riwayatRes.data ?? []) if (r.user_id) userIds.add(String(r.user_id))
  for (const l of logRes.data ?? []) if (l.user_id) userIds.add(String(l.user_id))

  const petaStaf = new Map<string, { name: string; role: string }>()
  let stafErr: string | null = null
  if (userIds.size > 0) {
    const stafRes = await svc
      .from('outlet_staff')
      .select('id, name, username, role')
      .in('id', Array.from(userIds))
    if (stafRes.error) {
      stafErr = stafRes.error.message
    } else {
      for (const s of stafRes.data ?? []) {
        petaStaf.set(String(s.id), {
          name: String(s.name || s.username || s.id),
          role: String(s.role || ''),
        })
      }
    }
  }

  const mapSesi = (r: any, isExpired: boolean): SesiMcpRow => {
    const info = petaStaf.get(String(r.user_id))
    return {
      id: String(r.id),
      client_id: String(r.client_id),
      client_name: String(r.client_name),
      user_id: String(r.user_id),
      user_name: info?.name ?? String(r.user_id).slice(0, 8),
      user_role: info?.role ?? '-',
      scope: Array.isArray(r.scope) ? r.scope : [],
      access_expires_at: String(r.access_expires_at),
      refresh_expires_at: String(r.refresh_expires_at),
      revoked: Boolean(r.revoked),
      expired: isExpired,
      revoked_at: r.revoked_at ? String(r.revoked_at) : null,
      last_used_at: r.last_used_at ? String(r.last_used_at) : null,
      last_ip: r.last_ip ? String(r.last_ip) : null,
      created_at: String(r.created_at),
    }
  }

  const sesiAktif: SesiMcpRow[] = (aktifRes.data ?? []).map((r: any) => mapSesi(r, false))
  const sesiRiwayat: SesiMcpRow[] = (riwayatRes.data ?? []).map((r: any) =>
    mapSesi(r, !r.revoked && String(r.refresh_expires_at) <= nowIso),
  )

  const logs: LogMcpRow[] = (logRes.data ?? []).map((l: any) => {
    const info = l.user_id ? petaStaf.get(String(l.user_id)) : undefined
    return {
      id: Number(l.id),
      client_name: l.client_name ? String(l.client_name) : null,
      user_name: info?.name ?? null,
      method: l.method ? String(l.method) : null,
      alat: l.alat ? String(l.alat) : null,
      status: l.status as 'ok' | 'galat' | 'ditolak',
      alasan: l.alasan ? String(l.alasan) : null,
      ip: l.ip ? String(l.ip) : null,
      durasi_ms: typeof l.durasi_ms === 'number' ? l.durasi_ms : null,
      at: String(l.at),
    }
  })

  const errMsg = aktifRes.error?.message ?? riwayatRes.error?.message ?? logRes.error?.message ?? stafErr

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <header className="space-y-2">
        <Link
          href="/dashboard/sistem/agents-ss"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft size={14} />
          Kembali ke Agents SS
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">MCP Connector (ChatGPT &amp; Claude)</h1>
        <p className="text-sm text-slate-600">
          Hubungkan ChatGPT, Claude.ai, Claude Desktop, atau Claude Code langsung ke data operasional Suka Shawarma (baca-saja) melalui OAuth 2.1. Khusus akun aktif <strong>owner</strong>, <strong>admin</strong>, dan <strong>developer</strong>.
        </p>
      </header>

      {errMsg ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-semibold">Gagal memuat tabel MCP Connector</p>
          <p className="mt-1">{errMsg}</p>
          <p className="mt-2 text-xs text-red-600">
            Pastikan migration <code>20300256950000_mcp_oauth_connector.sql</code> sudah dijalankan pada database Supabase.
          </p>
        </div>
      ) : (
        <McpConnectorPanel
          mcpUrl={mcpUrl}
          marcomBridgeAktif={Boolean(marcomBridge)}
          marcomBridgeUrl={marcomBridge?.url ?? null}
          sesiAktif={sesiAktif}
          sesiRiwayat={sesiRiwayat}
          logs={logs}
        />
      )}
    </div>
  )
}

import { headers } from 'next/headers'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { requireRole } from '@/lib/authz'
import { createServiceClient } from '@/lib/supabase/server'
import { originPublik } from '@/lib/mcpConnector/crypto'
import { konfigurasiMarcomBridge } from '@/lib/mcpConnector/marcomBridge'
import McpConnectorPanel, { type LogMcpRow, type SesiMcpRow } from './McpConnectorPanel'

export const dynamic = 'force-dynamic'

export default async function HalamanMcpConnector() {
  await requireRole(['owner', 'admin'])
  const svc = createServiceClient()
  const hdrs = await headers()
  const origin = originPublik(hdrs, 'https://admin.sukashawarma.com')
  const mcpUrl = `${origin}/api/mcp`
  const marcomBridge = konfigurasiMarcomBridge()

  const [sesiRes, logRes, stafRes] = await Promise.all([
    svc
      .from('mcp_oauth_session')
      .select(
        'id, client_id, client_name, user_id, scope, access_expires_at, refresh_expires_at, revoked, revoked_at, last_used_at, last_ip, created_at',
      )
      .order('created_at', { ascending: false })
      .limit(100),
    svc
      .from('mcp_oauth_log')
      .select('id, session_id, user_id, client_name, method, alat, status, alasan, ip, durasi_ms, at')
      .order('at', { ascending: false })
      .limit(60),
    svc
      .from('outlet_staff')
      .select('id, name, username, role')
      .in('role', ['owner', 'admin', 'developer']),
  ])

  const petaStaf = new Map<string, { name: string; role: string }>()
  for (const s of stafRes.data ?? []) {
    petaStaf.set(String(s.id), {
      name: String(s.name || s.username || s.id),
      role: String(s.role || ''),
    })
  }

  const sesi: SesiMcpRow[] = (sesiRes.data ?? []).map((r: any) => {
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
      revoked_at: r.revoked_at ? String(r.revoked_at) : null,
      last_used_at: r.last_used_at ? String(r.last_used_at) : null,
      last_ip: r.last_ip ? String(r.last_ip) : null,
      created_at: String(r.created_at),
    }
  })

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

  const errMsg = sesiRes.error?.message ?? logRes.error?.message ?? null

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
          sesi={sesi}
          logs={logs}
        />
      )}
    </div>
  )
}

'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/authz'
import { createServiceClient } from '@/lib/supabase/server'
import { catatLogConnector } from '@/lib/mcpConnector/server'

const PERAN = ['owner', 'admin']
const JALUR = '/dashboard/sistem/mcp-connector'
const UUID = /^[0-9a-f-]{36}$/i

export async function cabutSesiMcp(sessionId: string) {
  const { userId } = await requireRole(PERAN)
  if (!UUID.test(sessionId)) return { ok: false as const, pesan: 'ID sesi tidak valid' }

  const svc = createServiceClient()
  const sekarang = new Date().toISOString()

  const { data, error } = await svc
    .from('mcp_oauth_session')
    .update({ revoked: true, revoked_at: sekarang, revoked_by: userId })
    .eq('id', sessionId)
    .eq('revoked', false)
    .select('id, client_name, user_id')
    .maybeSingle()

  if (error) return { ok: false as const, pesan: `Gagal mencabut koneksi: ${error.message}` }

  if (data) {
    await catatLogConnector(svc, {
      sessionId: String(data.id),
      userId: String(data.user_id),
      clientName: String(data.client_name),
      method: 'admin/revoke',
      alat: null,
      status: 'ok',
      alasan: `dicabut oleh admin ${userId}`,
      ip: null,
      durasiMs: 0,
    })
  }

  revalidatePath(JALUR)
  return { ok: true as const }
}

export async function cabutSemuaSesiAktif() {
  const { userId } = await requireRole(PERAN)
  const svc = createServiceClient()
  const sekarang = new Date().toISOString()

  const { data, error } = await svc
    .from('mcp_oauth_session')
    .update({ revoked: true, revoked_at: sekarang, revoked_by: userId })
    .eq('revoked', false)
    .select('id')

  if (error) return { ok: false as const, pesan: `Gagal mencabut semua koneksi: ${error.message}` }

  await catatLogConnector(svc, {
    sessionId: null,
    userId,
    clientName: 'ALL',
    method: 'admin/revoke_all',
    alat: null,
    status: 'ok',
    alasan: `${Array.isArray(data) ? data.length : 0} sesi dicabut massal`,
    ip: null,
    durasiMs: 0,
  })

  revalidatePath(JALUR)
  return { ok: true as const, jumlah: Array.isArray(data) ? data.length : 0 }
}

import { cookies, headers } from 'next/headers'
import { createSupabaseServerClient, parseStaffHeader, STAFF_HEADER } from '@suka/auth'

/**
 * Gerbang otorisasi untuk Server Action manager yang memakai service role.
 *
 * `'use server'` = endpoint POST publik: guard halaman/nav tidak melindunginya
 * (CLAUDE.md § Akses & keamanan). Setiap aksi tulis WAJIB memeriksa sendiri:
 *  1. peran pemanggil,
 *  2. outlet target masuk cakupan pemanggil,
 *  3. (bila relevan) pemanggil bukan pemohon.
 *
 * Cakupan outlet dibaca dari `accessible_outlet_ids()` lewat sesi pengguna (bukan
 * service role — di bawah service role fungsi itu mengembalikan SEMUA outlet).
 * Fungsi DB itu satu-satunya sumber cakupan yang juga dipakai RLS; jangan menyusun
 * daftar outlet sendiri dari `staff_outlets`.
 */

export type StaffManager = NonNullable<ReturnType<typeof parseStaffHeader>>

export async function ambilStaffManager(): Promise<StaffManager | null> {
  const headersList = await headers()
  return parseStaffHeader(headersList.get(STAFF_HEADER))
}

/** Set outlet yang boleh disentuh pemanggil. Kosong bila sesi tak valid / tak punya cakupan. */
export async function ambilOutletTerjangkau(): Promise<Set<string>> {
  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    // Server Action boleh menulis cookie, tapi penyegaran sesi sudah diurus middleware.
    setAll: () => {},
  })
  const { data, error } = await supabase.rpc('accessible_outlet_ids')
  if (error || !Array.isArray(data)) return new Set()
  return new Set(
    data
      .map((row: unknown) =>
        typeof row === 'string'
          ? row
          : (row as { accessible_outlet_ids?: string } | null)?.accessible_outlet_ids,
      )
      .filter((id): id is string => !!id),
  )
}

export type HasilPersetujuan =
  | { ok: true; staff: StaffManager }
  | { ok: false; error: string }

/**
 * Periksa pemanggil boleh memutuskan pengajuan milik `outletId`.
 * `requesterId` harus berasal dari kolom DB (`requested_by`), bukan dari payload klien.
 */
export async function wajibPenyetuju(opts: {
  peranDiizinkan: readonly string[]
  outletId: string | null | undefined
  requesterId?: string | null
  /** Peran yang boleh menyetujui pengajuannya sendiri (mis. AM/RM untuk void — lihat process_void_request). */
  bebasSwaPersetujuan?: readonly string[]
}): Promise<HasilPersetujuan> {
  const staff = await ambilStaffManager()
  if (!staff) return { ok: false, error: 'Belum login' }
  if (!opts.peranDiizinkan.includes(staff.role)) return { ok: false, error: 'Akses ditolak' }

  if (
    opts.requesterId &&
    opts.requesterId === staff.id &&
    !(opts.bebasSwaPersetujuan ?? []).includes(staff.role)
  ) {
    return { ok: false, error: 'Anda tidak bisa menyetujui pengajuan Anda sendiri' }
  }

  if (!opts.outletId) return { ok: false, error: 'Outlet pengajuan tidak diketahui' }
  const terjangkau = await ambilOutletTerjangkau()
  if (!terjangkau.has(opts.outletId)) {
    return { ok: false, error: 'Outlet ini bukan tanggung jawab Anda' }
  }

  return { ok: true, staff }
}

'use server'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { createSupabaseServerClient, getVerifiedUserId } from '@suka/auth'
import { canApproveOpname } from '@/lib/stok/approver'
import { bumpDayGenerations } from '@/lib/server/dayGenerations'
import { kunciGenerasiOpname } from '@/lib/stok/jurnal/cacheSnapshot'
import { assertOutletAccessible, getAccessibleOutletIds, assertStaffCanAccessOutlet } from '@/lib/stok/outletAccess'
import { getEffectiveTodayWIB } from '@/lib/stok/opnameDate'
import { isBahanOpname } from '@/lib/stok/opnameScope'
import { computeSelisih, isSelisihFlagged } from '@/lib/stok/selisih'
import { hitungPemakaianPosPeriodeOpname } from '@/lib/stok/pemakaianPeriodeOpname'
import type { Opname, OpnameItem } from '@/types/stok'

function makeServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL! || 'https://khpkoreaaucvyqfhynfq.supabase.co'
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  return createClient(url, key)
}

async function getAuthedClient() {
  const cookieStore = await cookies()
  return createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    setAll: (toSet) =>
      toSet.forEach(({ name, value, options }) =>
        cookieStore.set(name, value, options as any)
      ),
  })
}

async function getCurrentStaffId(supabase: Awaited<ReturnType<typeof getAuthedClient>>): Promise<string> {
  const userId = await getVerifiedUserId(supabase)
  if (!userId) {
    throw new Error('Unauthorized: No active user session found')
  }
  // outlet_staff.id = auth user id (sesuai pattern yang dipakai di waste.ts)
  return userId
}

/**
 * Cek role approval opname saja (tanpa scope outlet) — dipakai untuk gerbang
 * identitas sebelum tahu outlet_id mana yang relevan.
 */
async function requireApproverIdentity() {
  const authedClient = await getAuthedClient()
  const staffId = await getCurrentStaffId(authedClient)

  const { data: staff, error } = await makeServiceClient()
    .from('outlet_staff')
    .select('role, status')
    .eq('id', staffId)
    .maybeSingle()

  if (error) throw new Error(error.message)
  if (!staff || staff.status !== 'active' || !canApproveOpname(staff.role)) {
    throw new Error('Forbidden: hanya leader/SPV/RM/kitchen yang boleh memproses approval opname')
  }

  return { staffId, authedClient }
}

/**
 * Gerbang otorisasi server-side untuk aksi approval opname pada SATU outlet
 * tertentu (approve/reject).
 *
 * WAJIB dipanggil sebelum menyentuh service-role client: RPC `approve_opname`
 * / `reject_opname` adalah SECURITY DEFINER dan TIDAK memeriksa role maupun
 * outlet pemanggil (hanya cek status opname), sedangkan `makeServiceClient()`
 * mem-bypass RLS. Server Action = endpoint POST yang bisa dipanggil siapa pun
 * yang punya sesi, jadi guard di UI/halaman tidak melindungi apa pun.
 *
 * Role check saja TIDAK CUKUP: leader/korlap adalah role multi-outlet-scoped
 * (via staff_outlets), bukan otomatis semua outlet seperti spv/kitchen/admin/
 * owner — tanpa cek ini, leader outlet A bisa approve opname outlet B yang
 * bukan tanggung jawabnya. assertOutletAccessible() delegasikan scope ke
 * accessible_outlet_ids() (sumber kebenaran yang sama dipakai RLS).
 */
async function requireOpnameApprover(outletId: string): Promise<string> {
  const { staffId, authedClient } = await requireApproverIdentity()
  await assertOutletAccessible(authedClient, outletId)
  return staffId
}

/**
 * Gerbang otorisasi untuk fetch daftar/jumlah opname pending. `outletId`
 * opsional: kalau diisi, dicek scope-nya; kalau kosong, dikembalikan set
 * outlet yang boleh dilihat supaya query di-filter (bukan dibiarkan
 * unrestricted — leader tanpa outletId tidak boleh melihat SEMUA outlet).
 */
async function requireOpnameApproverForList(outletId?: string): Promise<Set<string> | null> {
  const { authedClient } = await requireApproverIdentity()
  const allowed = await getAccessibleOutletIds(authedClient)

  if (outletId) {
    if (!allowed.has(outletId)) {
      throw new Error('Forbidden: outlet di luar scope akses Anda')
    }
    return null // caller sudah filter via .eq('outlet_id', outletId)
  }

  return allowed
}

/**
 * Leader: setujui opname pending.
 * Memanggil RPC approve_opname yang otomatis finalize.
 */
export async function approveOpname(opnameId: string): Promise<void> {
  const supabase = makeServiceClient()
  const { data: opname, error: opnameError } = await supabase
    .from('opname')
    .select('id, outlet_id, tanggal, created_at')
    .eq('id', opnameId)
    .maybeSingle()
  if (opnameError) throw new Error(opnameError.message)
  if (!opname) throw new Error('Opname tidak ditemukan')

  const staffId = await requireOpnameApprover(opname.outlet_id)

  // Guard: cegah approval/finalisasi draf opname lama jika sudah ada opname
  // final yang lebih baru di outlet yang sama (mencegah saldo stok & jendela
  // audit terbalik seperti kasus Kalisari 1 Nov difinalisasi 5 Nov).
  const { data: newerFinalized } = await supabase
    .from('opname')
    .select('id, tanggal')
    .eq('outlet_id', opname.outlet_id)
    .eq('status', 'finalized')
    .gt('created_at', opname.created_at)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (newerFinalized) {
    throw new Error(
      `Tidak dapat menyetujui opname tanggal ${opname.tanggal} karena sudah ada opname final yang lebih baru (${newerFinalized.tanggal}) di outlet ini. Tolak draf lama ini agar saldo stok dan periode audit tidak rusak.`
    )
  }

  const { error } = await supabase.rpc('approve_opname', {
    p_opname_id: opnameId,
    p_approved_by: staffId,
  })

  if (error) throw new Error(error.message)

  // Opname yang baru disetujui mengubah saldo awal/stok fisik Jurnal Rekonsiliasi
  // di sekitar tanggalnya: buang cache Jurnal tanggal itu (lib/stok/jurnal/cacheSnapshot).
  if (opname.tanggal) bumpDayGenerations(kunciGenerasiOpname(String(opname.tanggal).slice(0, 10)))
}

/**
 * Leader: tolak opname pending dengan alasan.
 * Status menjadi 'rejected', crew harus input ulang.
 */
export async function rejectOpname(opnameId: string, reason: string): Promise<void> {
  const supabase = makeServiceClient()
  const { data: opname, error: opnameError } = await supabase
    .from('opname')
    .select('outlet_id')
    .eq('id', opnameId)
    .maybeSingle()
  if (opnameError) throw new Error(opnameError.message)
  if (!opname) throw new Error('Opname tidak ditemukan')

  const staffId = await requireOpnameApprover(opname.outlet_id)

  const { error } = await supabase.rpc('reject_opname', {
    p_opname_id: opnameId,
    p_rejected_by: staffId,
    p_reason: reason,
  })

  if (error) throw new Error(error.message)
}

/**
 * Ambil semua opname berstatus pending_approval.
 * Opsional filter per outlet (untuk leader yang handle 1 outlet).
 */
export async function fetchPendingOpnameApprovals(outletId?: string) {
  const scopeToOutletIds = await requireOpnameApproverForList(outletId)
  const supabase = makeServiceClient()

  let query = supabase
    .from('opname')
    .select(`
      *,
      outlet_staff!opname_created_by_fkey(name),
      opname_item(qty_fisik, qty_system, selisih, flagged, bahan_baku_id)
    `)
    .eq('status', 'pending_approval')
    .order('created_at', { ascending: false })

  if (outletId) {
    query = query.eq('outlet_id', outletId)
  } else if (scopeToOutletIds) {
    query = query.in('outlet_id', Array.from(scopeToOutletIds))
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

/**
 * Upsert item-item opname ke tabel opname_item.
 *
 * Menggunakan service-role client karena RLS pada tabel opname_item tidak
 * memiliki policy INSERT/UPDATE untuk crew biasa.
 *
 * Return { error } alih-alih throw: di Next.js production, Server Action
 * yang throw Error menghasilkan pesan generic "An error occurred in the
 * Server Components render" yang tidak berguna. Dengan return, client
 * menerima pesan asli.
 */
export async function upsertOpnameItems(
  items: Array<{
    opname_id: string
    bahan_baku_id: string
    qty_fisik: number
    qty_system: number
    flagged: boolean
    catatan?: string | null
  }>,
  /**
   * Bahan yang di form dikosongkan lagi ("belum dihitung") setelah sempat terisi.
   * Baris draft-nya dihapus supaya angka lama tidak ikut difinalisasi -- upsert
   * saja tidak pernah membuang baris.
   */
  bahanDikosongkan: string[] = []
): Promise<{ error: string | null }> {
  try {
    if (!items.length) return { error: null }

    // Verifikasi user terautentikasi
    const authedClient = await getAuthedClient()
    const staffId = await getCurrentStaffId(authedClient)

    const opnameId = items[0].opname_id
    const serviceClient = makeServiceClient()

    // Verifikasi opname ada dan dibuat oleh staff yang sedang login
    const { data: opname, error: opnameErr } = await serviceClient
      .from('opname')
      .select('id, outlet_id, created_by, status, created_at, updated_at')
      .eq('id', opnameId)
      .maybeSingle()

    if (opnameErr) return { error: `DB error: ${opnameErr.message}` }
    if (!opname) return { error: 'Opname tidak ditemukan' }

    // Verifikasi staff berhak mengakses outlet dari opname ini (crew outlet bersangkutan, leader, SPV, RM, admin, dsb.)
    await assertStaffCanAccessOutlet(serviceClient, staffId, opname.outlet_id)

    // Guard: status opname harus editable
    const isEditable = ['draft', 'pending_approval'].includes(opname.status)
    if (!isEditable) {
      return { error: 'Anda telah melakukan opname hari ini. Opname harian hanya bisa dilakukan satu kali per outlet.' }
    }

    // Aset & perlengkapan (PRINTER THERMAL, ID CARD) bukan bagian opname.
    // Dibuang diam-diam, bukan ditolak: klien versi lama tanpa filter form
    // tetap bisa finalisasi, cuma item itu yang tak ikut tersimpan.
    const bahanIds = [...new Set(items.map((i) => i.bahan_baku_id))]
    const { data: bahanRows, error: bahanErr } = await serviceClient
      .from('bahan_baku')
      .select('id, nama, kategori, satuan, satuan_kecil')
      .in('id', bahanIds)
    if (bahanErr) return { error: `DB error: ${bahanErr.message}` }

    // Tarik pemakaian POS periode opname untuk threshold susut (Ayam, Sapi, Kentang, Saos).
    // Jika gagal sementara, fallback aman ke aturan stok sistem agar opname tidak terblokir.
    let pakaiPosByBahan: Record<string, number> | null = null
    try {
      pakaiPosByBahan = await hitungPemakaianPosPeriodeOpname(serviceClient, {
        outletId: opname.outlet_id,
        opname,
      })
    } catch (posErr) {
      console.warn('[upsertOpnameItems] Gagal menghitung pemakaian POS periode opname:', posErr)
    }

    const bahanById = new Map((bahanRows ?? []).map((b) => [b.id, b]))
    const nonOpname = new Set(
      (bahanRows ?? []).filter((b) => !isBahanOpname(b)).map((b) => b.id)
    )
    const itemsOpname = items
      .filter((i) => !nonOpname.has(i.bahan_baku_id))
      .map((i) => {
        const b = bahanById.get(i.bahan_baku_id)
        const selisih = computeSelisih(i.qty_fisik, i.qty_system)
        const pakaiPos = pakaiPosByBahan !== null ? (pakaiPosByBahan[i.bahan_baku_id] ?? 0) : undefined
        return {
          ...i,
          flagged: b
            ? isSelisihFlagged(selisih, i.qty_system, b.satuan, b.satuan_kecil, b.nama, pakaiPos)
            : i.flagged,
        }
      })
    // Bahan yang dikosongkan (dan memang tidak ikut dikirim) dihapus dari draft.
    const dikirim = new Set(items.map((i) => i.bahan_baku_id))
    const hapus = [...new Set(bahanDikosongkan)].filter((id) => !dikirim.has(id))
    if (hapus.length > 0) {
      const { error: delErr } = await serviceClient
        .from('opname_item')
        .delete()
        .eq('opname_id', opnameId)
        .in('bahan_baku_id', hapus)
      if (delErr) return { error: `Gagal menghapus item yang dikosongkan: ${delErr.message}` }
    }

    if (!itemsOpname.length) return { error: null }

    const { error } = await serviceClient
      .from('opname_item')
      .upsert(itemsOpname, { onConflict: 'opname_id,bahan_baku_id' })

    if (error) return { error: `Upsert gagal: ${error.message}` }
    return { error: null }
  } catch (e: any) {
    return { error: `Server error: ${e?.message ?? String(e)}` }
  }
}

/**
 * Hitung jumlah opname pending — untuk badge notifikasi di nav.
 */
export async function countPendingOpnameApprovals(outletId?: string): Promise<number> {
  const scopeToOutletIds = await requireOpnameApproverForList(outletId)
  const supabase = makeServiceClient()

  let query = supabase
    .from('opname')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending_approval')

  if (outletId) {
    query = query.eq('outlet_id', outletId)
  } else if (scopeToOutletIds) {
    query = query.in('outlet_id', Array.from(scopeToOutletIds))
  }

  const { count, error } = await query
  if (error) throw new Error(error.message)
  return count || 0
}

/**
 * Buat atau ambil draft opname yang ada hari ini untuk outlet tertentu.
 * Menggunakan service-role client agar tidak terbentrok oleh batasan RLS client-side,
 * namun tetap memverifikasi otorisasi user secara aman.
 */
export async function createOrReuseOpnameDraftAction(
  outletId: string,
  tipe: string = 'harian',
  notes?: string | null
): Promise<{ data: Opname | null; error: string | null }> {
  try {
    const authedClient = await getAuthedClient()
    const staffId = await getCurrentStaffId(authedClient)
    const serviceClient = makeServiceClient()

    await assertStaffCanAccessOutlet(serviceClient, staffId, outletId)

    const todayWIB = await getEffectiveTodayWIB(outletId, serviceClient)

    // Cek opname yang sudah ada hari ini (semua status kecuali rejected)
    const { data: existing, error: existErr } = await serviceClient
      .from('opname')
      .select('*')
      .eq('outlet_id', outletId)
      .eq('tipe', tipe)
      .eq('tanggal', todayWIB)
      .not('status', 'eq', 'rejected')
      .maybeSingle()

    if (existErr) return { data: null, error: `DB error: ${existErr.message}` }

    // Exception handling untuk opname > 1x sehari
    const isOutletTes = outletId === 'eb174b2b-ff69-47eb-97af-b6c824d3ce4a'
    const isEmpangException = todayWIB === '2026-08-23' && outletId === '550e8400-e29b-41d4-a716-446655440002'
    const isJatiwaringinException = (todayWIB === '2026-08-30' || todayWIB === '2026-08-29') && outletId === '550e8400-e29b-41d4-a716-446655440010'
    const isCicurugException = (todayWIB === '2026-09-03' || todayWIB === '2026-09-02') && outletId === 'd9a2ef93-c298-4501-a471-1c5e2b3dff08'
    const CATCHUP_OUTLETS_SEP5 = [
      '550e8400-e29b-41d4-a716-446655440014', // MITRA CIBINONG
      '550e8400-e29b-41d4-a716-446655440018', // MITRA PEKAYON
      '550e8400-e29b-41d4-a716-446655440001', // SUKA SHAWARMA BNR
      '550e8400-e29b-41d4-a716-446655440013', // SUKA SHAWARMA DRAMAGA
      '550e8400-e29b-41d4-a716-446655440010', // SUKA SHAWARMA JATIWARINGIN
    ]
    const isCatchupException = CATCHUP_OUTLETS_SEP5.includes(outletId) && (todayWIB === '2026-09-05' || todayWIB === '2026-09-06')
    const isPamulangException = (todayWIB === '2026-09-24' || todayWIB === '2026-09-25') && outletId === 'bba67dba-2dca-4e98-bdb2-6a9e265e288c'
    const isPekayonException = (todayWIB === '2026-10-18' || todayWIB === '2026-10-19') && outletId === '550e8400-e29b-41d4-a716-446655440018'

    if (existing && existing.status === 'finalized' && (isOutletTes || isEmpangException || isJatiwaringinException || isCicurugException || isCatchupException || isPamulangException || isPekayonException)) {
      // Jika sudah ada draft (mis. ad_hoc) yang sedang aktif, reuse draft tersebut
      const { data: activeDraft } = await serviceClient.from('opname')
        .select('*')
        .eq('outlet_id', outletId)
        .eq('tanggal', todayWIB)
        .eq('status', 'draft')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (activeDraft) {
        if (notes && notes !== activeDraft.notes) {
          await serviceClient.from('opname').update({ notes }).eq('id', activeDraft.id)
        }
        return { data: activeDraft as Opname, error: null }
      }

      const { count } = await serviceClient.from('opname')
        .select('id', { count: 'exact', head: true })
        .eq('outlet_id', outletId)
        .eq('tanggal', todayWIB)
        .not('status', 'eq', 'rejected')

      const maxOpname = isOutletTes ? 999 : 2

      if ((count ?? 0) < maxOpname) {
        const { data, error } = await serviceClient.from('opname')
          .insert({
            outlet_id: outletId,
            tipe: 'ad_hoc',
            status: 'draft',
            created_by: staffId,
            notes: notes || null,
            tanggal: todayWIB,
          })
          .select()
          .single()

        if (error) return { data: null, error: error.message }
        return { data: data as Opname, error: null }
      }
    }

    if (existing) {
      if (notes && notes !== existing.notes && existing.status === 'draft') {
        await serviceClient.from('opname').update({ notes }).eq('id', existing.id)
      }
      return { data: existing as Opname, error: null }
    }

    // Buat draft baru
    const { data, error } = await serviceClient.from('opname')
      .insert({
        outlet_id: outletId,
        tipe,
        status: 'draft',
        created_by: staffId,
        notes: notes || null,
        tanggal: todayWIB,
      })
      .select()
      .single()

    if (error) return { data: null, error: error.message }
    return { data: data as Opname, error: null }
  } catch (e: any) {
    return { data: null, error: e?.message ?? String(e) }
  }
}

/**
 * Ambil draft opname hari ini beserta item-item yang sudah diinput.
 */
export async function fetchTodayOpnameDraftAction(
  outletId: string
): Promise<{ data: (Opname & { opname_item: OpnameItem[] }) | null; error: string | null }> {
  try {
    const authedClient = await getAuthedClient()
    const staffId = await getCurrentStaffId(authedClient)
    const serviceClient = makeServiceClient()

    await assertStaffCanAccessOutlet(serviceClient, staffId, outletId)

    const todayWIB = await getEffectiveTodayWIB(outletId, serviceClient)

    const { data, error } = await serviceClient.from('opname')
      .select('*, opname_item(*)')
      .eq('outlet_id', outletId)
      .eq('tanggal', todayWIB)
      .eq('status', 'draft')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) return { data: null, error: error.message }
    return { data: data as (Opname & { opname_item: OpnameItem[] }) | null, error: null }
  } catch (e: any) {
    return { data: null, error: e?.message ?? String(e) }
  }
}

/**
 * Finalisasi opname lewat server-side service role client.
 */
export async function finalizeOpnameClientAction(
  opnameId: string
): Promise<{ error: string | null }> {
  try {
    const authedClient = await getAuthedClient()
    const staffId = await getCurrentStaffId(authedClient)
    const serviceClient = makeServiceClient()

    const { data: opname, error: opErr } = await serviceClient
      .from('opname')
      .select('id, outlet_id, status, tanggal, created_at')
      .eq('id', opnameId)
      .maybeSingle()

    if (opErr) return { error: `DB error: ${opErr.message}` }
    if (!opname) return { error: 'Opname tidak ditemukan' }
    if (opname.status === 'finalized') return { error: null }

    await assertStaffCanAccessOutlet(serviceClient, staffId, opname.outlet_id)

    // Guard: cegah finalisasi draf lama setelah ada opname final lebih baru di outlet ini.
    const { data: newerFinalized } = await serviceClient
      .from('opname')
      .select('id, tanggal')
      .eq('outlet_id', opname.outlet_id)
      .eq('status', 'finalized')
      .gt('created_at', opname.created_at)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (newerFinalized) {
      return {
        error: `Tidak dapat memfinalisasi draf opname tanggal ${opname.tanggal} karena sudah ada opname final yang lebih baru (${newerFinalized.tanggal}) di outlet ini. Draf lama tidak boleh difinalisasi belakangan agar saldo stok dan periode audit tidak rusak.`,
      }
    }

    // Guard: Pastikan tidak ada Surat Jalan menggantung berstatus 'dikirim'
    // yang barang fisiknya sudah ada di outlet tapi belum diverifikasi di sistem.
    // Jika opname difinalisasi mendahului verifikasi SJ, angka fisik akan menelan
    // kiriman tersebut dan berakibat stok tercatat ganda (double count).
    const { data: pendingSJ } = await serviceClient
      .from('surat_jalan')
      .select('id, document_number')
      .eq('outlet_id', opname.outlet_id)
      .eq('status', 'dikirim')
      .limit(5)

    if (pendingSJ && pendingSJ.length > 0) {
      const sjDocs = pendingSJ
        .map((s) => s.document_number || `SJ-${s.id.slice(0, 8).toUpperCase()}`)
        .join(', ')
      return {
        error: `Tidak dapat memfinalisasi opname! Terdapat ${pendingSJ.length} Surat Jalan berstatus 'dikirim' (${sjDocs}) yang belum diterima. Silakan buka menu Distribusi -> tab TRANSIT lalu klik 'Terima Barang' terlebih dahulu agar stok tidak tercatat ganda!`,
      }
    }

    const { error: rpcErr } = await serviceClient.rpc('finalize_opname', { p_opname_id: opnameId })
    if (rpcErr) return { error: `Finalisasi gagal: ${rpcErr.message}` }

    // Opname yang baru difinalisasi mengubah saldo awal/stok fisik Jurnal Rekonsiliasi:
    // buang cache Jurnal di sekitar tanggal opname (sama dengan approveOpname).
    if (opname.tanggal) bumpDayGenerations(kunciGenerasiOpname(String(opname.tanggal).slice(0, 10)))

    return { error: null }
  } catch (e: any) {
    return { error: e?.message ?? String(e) }
  }
}

/**
 * Cek apakah ada Surat Jalan berstatus 'dikirim' untuk outlet ini.
 * Dipakai oleh OpnameForm untuk menampilkan banner peringatan & mencegah double-count.
 */
export async function checkPendingSuratJalanAction(
  outletId: string
): Promise<{ data: { id: string; document_number: string | null; created_at: string }[]; error: string | null }> {
  try {
    const serviceClient = makeServiceClient()
    const { data, error } = await serviceClient
      .from('surat_jalan')
      .select('id, document_number, created_at')
      .eq('outlet_id', outletId)
      .eq('status', 'dikirim')
      .order('created_at', { ascending: false })

    if (error) return { data: [], error: error.message }
    return { data: (data as any) || [], error: null }
  } catch (e: any) {
    return { data: [], error: e?.message ?? String(e) }
  }
}

/**
 * Ambil total Pemakaian POS bersih per bahan (dalam satuan kecil / gram)
 * untuk periode opname berjalan (atau sesi opname tertentu bila `opnameId` diisi).
 * Dipakai oleh OpnameForm & OpnameDetail agar threshold susut POS
 * (Ayam & Sapi 50%, Kentang 20%, Saos 15%) 100% sinkron dengan Jurnal Rekonsiliasi.
 */
export async function fetchPemakaianPosOpnameAction(
  outletId: string,
  opnameId?: string
): Promise<{ data: Record<string, number> | null; error: string | null }> {
  try {
    const authedClient = await getAuthedClient()
    const staffId = await getCurrentStaffId(authedClient)
    const serviceClient = makeServiceClient()

    await assertStaffCanAccessOutlet(serviceClient, staffId, outletId)

    let opnameTarget: {
      id: string
      created_at: string
      updated_at?: string | null
      status?: string | null
    } | null = null

    if (opnameId) {
      const { data: opRow, error: opErr } = await serviceClient
        .from('opname')
        .select('id, outlet_id, created_at, updated_at, status')
        .eq('id', opnameId)
        .maybeSingle()

      if (opErr) return { data: null, error: opErr.message }
      if (!opRow || opRow.outlet_id !== outletId) {
        return { data: null, error: 'Sesi opname tidak ditemukan untuk outlet ini' }
      }
      opnameTarget = opRow
    }

    const usageMap = await hitungPemakaianPosPeriodeOpname(serviceClient, {
      outletId,
      opname: opnameTarget,
    })

    return { data: usageMap, error: null }
  } catch (e: any) {
    return { data: null, error: e?.message ?? String(e) }
  }
}

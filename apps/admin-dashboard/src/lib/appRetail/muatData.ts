/**
 * Pemuat data layar App Retail (/dashboard/app-retail/*), dipisah dari halaman
 * supaya layar dan alat MCP Hermes domain `app_retail` membaca dengan kueri
 * yang SAMA. Berkas biasa (bukan 'use server') — jangan ekspor dari sini ke
 * klien dan jangan tambahkan pemeriksaan peran: pemanggil yang menjaga
 * (halaman lewat requireRole, Hermes lewat autentikasi kunci).
 *
 * Skema `retail` tidak punya USAGE untuk authenticated; pemanggil yang membaca
 * refund/voucher WAJIB memakai klien service role.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { bacaJumlah } from './jumlahKueri'
import type { OutletApp } from './kesiapanOutlet'

type Db = SupabaseClient<any, any, any>

const WIB_MS = 7 * 60 * 60 * 1000
const HARI_MS = 24 * 60 * 60 * 1000

/** Awal hari (00.00 WIB) yang memuat `sekarang`, sebagai ISO UTC untuk dibandingkan dengan created_at. */
export function awalHariWibIso(sekarang: Date = new Date()): string {
  return new Date(Math.floor((sekarang.getTime() + WIB_MS) / HARI_MS) * HARI_MS - WIB_MS).toISOString()
}

/** Batas bawah/atas rentang tanggal WIB (YYYY-MM-DD, inklusif) sebagai ISO UTC [dari, sampai). */
export function rentangWibIso(dari: string, sampai: string): { dariIso: string; sampaiIso: string } {
  const awal = Date.parse(`${dari}T00:00:00+07:00`)
  const akhir = Date.parse(`${sampai}T00:00:00+07:00`) + HARI_MS
  return { dariIso: new Date(awal).toISOString(), sampaiIso: new Date(akhir).toISOString() }
}

// ---------------------------------------------------------------- Ringkasan

export type RingkasanAppRetail = {
  /** `null` = kueri gagal (tidak diketahui), bukan nol. */
  menuTayang: number | null
  outletMelayani: number | null
  pesanan: number | null
}

/**
 * Tiga kartu halaman Ringkasan App Retail. `sampaiIso` kosong = tanpa batas atas
 * (perilaku halaman: "hari ini" = sejak 00.00 WIB).
 */
export async function muatRingkasanAppRetail(
  supabase: Db,
  opsi: { dariIso: string; sampaiIso?: string },
): Promise<RingkasanAppRetail> {
  let kueriPesanan = supabase
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('source', 'app')
    .gte('created_at', opsi.dariIso)
  if (opsi.sampaiIso) kueriPesanan = kueriPesanan.lt('created_at', opsi.sampaiIso)

  const [menuRes, outletRes, orderRes] = await Promise.all([
    supabase.from('menu_items').select('id', { count: 'exact', head: true }).eq('tampil_di_app', true),
    // Definisi "melayani aplikasi" harus sama dengan GET /api/v1/outlets:
    // app_enabled DAN bukan marketplace. Tanpa .neq, kartu ini menghitung
    // outlet virtual yang tidak pernah dilihat pelanggan.
    supabase.from('outlets').select('id', { count: 'exact', head: true })
      .eq('app_enabled', true).neq('type', 'marketplace'),
    kueriPesanan,
  ])
  return {
    menuTayang: bacaJumlah(menuRes),
    outletMelayani: bacaJumlah(outletRes),
    pesanan: bacaJumlah(orderRes),
  }
}

// ---------------------------------------------------------------- Pesanan

export const KOLOM_PESANAN_APP = 'id, order_number, outlet_id, status, kitchen_receipt_printed, created_at, total_amount'
/** Nilai cadangan bila `app_pengaturan.menit_tertahan` kosong (sama dengan halaman Pesanan). */
export const MENIT_TERTAHAN_BAWAAN = 10

/** Pesanan aplikasi sejak `dariIso` (dan sebelum `sampaiIso` bila diisi), terbaru dulu. */
export function kueriPesananApp(db: Db, dariIso: string, sampaiIso?: string) {
  let q = db.from('orders').select(KOLOM_PESANAN_APP).eq('sales_source', 'app').gte('created_at', dariIso)
  if (sampaiIso) q = q.lt('created_at', sampaiIso)
  return q.order('created_at', { ascending: false })
}

/** Antrean "Perlu dikembalikan": refund berstatus 'perlu', terlama dulu. */
export function kueriRefundPerlu(db: Db, kolom: string) {
  return db.schema('retail').from('refund_pesanan').select(kolom).eq('status', 'perlu').order('dibuat_pada', { ascending: true })
}

export function kueriPengaturanTertahan(db: Db) {
  return db.from('app_pengaturan').select('menit_tertahan').eq('id', 1).maybeSingle()
}

// ---------------------------------------------------------------- Outlet

export const PUSAT_OUTLET_ID = '550e8400-e29b-41d4-a716-446655440001'
export const MENIT_PESAN_TERAKHIR_BAWAAN = 30

export type TutupAktif = { id: string; outlet_id: string | null; sampai: string; alasan: string | null }
export type MenuRingkas = { id: string; name: string }

/**
 * Bagian layar Outlet Aplikasi yang dibaca dengan klien sesi (RLS): daftar
 * outlet + jumlah menu umum tayang.
 */
export async function muatOutletAppDasar(supabase: Db): Promise<{
  outlets: OutletApp[]
  jumlahMenuTayang: number | null
  galat: string | null
}> {
  // Outlet tes SENGAJA tidak disaring. Aturan "outlet tes jangan masuk
  // perhitungan" berlaku untuk laporan, bukan layar ini: retail-gateway juga
  // tidak menyaringnya, dan outlet tes satu-satunya baris app_enabled = true
  // hari ini. Menyaringnya akan menyembunyikan satu-satunya outlet yang
  // sedang melayani aplikasi. Marketplace dibuang karena gateway pun membuangnya.
  const [outletRes, menuRes] = await Promise.all([
    supabase
      .from('outlets')
      .select('id, name, type, is_active, app_enabled, open_hour, close_hour')
      .neq('type', 'marketplace')
      .order('name'),
    // `outlet_id IS NULL` = menu umum, satu-satunya yang benar-benar berlaku di
    // SEMUA outlet. Baris ber-outlet_id hanya muncul di outlet pemiliknya
    // (gateway: `outlet_id.is.null,outlet_id.eq.<id>`), jadi memasukkannya ke
    // angka yang dipakai untuk setiap baris tabel akan melebih-lebihkan.
    supabase.from('menu_items').select('id', { count: 'exact', head: true })
      .eq('tampil_di_app', true).is('outlet_id', null),
  ])
  return {
    outlets: (outletRes.data ?? []) as OutletApp[],
    jumlahMenuTayang: bacaJumlah(menuRes),
    galat: outletRes.error?.message ?? null,
  }
}

/**
 * Data pengaman operasional (tutup sementara/menu habis/jam). Hanya bisa
 * dibaca owner/admin -- pemanggil WAJIB memakai service client.
 */
export async function muatPengamanOutletApp(
  svc: Db,
  outlets: { id: string }[],
  sekarang: Date = new Date(),
): Promise<{
  tutupAktif: TutupAktif[]
  menuAplikasi: MenuRingkas[]
  daftarHabis: Record<string, string[]>
  menitPesanTerakhir: number
  galat: string[]
}> {
  const [tutupRes, menuAplikasiRes, kioskRes, pengaturanRes] = await Promise.all([
    svc.from('outlet_tutup_sementara').select('id, outlet_id, sampai, alasan')
      .is('dicabut_pada', null).gt('sampai', sekarang.toISOString()),
    svc.from('menu_items').select('id, name').eq('tampil_di_app', true).order('sort_order'),
    svc.from('kiosk_settings').select('outlet_id, value').eq('key', 'unavailable_menu_ids'),
    svc.from('app_pengaturan').select('menit_pesan_terakhir').eq('id', 1).maybeSingle(),
  ])
  return {
    tutupAktif: (tutupRes.data ?? []) as TutupAktif[],
    menuAplikasi: (menuAplikasiRes.data ?? []) as MenuRingkas[],
    daftarHabis: susunDaftarHabis((kioskRes.data ?? []) as { outlet_id: string; value: string | null }[], outlets),
    menitPesanTerakhir: (pengaturanRes.data as { menit_pesan_terakhir?: number } | null)?.menit_pesan_terakhir ?? MENIT_PESAN_TERAKHIR_BAWAAN,
    galat: [tutupRes.error, menuAplikasiRes.error, kioskRes.error, pengaturanRes.error].filter(Boolean).map((e) => e!.message),
  }
}

/**
 * Daftar menu habis per outlet dari `kiosk_settings.unavailable_menu_ids`.
 * Outlet tanpa baris sendiri "mewarisi" daftar PUSAT (sama dengan aturan
 * POS & gateway, apps/retail-gateway/src/lib/menuHabisOutlet.ts) -- kalau
 * tidak, dialog & hitungan "Menu habis (N)" akan diam-diam menampilkan
 * kosong padahal PUSAT sedang menandai menu itu habis di outlet ini juga.
 */
export function susunDaftarHabis(
  kioskRows: { outlet_id: string; value: string | null }[],
  outlets: { id: string }[],
): Record<string, string[]> {
  const mentahPerOutlet: Record<string, string[]> = {}
  for (const r of kioskRows) {
    try {
      const v = JSON.parse(r.value ?? '[]')
      mentahPerOutlet[r.outlet_id] = Array.isArray(v) ? v : []
    } catch {
      mentahPerOutlet[r.outlet_id] = []
    }
  }
  const daftarHabis: Record<string, string[]> = {}
  for (const o of outlets) {
    daftarHabis[o.id] = mentahPerOutlet[o.id] ?? mentahPerOutlet[PUSAT_OUTLET_ID] ?? []
  }
  return daftarHabis
}

/** Jumlah menu aplikasi yang ditandai habis di satu outlet (angka tombol "Menu habis (N)"). */
export function idMenuHabisAplikasi(daftarHabis: Record<string, string[]>, outletId: string, menuAplikasi: MenuRingkas[]): string[] {
  return (daftarHabis[outletId] ?? []).filter((id) => menuAplikasi.some((m) => m.id === id))
}

// ---------------------------------------------------------------- Voucher

export type RingkasanVoucher = { voucher_id: string; terpakai: number; total_potongan: number | string }

/** Semua data layar Voucher Aplikasi. Wajib service client (skema retail). */
export async function muatDataVoucherApp(db: Db): Promise<{
  vouchers: Record<string, unknown>[]
  ringkasan: RingkasanVoucher[]
  menu: MenuRingkas[]
  kategori: MenuRingkas[]
  outlet: MenuRingkas[]
  galat: string[]
}> {
  const retail = db.schema('retail')
  const [vRes, rRes, menuRes, katRes, outRes] = await Promise.all([
    retail.from('vouchers').select('*').order('created_at', { ascending: false }),
    retail.from('voucher_ringkasan').select('voucher_id, terpakai, total_potongan'),
    db.from('menu_items').select('id, name').eq('tampil_di_app', true).order('name'),
    db.from('categories').select('id, name').order('name'),
    db.from('outlets').select('id, name').eq('app_enabled', true).order('name'),
  ])
  return {
    vouchers: (vRes.data ?? []) as Record<string, unknown>[],
    ringkasan: (rRes.data ?? []) as RingkasanVoucher[],
    menu: (menuRes.data ?? []) as MenuRingkas[],
    kategori: (katRes.data ?? []) as MenuRingkas[],
    outlet: (outRes.data ?? []) as MenuRingkas[],
    galat: [vRes.error, rRes.error, menuRes.error, katRes.error, outRes.error].filter(Boolean).map((e) => e!.message),
  }
}

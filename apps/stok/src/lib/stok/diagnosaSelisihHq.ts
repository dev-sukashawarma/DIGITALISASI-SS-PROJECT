/**
 * Mesin analisa kemungkinan penyebab selisih opname khusus Gudang Pusat (HQ).
 *
 * Murni (tanpa React/Supabase) supaya deterministik dan mudah diuji.
 * Menggabungkan dua kelompok sinyal yang relevan dengan arah selisih:
 * 1. Pola Salah Input / Salah Hitung:
 *    - SALAH_INPUT_SATUAN : rasio fisik vs sistem mendekati faktor konversi satuan
 *    - SALAH_INPUT_KOMA   : rasio fisik vs sistem ~10x atau ~100x (kelebihan/kurang 0 / koma)
 *    - SALAH_INPUT_NOL    : fisik diisi 0 padahal stok sistem masih signifikan
 *    - REBOUND_OPNAME_LALU: selisih berbalik arah & besarnya mirip opname HQ sebelumnya
 *    - TUKAR_BAHAN        : selisih berlawanan antar bahan sejenis / substitusi
 *    - KELIPATAN_KEMASAN  : selisih pas kelipatan 1 satuan besar/kemasan utuh
 * 2. Jejak Transaksi Gudang HQ (selaras arah selisih):
 *    - WASTE_PENDING      : laporan waste di HQ belum disetujui saat opname (khusus selisih -)
 *    - SJ_PENDING         : Surat Jalan keluar ke outlet masih berjalan/pending atau qty kirim != terima
 *    - SJ_KELUAR_COCOK    : Surat Jalan keluar sekitar opname dengan qty cocok besarnya selisih
 *    - PO_TERBUKA         : PO vendor terbuka / belum diterima penuh di gudang (khusus selisih +)
 *    - PO_MASUK_COCOK     : Penerimaan PO sekitar waktu opname dengan qty cocok selisih
 *    - RETUR_PENDING      : Retur dari outlet belum diverifikasi terima di kitchen HQ (khusus selisih +)
 *    - ADJUSTMENT_MANUAL  : Penyesuaian / koreksi manual di ledger periode opname
 * 3. Fallback:
 *    - SUSUT_TIDAK_TERCATAT: bila tak ada sinyal spesifik di atas
 */

import { cariTukarBahan, isKelipatanKemasan } from './diagnosaSelisih'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'

export type KategoriPenyebabHq =
  | 'SALAH_INPUT_SATUAN'
  | 'SALAH_INPUT_NOL'
  | 'SALAH_INPUT_KOMA'
  | 'TUKAR_BAHAN'
  | 'KELIPATAN_KEMASAN'
  | 'REBOUND_OPNAME_LALU'
  | 'WASTE_PENDING'
  | 'SJ_PENDING'
  | 'SJ_KELUAR_COCOK'
  | 'PO_TERBUKA'
  | 'PO_MASUK_COCOK'
  | 'RETUR_PENDING'
  | 'ADJUSTMENT_MANUAL'
  | 'SUSUT_TIDAK_TERCATAT'

export type TingkatKeyakinan = 'tinggi' | 'sedang' | 'rendah'

export interface DokumenSjTerkaitHq {
  id: string
  document_number: string
  outlet_tujuan: string
  status: string
  qty_dikirim_label: string
  qty_terima_label: string | null
  ada_selisih_terima: boolean
  setelah_opname?: boolean
  /** Waktu draft SJ dibuat (ISO) */
  created_at?: string | null
  /** Waktu dokumen SJ diverifikasi kirim & memotong stok Gudang HQ (ISO) */
  verif_gudang_at?: string | null
  /** Waktu finalisasi Opname HQ pembanding (ISO) */
  opname_cutoff_at?: string | null
}

export interface KemungkinanSelisihHq {
  kategori: KategoriPenyebabHq
  /** Skor 0–100 untuk mengurutkan kemungkinan terkuat di atas */
  skor: number
  tingkat: TingkatKeyakinan
  /** Judul singkat untuk badge / UI */
  judul: string
  /** Penjelasan ringkas 1 baris untuk UI Detail Opname */
  ringkas: string
  /** Penjelasan padat untuk PDF (tidak mengulang isi array `bukti`) */
  detail: string
  /** Daftar bukti dokumen/transaksi pendukung (nomor SJ, PO, Retur, dsb.) */
  bukti: string[]
  /** Metadata terstruktur Surat Jalan terkait (status live & link langsung ke app Distribusi) */
  surat_jalan_terkait?: DokumenSjTerkaitHq[]
}

export interface BahanInfoHq {
  id: string
  nama: string
  kategori: string | null
  satuan: string
  satuan_tengah: string | null
  faktor_tengah: number | null
  satuan_kecil: string | null
  faktor_tampilan: number | null
}

export interface OpnameItemInputHq {
  bahan_baku_id: string
  qty_fisik: number | null
  qty_system: number
  selisih: number
  flagged: boolean
  catatan?: string | null
}

export interface PrevOpnameItemHq {
  bahan_baku_id: string
  selisih: number
  tanggal: string
}

export interface WastePendingHq {
  bahan_baku_id: string
  qty_kecil: number
  jumlah_laporan: number
  alasan_list?: string[]
}

export interface SuratJalanBuktiHq {
  id: string
  document_number: string
  outlet_tujuan: string
  status: string
  created_at: string
  /** Waktu dokumen SJ diverifikasi kirim & memotong stok Gudang HQ (ISO) */
  verif_gudang_at?: string | null
  bahan_baku_id: string
  /** Qty dikirim dalam satuan kecil */
  qty_dikirim_kecil: number
  /** Qty diterima dalam satuan kecil (null bila belum diverifikasi) */
  qty_terima_kecil: number | null
  /** Resolusi selisih terima oleh Pusat (jika sudah diselesaikan) */
  resolusi_selisih?: string | null
  /** True bila diverif kirim / dibuat sesudah waktu cutoff opname (dalam jendela dekat) */
  setelah_opname?: boolean
}

export interface PoBuktiHq {
  id: string
  nomor_po: string
  supplier_nama: string
  status: string
  tanggal_po: string
  bahan_baku_id: string
  /** Qty pesan dalam satuan kecil */
  qty_pesan_kecil: number
  /** Qty sudah diterima dalam satuan kecil */
  qty_terima_kecil: number
  /** True bila ada penerimaan setelah cutoff opname (dalam jendela dekat) */
  terima_setelah_opname?: boolean
}

export interface ReturBuktiHq {
  id: string
  nomor_retur: string
  outlet_asal: string
  status: string
  created_at: string
  bahan_baku_id: string
  /** Qty klaim dalam satuan kecil */
  qty_klaim_kecil: number
}

export interface AdjustmentBuktiHq {
  id: string
  created_at: string
  bahan_baku_id: string
  /** Qty bertanda dalam satuan kecil */
  qty_kecil: number
  catatan: string | null
}

export interface DiagnosaHqContext {
  items: OpnameItemInputHq[]
  bahanMap: Record<string, BahanInfoHq>
  /** Waktu finalisasi Opname HQ (ISO) untuk membandingkan jam verif dokumen SJ */
  opname_cutoff_at?: string | null
  pasanganSubstitusi?: [string, string][]
  prevOpnameItems?: PrevOpnameItemHq[]
  wastePending?: WastePendingHq[]
  suratJalan?: SuratJalanBuktiHq[]
  purchaseOrders?: PoBuktiHq[]
  returPending?: ReturBuktiHq[]
  adjustments?: AdjustmentBuktiHq[]
}

function tingkatDariSkor(skor: number): TingkatKeyakinan {
  if (skor >= 75) return 'tinggi'
  if (skor >= 45) return 'sedang'
  return 'rendah'
}

function fmtQty(qty: number, b: BahanInfoHq | undefined): string {
  if (!b) return String(Math.round(qty * 100) / 100)
  return formatTriUnitSaldoFromGram(
    qty,
    b.satuan,
    b.satuan_tengah,
    b.faktor_tengah,
    b.satuan_kecil,
    b.faktor_tampilan,
    false,
  )
}

function fmtSignedQty(qty: number, b: BahanInfoHq | undefined): string {
  const prefix = qty > 0 ? '+' : qty < 0 ? '-' : ''
  return `${prefix}${fmtQty(Math.abs(qty), b)}`
}

function fmtTanggalSingkat(iso: string | null | undefined): string {
  if (!iso) return '-'
  const d = String(iso).slice(0, 10)
  const [y, m, day] = d.split('-').map(Number)
  if (!y || !m || !day) return d
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function dekatDengan(nilai: number, target: number, toleransiRasio: number): boolean {
  if (!(target > 0) || !(nilai > 0)) return false
  return Math.abs(nilai - target) / target <= toleransiRasio
}

function rasioKemiripan(a: number, b: number): number {
  const aa = Math.abs(a)
  const bb = Math.abs(b)
  if (aa === 0 || bb === 0) return 0
  return Math.min(aa, bb) / Math.max(aa, bb)
}

const SJ_STATUS_TERBUKA = new Set([
  'draft',
  'pending',
  'dikirim',
  'dikirim_lengkap',
  'in_transit',
  'menunggu_verifikasi',
  'diterima_sebagian',
])
const PO_STATUS_TERBUKA = new Set(['draft', 'dikirim_ke_supplier', 'sebagian_diterima'])
const RETUR_STATUS_BELUM_DITERIMA = new Set(['diajukan', 'disetujui_manager', 'dalam_pengiriman'])

/**
 * Jalankan analisa kemungkinan penyebab selisih untuk seluruh bahan berselisih
 * pada satu sesi opname Gudang Pusat (HQ).
 *
 * Hasil: Record<bahan_baku_id, KemungkinanSelisihHq[]> terurut dari skor tertinggi.
 */
export function analisaSelisihOpnameHq(ctx: DiagnosaHqContext): Record<string, KemungkinanSelisihHq[]> {
  const hasil: Record<string, KemungkinanSelisihHq[]> = {}

  const itemsBerselisih = ctx.items.filter(
    (it) => it.qty_fisik !== null && Math.abs(Number(it.selisih || 0)) > 0.01,
  )
  if (itemsBerselisih.length === 0) return hasil

  const prevByBahan = new Map<string, PrevOpnameItemHq>()
  for (const p of ctx.prevOpnameItems ?? []) {
    if (!prevByBahan.has(p.bahan_baku_id)) prevByBahan.set(p.bahan_baku_id, p)
  }

  const wasteByBahan = new Map<string, WastePendingHq>()
  for (const w of ctx.wastePending ?? []) {
    if (w.qty_kecil > 0) wasteByBahan.set(w.bahan_baku_id, w)
  }

  const sjByBahan = new Map<string, SuratJalanBuktiHq[]>()
  for (const sj of ctx.suratJalan ?? []) {
    const arr = sjByBahan.get(sj.bahan_baku_id) ?? []
    arr.push(sj)
    sjByBahan.set(sj.bahan_baku_id, arr)
  }

  const poByBahan = new Map<string, PoBuktiHq[]>()
  for (const po of ctx.purchaseOrders ?? []) {
    const arr = poByBahan.get(po.bahan_baku_id) ?? []
    arr.push(po)
    poByBahan.set(po.bahan_baku_id, arr)
  }

  const returByBahan = new Map<string, ReturBuktiHq[]>()
  for (const r of ctx.returPending ?? []) {
    const arr = returByBahan.get(r.bahan_baku_id) ?? []
    arr.push(r)
    returByBahan.set(r.bahan_baku_id, arr)
  }

  const adjByBahan = new Map<string, AdjustmentBuktiHq[]>()
  for (const a of ctx.adjustments ?? []) {
    const arr = adjByBahan.get(a.bahan_baku_id) ?? []
    arr.push(a)
    adjByBahan.set(a.bahan_baku_id, arr)
  }

  const tukarMap = cariTukarBahan(
    itemsBerselisih.map((it) => {
      const b = ctx.bahanMap[it.bahan_baku_id]
      return {
        id: it.bahan_baku_id,
        nama: b?.nama ?? it.bahan_baku_id,
        satuan: b?.satuan ?? '',
        selisih: Number(it.selisih),
        kemasan: Number(b?.faktor_tampilan) || 1,
      }
    }),
    ctx.pasanganSubstitusi ?? [],
  )

  for (const it of itemsBerselisih) {
    const b = ctx.bahanMap[it.bahan_baku_id]
    const qtyFisik = Number(it.qty_fisik ?? 0)
    const qtySystem = Number(it.qty_system ?? 0)
    const selisih = Number(it.selisih ?? 0)
    const absSelisih = Math.abs(selisih)
    const kemasanQty = Number(b?.faktor_tampilan) || 1
    const faktorTengah = Number(b?.faktor_tengah) || 0

    const list: KemungkinanSelisihHq[] = []
    const tambah = (k: Omit<KemungkinanSelisihHq, 'tingkat'>) => {
      list.push({ ...k, tingkat: tingkatDariSkor(k.skor) })
    }

    // ── 1. Salah Input: Terinput 0 padahal stok sistem masih signifikan ──
    const ambangNolSignifikan = kemasanQty > 1 ? kemasanQty * 0.5 : 5
    if (qtyFisik === 0 && qtySystem >= ambangNolSignifikan) {
      const skor = qtySystem >= kemasanQty * 2 ? 84 : 68
      tambah({
        kategori: 'SALAH_INPUT_NOL',
        skor,
        judul: 'Salah Input (Terisi 0)',
        ringkas: `Fisik diisi 0 padahal stok sistem masih ${fmtQty(qtySystem, b)}.`,
        detail: `Fisik tercatat 0 sementara saldo sistem ${fmtQty(qtySystem, b)} — cek apakah lupa dihitung atau tertimpa angka 0.`,
        bukti: [],
      })
    }

    // ── 2. Salah Input: Salah Kolom / Satuan (Besar <-> Tengah <-> Kecil) ──
    let cocokSatuan = false
    if (qtyFisik > 0 && qtySystem > 0 && b) {
      const kandidatFaktor: Array<{ faktor: number; satA: string; satB: string }> = []
      if (faktorTengah > 1 && b.satuan_tengah) {
        kandidatFaktor.push({ faktor: faktorTengah, satA: b.satuan, satB: b.satuan_tengah })
      }
      if (kemasanQty > 1 && b.satuan_kecil) {
        kandidatFaktor.push({ faktor: kemasanQty, satA: b.satuan, satB: b.satuan_kecil })
      }
      if (faktorTengah > 1 && kemasanQty > faktorTengah && b.satuan_tengah && b.satuan_kecil) {
        kandidatFaktor.push({
          faktor: kemasanQty / faktorTengah,
          satA: b.satuan_tengah,
          satB: b.satuan_kecil,
        })
      }

      const rasioBesar = Math.max(qtyFisik / qtySystem, qtySystem / qtyFisik)
      let terbaik: { faktor: number; satA: string; satB: string; err: number } | null = null
      for (const k of kandidatFaktor) {
        if (k.faktor <= 1.5) continue
        const err = Math.abs(rasioBesar - k.faktor) / k.faktor
        if (err <= 0.15 && (!terbaik || err < terbaik.err)) {
          terbaik = { ...k, err }
        }
      }

      if (terbaik) {
        cocokSatuan = true
        const skor = terbaik.err <= 0.05 ? 89 : 79
        const arah = qtyFisik > qtySystem ? 'lebih besar' : 'lebih kecil'
        const faktorStr = Number.isInteger(terbaik.faktor)
          ? String(terbaik.faktor)
          : terbaik.faktor.toFixed(1)
        tambah({
          kategori: 'SALAH_INPUT_SATUAN',
          skor,
          judul: 'Salah Input Satuan / Kolom',
          ringkas: `Fisik ~${faktorStr}× ${arah} dari sistem (cek kolom ${terbaik.satA} vs ${terbaik.satB}).`,
          detail: `Rasio Fisik (${fmtQty(qtyFisik, b)}) vs Sistem (${fmtQty(qtySystem, b)}) mendekati konversi ${faktorStr}× (${terbaik.satA} ↔ ${terbaik.satB}); kemungkinan salah kolom satuan.`,
          bukti: [],
        })
      }
    }

    // ── 3. Salah Input: Salah Ketik Koma / Kelebihan atau Kurang Nol (~10x / ~100x) ──
    if (!cocokSatuan && qtyFisik > 0 && qtySystem > 0) {
      const rasioBesar = Math.max(qtyFisik / qtySystem, qtySystem / qtyFisik)
      const faktorKoma = [10, 100].find((f) => Math.abs(rasioBesar - f) / f <= 0.1)
      if (faktorKoma) {
        const err = Math.abs(rasioBesar - faktorKoma) / faktorKoma
        const skor = err <= 0.05 ? 81 : 69
        const arah = qtyFisik > qtySystem ? 'kelebihan nol / salah koma' : 'kurang nol / salah koma'
        tambah({
          kategori: 'SALAH_INPUT_KOMA',
          skor,
          judul: 'Salah Ketik Koma / Angka Nol',
          ringkas: `Fisik berselisih ~${faktorKoma}× terhadap sistem (${arah}).`,
          detail: `Fisik (${fmtQty(qtyFisik, b)}) berbeda ~${faktorKoma}× dari Sistem (${fmtQty(qtySystem, b)}); cek kemungkinan ${arah}.`,
          bukti: [],
        })
      }
    }

    // ── 4. Efek Pantul (Rebound) dari Opname Sebelumnya ──
    const prev = prevByBahan.get(it.bahan_baku_id)
    if (prev && Math.abs(prev.selisih) > 0.01 && Math.sign(prev.selisih) !== Math.sign(selisih)) {
      const sim = rasioKemiripan(selisih, prev.selisih)
      if (sim >= 0.5) {
        const skor = sim >= 0.85 ? 91 : sim >= 0.65 ? 77 : 64
        const tglPrev = fmtTanggalSingkat(prev.tanggal)
        tambah({
          kategori: 'REBOUND_OPNAME_LALU',
          skor,
          judul: 'Salah Input Opname Lalu (Efek Pantul)',
          ringkas: `Opname ${tglPrev} selisih berlawanan ${fmtSignedQty(prev.selisih, b)} (mirip ${Math.round(sim * 100)}%).`,
          detail: `Opname ${tglPrev} berselisih ${fmtSignedQty(prev.selisih, b)} lalu kini berbalik ${fmtSignedQty(selisih, b)} (kemiripan ${Math.round(sim * 100)}%) — indikasi kuat salah input/hitung sesi lalu.`,
          bukti: [],
        })
      }
    }

    // ── 5. Tukar Bahan (Salah Pilih Bahan Sejenis / Substitusi) ──
    const pasangan = tukarMap.get(it.bahan_baku_id)
    if (pasangan && pasangan.length > 0) {
      const ringkasPasangan = pasangan
        .map((p) => `${p.nama} (${fmtSignedQty(p.selisih, ctx.bahanMap[p.id])})`)
        .join(', ')
      tambah({
        kategori: 'TUKAR_BAHAN',
        skor: 86,
        judul: 'Salah Pilih Bahan (Tukar Catatan)',
        ringkas: `Selisih berlawanan dengan ${ringkasPasangan}.`,
        detail: `Selisih berlawanan arah dengan ${ringkasPasangan} — kemungkinan fisik dihitung di bawah nama bahan yang tertukar.`,
        bukti: [],
      })
    }

    // ── 6. Waste Belum Disetujui saat Opname (khusus selisih minus) ──
    const waste = wasteByBahan.get(it.bahan_baku_id)
    if (waste && waste.qty_kecil > 0 && selisih < 0) {
      const sim = rasioKemiripan(absSelisih, waste.qty_kecil)
      const skor = sim >= 0.8 ? 92 : waste.qty_kecil >= absSelisih * 0.25 ? 74 : 52
      const alasanStr =
        waste.alasan_list && waste.alasan_list.length > 0
          ? ` (${waste.alasan_list.slice(0, 2).join('; ')})`
          : ''
      tambah({
        kategori: 'WASTE_PENDING',
        skor,
        judul: 'Waste Belum Disetujui',
        ringkas: `${waste.jumlah_laporan} laporan waste (${fmtQty(waste.qty_kecil, b)}) masih pending saat opname.`,
        detail: `${waste.jumlah_laporan} laporan waste sebesar ${fmtQty(waste.qty_kecil, b)}${alasanStr} belum disetujui saat opname sehingga belum memotong sistem.`,
        bukti: [],
      })
    }

    // ── 7 & 8. Surat Jalan Keluar ke Outlet (Pending / Selisih Terima / Qty Cocok) ──
    const sjList = sjByBahan.get(it.bahan_baku_id) ?? []
    if (sjList.length > 0) {
      const sjTerbuka = sjList.filter((s) => SJ_STATUS_TERBUKA.has(s.status.toLowerCase()))
      const sjBedaTerima = sjList.filter((s) => {
        const st = s.status.toLowerCase()
        if (st === 'dibatalkan' || st === 'cancelled' || st === 'draft') return false
        // Bila Pusat sudah menetapkan resolusi selisih pada item SJ ini, jangan lagi dituduh SJ_PENDING
        if (s.resolusi_selisih) return false
        return s.qty_terima_kecil !== null && Math.abs(s.qty_dikirim_kecil - s.qty_terima_kecil) > 0.01
      })

      if (sjTerbuka.length > 0 || sjBedaTerima.length > 0) {
        const gabungan = [...sjTerbuka, ...sjBedaTerima.filter((x) => !sjTerbuka.some((t) => t.id === x.id))]
        const cocokLangsung = gabungan.some(
          (s) =>
            dekatDengan(s.qty_dikirim_kecil, absSelisih, 0.2) ||
            (s.qty_terima_kecil !== null &&
              dekatDengan(Math.abs(s.qty_dikirim_kecil - s.qty_terima_kecil), absSelisih, 0.2)),
        )
        const totalTerbuka = sjTerbuka.reduce((acc, s) => acc + s.qty_dikirim_kecil, 0)
        const cocokTotal = totalTerbuka > 0 && dekatDengan(totalTerbuka, absSelisih, 0.2)
        const skor = cocokLangsung || cocokTotal ? 88 : sjBedaTerima.length > 0 ? 64 : 58

        const buktiSj = gabungan.slice(0, 3).map((s) => {
          const beda =
            s.qty_terima_kecil !== null && Math.abs(s.qty_dikirim_kecil - s.qty_terima_kecil) > 0.01
              ? `kirim ${fmtQty(s.qty_dikirim_kecil, b)} / terima ${fmtQty(s.qty_terima_kecil, b)}`
              : `${fmtQty(s.qty_dikirim_kecil, b)}`
          return `${s.document_number} -> ${s.outlet_tujuan} (${s.status}, ${beda})`
        })

        const sjTerkaitPending: DokumenSjTerkaitHq[] = gabungan.slice(0, 3).map((s) => ({
          id: s.id,
          document_number: s.document_number,
          outlet_tujuan: s.outlet_tujuan,
          status: s.status,
          qty_dikirim_label: fmtQty(s.qty_dikirim_kecil, b),
          qty_terima_label: s.qty_terima_kecil !== null ? fmtQty(s.qty_terima_kecil, b) : null,
          ada_selisih_terima:
            s.qty_terima_kecil !== null && Math.abs(s.qty_dikirim_kecil - s.qty_terima_kecil) > 0.01,
          setelah_opname: s.setelah_opname,
          created_at: s.created_at,
          verif_gudang_at: s.verif_gudang_at ?? null,
          opname_cutoff_at: ctx.opname_cutoff_at ?? null,
        }))

        tambah({
          kategori: 'SJ_PENDING',
          skor,
          judul: sjBedaTerima.length > 0 ? 'Surat Jalan Pending / Beda Terima' : 'Surat Jalan Keluar Belum Selesai',
          ringkas: `${gabungan.length} SJ ke outlet terkait (${gabungan[0].document_number}${gabungan.length > 1 ? ` +${gabungan.length - 1}` : ''}).`,
          detail:
            selisih < 0
              ? `${gabungan.length} SJ keluar belum tuntas/beda terima — fisik kemungkinan sudah keluar gudang.`
              : `${gabungan.length} SJ keluar belum tuntas/beda terima — sistem terpotong namun barang kemungkinan masih di rak.`,
          bukti: buktiSj,
          surat_jalan_terkait: sjTerkaitPending,
        })
      }

      const opCutoffMs = ctx.opname_cutoff_at ? Date.parse(ctx.opname_cutoff_at) : NaN
      const isSjMepetAtauPascaOpname = (s: SuratJalanBuktiHq): boolean => {
        if (s.setelah_opname) return true
        if (!Number.isFinite(opCutoffMs)) return false
        const effMs = Date.parse(s.verif_gudang_at || s.created_at)
        if (!Number.isFinite(effMs)) return false
        // Pasca opname atau mepet <= 30 menit sebelum jam opname
        return effMs >= opCutoffMs - 30 * 60 * 1000
      }

      const sjSelesaiCocok = sjList.filter(
        (s) =>
          !SJ_STATUS_TERBUKA.has(s.status.toLowerCase()) &&
          s.status.toLowerCase() !== 'dibatalkan' &&
          dekatDengan(s.qty_dikirim_kecil, absSelisih, 0.05) &&
          isSjMepetAtauPascaOpname(s),
      )
      if (sjSelesaiCocok.length > 0) {
        const adaSetelah = sjSelesaiCocok.some((s) => s.setelah_opname)
        const skor = adaSetelah && selisih < 0 ? 84 : 68
        const buktiCocok = sjSelesaiCocok
          .slice(0, 2)
          .map(
            (s) =>
              `${s.document_number} -> ${s.outlet_tujuan} (${fmtQty(s.qty_dikirim_kecil, b)}, ${fmtTanggalSingkat(s.verif_gudang_at || s.created_at)}${s.setelah_opname ? ', kirim pasca opname' : ', mepet jam opname'})`,
          )
        const sjTerkaitCocok: DokumenSjTerkaitHq[] = sjSelesaiCocok.slice(0, 2).map((s) => ({
          id: s.id,
          document_number: s.document_number,
          outlet_tujuan: s.outlet_tujuan,
          status: s.status,
          qty_dikirim_label: fmtQty(s.qty_dikirim_kecil, b),
          qty_terima_label: s.qty_terima_kecil !== null ? fmtQty(s.qty_terima_kecil, b) : null,
          ada_selisih_terima:
            s.qty_terima_kecil !== null && Math.abs(s.qty_dikirim_kecil - s.qty_terima_kecil) > 0.01,
          setelah_opname: s.setelah_opname,
          created_at: s.created_at,
          verif_gudang_at: s.verif_gudang_at ?? null,
          opname_cutoff_at: ctx.opname_cutoff_at ?? null,
        }))
        tambah({
          kategori: 'SJ_KELUAR_COCOK',
          skor,
          judul: adaSetelah ? 'Barang Keluar Sebelum SJ Dikirim' : 'SJ Mepet Jam Opname',
          ringkas: `Selisih cocok dengan ${sjSelesaiCocok[0].document_number} (${fmtQty(sjSelesaiCocok[0].qty_dikirim_kecil, b)}).`,
          detail: adaSetelah
            ? 'Surat Jalan dikirim sesudah waktu opname dengan qty sama — kemungkinan fisik sudah keluar sebelum SJ dikirim.'
            : 'Surat Jalan dikirim sangat mepet dengan jam opname — cek apakah fisik ikut terhitung atau sudah diambil.',
          bukti: buktiCocok,
          surat_jalan_terkait: sjTerkaitCocok,
        })
      }
    }

    // ── 9. Purchase Order (PO Terbuka khusus selisih +, atau Terima PO qty cocok) ──
    const poList = poByBahan.get(it.bahan_baku_id) ?? []
    if (poList.length > 0) {
      if (selisih > 0) {
        const poTerbuka = poList.filter(
          (p) => PO_STATUS_TERBUKA.has(p.status.toLowerCase()) && p.qty_pesan_kecil - p.qty_terima_kecil > 0.01,
        )
        if (poTerbuka.length > 0) {
          const sisaCocok = poTerbuka.some((p) =>
            dekatDengan(p.qty_pesan_kecil - p.qty_terima_kecil, absSelisih, 0.2),
          )
          const skor = sisaCocok ? 90 : 62
          const buktiPo = poTerbuka
            .slice(0, 2)
            .map(
              (p) =>
                `${p.nomor_po} (${p.supplier_nama}, sisa ${fmtQty(p.qty_pesan_kecil - p.qty_terima_kecil, b)})`,
            )
          tambah({
            kategori: 'PO_TERBUKA',
            skor,
            judul: 'PO Vendor Belum Diterima di Sistem',
            ringkas: `${poTerbuka.length} PO terbuka (${poTerbuka[0].nomor_po} — ${poTerbuka[0].supplier_nama}).`,
            detail:
              'Barang kiriman vendor kemungkinan sudah masuk fisik ke HQ tetapi belum diverifikasi Terima PO di sistem.',
            bukti: buktiPo,
          })
        }
      }

      const poTerimaCocok = poList.filter(
        (p) => p.qty_terima_kecil > 0 && dekatDengan(p.qty_terima_kecil, absSelisih, 0.1),
      )
      if (poTerimaCocok.length > 0) {
        const adaSetelah = poTerimaCocok.some((p) => p.terima_setelah_opname)
        const skor = adaSetelah && selisih > 0 ? 85 : 64
        const buktiTerima = poTerimaCocok
          .slice(0, 2)
          .map(
            (p) =>
              `${p.nomor_po} (${p.supplier_nama}, terima ${fmtQty(p.qty_terima_kecil, b)}, ${fmtTanggalSingkat(p.tanggal_po)})`,
          )
        tambah({
          kategori: 'PO_MASUK_COCOK',
          skor,
          judul: adaSetelah ? 'Barang Masuk Sebelum Terima PO' : 'Qty Selisih Cocok dengan Terima PO',
          ringkas: `Selisih cocok dengan penerimaan ${poTerimaCocok[0].nomor_po} (${fmtQty(poTerimaCocok[0].qty_terima_kecil, b)}).`,
          detail: adaSetelah
            ? 'Terima PO diproses sesudah opname dengan qty cocok — fisik kemungkinan sudah ikut terhitung lebih dulu.'
            : 'Qty selisih cocok dengan penerimaan PO — cek kemungkinan salah input satuan/qty terima PO atau catat ganda.',
          bukti: buktiTerima,
        })
      }
    }

    // ── 10. Retur Outlet Belum Diterima Kitchen HQ (khusus selisih +) ──
    if (selisih > 0) {
      const returList = (returByBahan.get(it.bahan_baku_id) ?? []).filter((r) =>
        RETUR_STATUS_BELUM_DITERIMA.has(r.status.toLowerCase()),
      )
      if (returList.length > 0) {
        const cocok = returList.some((r) => dekatDengan(r.qty_klaim_kecil, absSelisih, 0.2))
        const skor = cocok ? 85 : 58
        const buktiRetur = returList
          .slice(0, 2)
          .map((r) => `${r.nomor_retur} dari ${r.outlet_asal} (${r.status}, ${fmtQty(r.qty_klaim_kecil, b)})`)
        tambah({
          kategori: 'RETUR_PENDING',
          skor,
          judul: 'Retur Outlet Belum Diverifikasi',
          ringkas: `${returList.length} tiket retur (${returList[0].nomor_retur} dari ${returList[0].outlet_asal}) belum diterima sistem.`,
          detail:
            'Fisik retur dari outlet kemungkinan sudah tiba di HQ dan ikut terhitung sebelum diverifikasi di sistem.',
          bukti: buktiRetur,
        })
      }
    }

    // ── 11. Adjustment / Koreksi Manual di Ledger Periode Opname ──
    const adjList = adjByBahan.get(it.bahan_baku_id) ?? []
    if (adjList.length > 0) {
      const totalAdj = adjList.reduce((acc, a) => acc + a.qty_kecil, 0)
      const cocok =
        adjList.some((a) => dekatDengan(Math.abs(a.qty_kecil), absSelisih, 0.2)) ||
        dekatDengan(Math.abs(totalAdj), absSelisih, 0.2)
      const skor = cocok ? 80 : 54
      const buktiAdj = adjList.slice(0, 2).map((a) => {
        const note = a.catatan ? ` (${a.catatan.slice(0, 45)})` : ''
        return `${fmtTanggalSingkat(a.created_at)}: ${fmtSignedQty(a.qty_kecil, b)}${note}`
      })
      tambah({
        kategori: 'ADJUSTMENT_MANUAL',
        skor,
        judul: 'Adjustment / Koreksi Manual Periode Ini',
        ringkas: `Ada ${adjList.length} adjustment manual (total ${fmtSignedQty(totalAdj, b)}) sebelum opname.`,
        detail: `Tercatat ${adjList.length} penyesuaian manual di periode ini — cek kesesuaian qty/tanda terhadap fisik gudang.`,
        bukti: buktiAdj,
      })
    }

    // ── 12. Kelipatan Kemasan Utuh (Salah Hitung 1 Dus / Box / Tabung) ──
    if (isKelipatanKemasan(selisih, kemasanQty)) {
      const nKemasan = Math.round(absSelisih / kemasanQty)
      const satuanLabel = b?.satuan || 'kemasan'
      const sign = selisih > 0 ? '+' : '-'
      tambah({
        kategori: 'KELIPATAN_KEMASAN',
        skor: 70,
        judul: 'Salah Hitung Kemasan Utuh',
        ringkas: `Selisih pas ${sign}${nKemasan} ${satuanLabel}; cek kemasan utuh terlewat atau terhitung ganda.`,
        detail: `Selisih tepat ${sign}${nKemasan} ${satuanLabel} utuh — cek kemasan terlewat, terhitung ganda, atau kemasan kosong ikut terhitung.`,
        bukti: [],
      })
    }

    // ── 13. Fallback bila belum ada satu pun sinyal spesifik ──
    if (list.length === 0) {
      if (selisih < 0) {
        tambah({
          kategori: 'SUSUT_TIDAK_TERCATAT',
          skor: 30,
          judul: 'Susut / Keluar Belum Tercatat',
          ringkas: 'Belum ada dokumen gantung cocok — cek susut, produksi HQ, atau pengambilan tanpa SJ.',
          detail:
            'Tidak ditemukan dokumen gantung atau pola salah input. Cek kemungkinan susut penyimpanan, produksi HQ belum tercatat, atau pengambilan tanpa SJ.',
          bukti: [],
        })
      } else {
        tambah({
          kategori: 'SUSUT_TIDAK_TERCATAT',
          skor: 30,
          judul: 'Surplus Tanpa Dokumen Masuk',
          ringkas: 'Belum ada dokumen masuk gantung — cek barang masuk belum terinput atau kelebihan timbang.',
          detail:
            'Tidak ditemukan PO/retur gantung atau pola salah input. Cek kemungkinan barang masuk belum terinput atau kelebihan timbang.',
          bukti: [],
        })
      }
    }

    // Urutkan dari skor tertinggi ke terendah & buang sinyal [RENDAH] bila sudah ada TINGGI/SEDANG
    list.sort((a, bItem) => bItem.skor - a.skor)
    const adaKuat = list.some((k) => k.tingkat === 'tinggi' || k.tingkat === 'sedang')
    hasil[it.bahan_baku_id] = adaKuat ? list.filter((k) => k.tingkat !== 'rendah') : list
  }

  return hasil
}

import type { ExpenseRow } from '@/lib/laba-rugi/expenseRow'
import { isLemburExpense } from '@/lib/laba-rugi/expenseCategories'
import {
  BARIS_OPEX_OUTLET,
  BARIS_OPEX_PUSAT,
  CLOSING_OPEX_INTERNAL_SEPT_2026,
  type BarisOpexOutlet,
  type BarisOpexPusat,
  type ClosingOpexBulan,
} from './opexClosingInternalSeptember2026'
import { CLOSING_OPEX_INTERNAL_NOV_2026 } from './opexClosingInternalNovember2026'

/* ── Closing OPEX internal (September & November 2026) ──────────────────────
 *
 * Menyamakan tabel OPEX bulan closing dengan sheet laporan resmi.
 * Baris data asli TIDAK diubah; untuk tiap (outlet, baris OPEX) yang berbeda
 * dari target ditambahkan satu baris "Penyesuaian closing" = target − data.
 * Hanya berlaku untuk rentang tepat satu bulan closing. Spec September:
 * docs/superpowers/specs/2026-10-14-closing-opex-internal-september-design.md
 *
 * File ini identik dengan apps/finance/src/lib/closing/terapkanClosingOpex.ts.
 */

export const SS_ONLINE_ID = 'ss-online'
export const GUDANG_SS_ONLINE_ID = 'd23e11b3-23f1-4f9a-b428-cc73e1aa9b91'
/** Awalan id baris penyesuaian closing September 2026. */
export const AWALAN_ID_PENYESUAIAN = 'closing-sep26-'

const KANTOR_PUSAT_ID = 'ffffffff-ffff-ffff-ffff-ffffffffffff'

export interface BulanClosingOpex {
  /** Nama bulan, mis. 'September 2026'. */
  label: string
  /** Rentang hari untuk catatan, mis. '1–30 September'. */
  rentangTeks: string
  /** Nama sheet laporan. */
  sheet: string
  /** Awalan id baris penyesuaian. */
  awalan: string
  data: ClosingOpexBulan
}

export const BULAN_CLOSING_OPEX: BulanClosingOpex[] = [
  { label: 'September 2026', rentangTeks: '1–30 September', sheet: 'FIXED SEPTEMBER 2026', awalan: AWALAN_ID_PENYESUAIAN, data: CLOSING_OPEX_INTERNAL_SEPT_2026 },
  { label: 'November 2026', rentangTeks: '1–30 November', sheet: 'NOVEMBER 2026', awalan: 'closing-nov26-', data: CLOSING_OPEX_INTERNAL_NOV_2026 },
]

export function catatanTerapkan(b: BulanClosingOpex): string {
  return `OPEX ${b.label} disesuaikan dengan laporan closing (sheet ${b.sheet}).`
}
export function catatanSebagian(b: BulanClosingOpex): string {
  return `Closing OPEX ${b.label} hanya berlaku untuk rentang ${b.rentangTeks}; rentang ini memakai data apa adanya.`
}
function alasanDefault(b: BulanClosingOpex): string {
  return `Menyamakan dengan laporan closing ${b.label}`
}

export interface FilterClosing { from: string; to: string; outletId: string }
export interface HasilClosing { rows: ExpenseRow[]; diterapkan: boolean; catatan: string | null }

/** Bulan closing OPEX yang rentangnya tepat sama dengan from–to. */
export function bulanClosingOpexTepat(from: string, to: string): BulanClosingOpex | undefined {
  return BULAN_CLOSING_OPEX.find(b => b.data.from === from && b.data.to === to)
}

/** Bulan closing OPEX pertama yang beririsan dengan from–to. */
export function bulanClosingOpexMemotong(from: string, to: string): BulanClosingOpex | undefined {
  return BULAN_CLOSING_OPEX.find(b => from <= b.data.to && to >= b.data.from)
}

/** Rentang tepat 1–30 September 2026. Khusus September: closing September juga
 *  mengabaikan tanggal mulai investasi mitra (abaikanTanggalMulai). */
export function rentangClosingTepat(from: string, to: string): boolean {
  return from === CLOSING_OPEX_INTERNAL_SEPT_2026.from && to === CLOSING_OPEX_INTERNAL_SEPT_2026.to
}

/** Pemetaan sama dengan ekspor Laba Rugi (profitExportService). */
export function barisOutletDari(r: Pick<ExpenseRow, 'category' | 'description'>): BarisOpexOutlet {
  const c = String(r.category ?? '').toLowerCase()
  if (isLemburExpense(c, r.description)) return 'lembur'
  if (c === 'gaji_crew_outlet' || c === 'salary' || c === 'gaji') return 'gaji_crew_outlet'
  if (c === 'bonus_crew' || c === 'bonus_leader') return 'bonus_crew'
  if (c === 'bonus_area_manager' || c === 'bonus_korlap') return 'bonus_area_manager'
  if (c === 'bonus_regional_manager') return 'bonus_regional_manager'
  if (c === 'ads' || c === 'iklan' || c === 'marketing_ads') return 'ads'
  if (c === 'endorsement' || c === 'marcom') return 'endorsement'
  if (c === 'promo' || c === 'diskon') return 'promo'
  if (c === 'pdam' || c === 'air') return 'pdam'
  if (c === 'pln' || c === 'listrik') return 'pln'
  if (c === 'internet' || c === 'wifi') return 'internet'
  if (c === 'sewa_outlet' || c === 'sewa') return 'sewa_outlet'
  return 'pengeluaran_outlet'
}

/** Baris pusat dipetakan menurut kategori saja (lembur pusat masuk Pengeluaran Global). */
export function barisPusatDari(r: Pick<ExpenseRow, 'category'>): BarisOpexPusat {
  const c = String(r.category ?? '').toLowerCase()
  if (c === 'pdam' || c === 'air') return 'pdam'
  if (c === 'pln' || c === 'listrik') return 'pln'
  if (c === 'internet' || c === 'wifi') return 'internet'
  if (c === 'gaji_staff_kantor') return 'gaji_staff_kantor'
  if (c === 'salary') return 'crew_backup'
  if (c === 'transport') return 'transport'
  if (c === 'bahan_baku') return 'bahan_baku'
  if (c === 'ads' || c === 'iklan' || c === 'marketing_ads') return 'ads'
  return 'pengeluaran_global'
}

const KATEGORI_PUSAT: Record<BarisOpexPusat, ExpenseRow['category']> = {
  pdam: 'pdam',
  pln: 'pln',
  internet: 'internet',
  pengeluaran_global: 'pengeluaran_global',
  gaji_staff_kantor: 'gaji_staff_kantor',
  crew_backup: 'salary',
  transport: 'transport',
  bahan_baku: 'bahan_baku',
  ads: 'ads',
}

function cakupan(C: ClosingOpexBulan, outletId: string): { outlets: string[]; pusat: boolean } {
  if (outletId === 'all') return { outlets: Object.keys(C.outlets), pusat: true }
  if (outletId === 'PUSAT' || outletId === KANTOR_PUSAT_ID) return { outlets: [], pusat: true }
  const id = outletId === GUDANG_SS_ONLINE_ID ? SS_ONLINE_ID : outletId
  return { outlets: C.outlets[id] ? [id] : [], pusat: false }
}

function barisPenyesuaian(b: BulanClosingOpex, p: {
  kunci: string
  outletId: string | null
  outletName: string
  scope: 'outlet' | 'pusat'
  category: ExpenseRow['category']
  amount: number
  alasan: string
}): ExpenseRow {
  const description = `Penyesuaian closing ${b.label} — ${p.alasan}`
  return {
    id: `${b.awalan}${p.kunci}`,
    outlet_id: p.outletId,
    outlet_name: p.outletName,
    category: p.category,
    scope: p.scope,
    amount: p.amount,
    description,
    expense_date: b.data.to,
    period_month: b.data.from,
    source: 'monthly',
    type: 'expense',
    raw_category: p.category,
    raw_description: description,
  }
}

export function terapkanClosingOpex(rows: ExpenseRow[], filter: FilterClosing): HasilClosing {
  const bulan = bulanClosingOpexTepat(filter.from, filter.to)
  if (!bulan) {
    const memotong = bulanClosingOpexMemotong(filter.from, filter.to)
    return { rows, diterapkan: false, catatan: memotong ? catatanSebagian(memotong) : null }
  }
  const C = bulan.data
  const lingkup = cakupan(C, filter.outletId)
  if (lingkup.outlets.length === 0 && !lingkup.pusat) return { rows, diterapkan: false, catatan: null }

  const dipetakan = rows.map(r =>
    r.scope === 'outlet' && r.outlet_id === GUDANG_SS_ONLINE_ID
      ? { ...r, outlet_id: SS_ONLINE_ID, outlet_name: C.outlets[SS_ONLINE_ID].nama }
      : r,
  )

  const dataOutlet = new Map<string, Record<string, number>>()
  const dataPusat: Record<string, number> = {}
  for (const r of dipetakan) {
    if (r.scope === 'outlet' && r.outlet_id && lingkup.outlets.includes(r.outlet_id)) {
      const m = dataOutlet.get(r.outlet_id) ?? {}
      const k = barisOutletDari(r)
      m[k] = (m[k] ?? 0) + (Number(r.amount) || 0)
      dataOutlet.set(r.outlet_id, m)
    } else if (r.scope === 'pusat' && lingkup.pusat) {
      const k = barisPusatDari(r)
      dataPusat[k] = (dataPusat[k] ?? 0) + (Number(r.amount) || 0)
    }
  }

  const tambahan: ExpenseRow[] = []
  for (const id of lingkup.outlets) {
    const o = C.outlets[id]
    const data = dataOutlet.get(id) ?? {}
    for (const b of BARIS_OPEX_OUTLET) {
      const selisih = o.target[b] - (data[b] ?? 0)
      if (Math.abs(selisih) < 0.005) continue
      tambahan.push(barisPenyesuaian(bulan, {
        kunci: `${id}-${b}`,
        outletId: id,
        outletName: o.nama,
        scope: 'outlet',
        category: b,
        amount: selisih,
        alasan: o.alasan[b] ?? alasanDefault(bulan),
      }))
    }
  }
  if (lingkup.pusat) {
    for (const b of BARIS_OPEX_PUSAT) {
      const selisih = C.pusat.target[b] - (dataPusat[b] ?? 0)
      if (Math.abs(selisih) < 0.005) continue
      tambahan.push(barisPenyesuaian(bulan, {
        kunci: `pusat-${b}`,
        outletId: null,
        outletName: 'Kantor Pusat',
        scope: 'pusat',
        category: KATEGORI_PUSAT[b],
        amount: selisih,
        alasan: C.pusat.alasan[b] ?? alasanDefault(bulan),
      }))
    }
  }

  return { rows: [...dipetakan, ...tambahan], diterapkan: true, catatan: catatanTerapkan(bulan) }
}

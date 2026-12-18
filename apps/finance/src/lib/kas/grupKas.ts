import type { CashKind, LocationWithBalance } from '../types'

/**
 * Tiga rekening kas pusat (masing-masing sisi Bank & Cash). Sumber kebenaran: `cash_location.grup`.
 *   utama       — omzet transfer outlet; bayar payroll (sejak 17 Des 2026); ditransfer ke Bahan Baku Bank
 *   bahan_baku  — omzet tunai; bayar bahan baku
 *   petty_cash  — receh setoran & income lainnya; pencairan petty cash outlet
 */
export type GrupKas = 'utama' | 'bahan_baku' | 'petty_cash'

export const URUTAN_GRUP: GrupKas[] = ['utama', 'bahan_baku', 'petty_cash']

export const GRUP_LABEL: Record<GrupKas, string> = {
  utama: 'Rekening Utama',
  bahan_baku: 'Rekening Bahan Baku',
  petty_cash: 'Rekening Petty Cash',
}

export interface RingkasanGrup {
  bank: number
  tunai: number
  total: number
}

type LokasiMin = Pick<LocationWithBalance, 'grup' | 'kind' | 'is_active'>

/** Lokasi aktif dalam satu grup, opsional disaring per jenis (bank/cash). */
export function lokasiGrup<T extends LokasiMin>(locs: T[], grup: GrupKas, kind?: CashKind): T[] {
  return locs.filter((l) => l.is_active !== false && l.grup === grup && (!kind || l.kind === kind))
}

/**
 * Tujuan setoran outlet: transfer → Rekening Utama (bank); tunai (Setor Langsung) → rekening pusat aktif
 * MANA PUN, sisi tunai lebih dulu (18 Des 2026 — Rekening Bahan Baku Tunai dinonaktifkan 17 Des).
 * DB: `kas_tujuan_setoran_ok` menerima semua rekening pusat aktif.
 */
export function lokasiTujuanSetoran<T extends LokasiMin>(locs: T[], kind: CashKind): T[] {
  if (kind === 'bank') return lokasiGrup(locs, 'utama', 'bank')
  const urut = (l: T) => (l.kind === 'cash' ? 0 : 10) + URUTAN_GRUP.indexOf(l.grup as GrupKas)
  return locs
    .filter((l) => l.is_active !== false && !!l.grup && URUTAN_GRUP.includes(l.grup as GrupKas))
    .sort((a, b) => urut(a) - urut(b))
}

export function ringkasGrup(locs: LocationWithBalance[]): Record<GrupKas, RingkasanGrup> {
  const hasil = Object.fromEntries(
    URUTAN_GRUP.map((g) => [g, { bank: 0, tunai: 0, total: 0 }]),
  ) as Record<GrupKas, RingkasanGrup>
  for (const l of locs) {
    if (l.is_active === false || !l.grup || !(l.grup in hasil)) continue
    const r = hasil[l.grup]
    const saldo = Number(l.saldo) || 0
    if (l.kind === 'bank') r.bank += saldo
    else r.tunai += saldo
    r.total += saldo
  }
  return hasil
}

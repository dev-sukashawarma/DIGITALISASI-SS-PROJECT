// Saldo kas pusat — port minimal dari app finance (layar Rekening & Mutasi):
//   apps/finance/src/hooks/useCashData.ts  useCashOverview (gabung cash_location + cash_balance)
//   apps/finance/src/app/mutasi/components/MutasiView.tsx  (kartu: grup terisi & aktif, urut grup, bank dulu)
//   apps/finance/src/lib/kas/grupKas.ts  URUTAN_GRUP & ringkasGrup
// Logika dan urutan dibuat identik; ubah bersamaan bila app finance berubah.

export type GrupKas = 'utama' | 'bahan_baku' | 'petty_cash'
export const URUTAN_GRUP: GrupKas[] = ['utama', 'bahan_baku', 'petty_cash']

export interface BarisLokasiKas {
  id: string
  kind: 'bank' | 'cash' | string
  grup: string | null
  is_active: boolean | null
  opening_balance: number | null
}
export interface BarisSaldoKas { cash_location_id: string; saldo: number | null }

export interface LokasiKasPusat {
  id: string
  grup: GrupKas
  jenis: 'bank' | 'tunai'
  saldo: number
}

/** = useCashOverview: saldo dari cash_balance, kalau tak ada pakai opening_balance (>0) atau 0. */
export function gabungSaldoLokasi(lokasi: BarisLokasiKas[], saldo: BarisSaldoKas[]) {
  const balMap = new Map(saldo.map((b) => [b.cash_location_id, b.saldo]))
  return lokasi.map((loc) => ({
    ...loc,
    saldo: balMap.get(loc.id) ?? (loc.opening_balance && loc.opening_balance > 0 ? loc.opening_balance : 0),
  }))
}

/** = kartu MutasiView: hanya rekening pusat aktif ber-grup, urut Utama -> Bahan Baku -> Petty Cash, bank dulu. */
export function lokasiKasPusat(lokasi: BarisLokasiKas[], saldo: BarisSaldoKas[]): LokasiKasPusat[] {
  return gabungSaldoLokasi(lokasi, saldo)
    .filter((l) => l.grup && l.is_active)
    .sort(
      (a, b) =>
        URUTAN_GRUP.indexOf(a.grup as GrupKas) - URUTAN_GRUP.indexOf(b.grup as GrupKas) ||
        (a.kind === 'bank' ? -1 : 1) - (b.kind === 'bank' ? -1 : 1),
    )
    .map((l) => ({
      id: l.id,
      grup: l.grup as GrupKas,
      jenis: l.kind === 'bank' ? ('bank' as const) : ('tunai' as const),
      saldo: Number(l.saldo) || 0,
    }))
}

/** = ringkasGrup (grupKas.ts): jumlah bank/tunai/total per grup. */
export function ringkasGrupKas(lokasi: LokasiKasPusat[]): Record<GrupKas, { bank: number; tunai: number; total: number }> {
  const hasil = Object.fromEntries(URUTAN_GRUP.map((g) => [g, { bank: 0, tunai: 0, total: 0 }])) as Record<
    GrupKas,
    { bank: number; tunai: number; total: number }
  >
  for (const l of lokasi) {
    if (!(l.grup in hasil)) continue
    const r = hasil[l.grup]
    if (l.jenis === 'bank') r.bank += l.saldo
    else r.tunai += l.saldo
    r.total += l.saldo
  }
  return hasil
}

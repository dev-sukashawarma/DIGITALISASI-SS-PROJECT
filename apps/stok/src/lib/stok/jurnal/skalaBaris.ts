// Skala satuan per BARIS ledger_stok (lihat migration 20261207100000_transisi_skala_ledger).
//
// Aturan saldo_is_gram(): baris sebelum opname_selisih PERTAMA sejak 2026-08-01 20:32 WIB
// berskala satuan besar; baris transisi itu dan sesudahnya satuan kecil. Jangan memakai
// saldo_is_gram() hari ini untuk baris lama: kiriman stok awal outlet baru tercatat satuan
// besar sebelum opname pertama, dan akan terbaca sebagai satuan kecil.

export interface TransisiSkala {
  outlet_id: string
  bahan_baku_id: string
  /** Waktu opname_selisih pertama sejak batas; null = belum pernah (semua baris satuan besar). */
  transisi_at: string | null
}

export interface PenentuSkala {
  /** true = qty/saldo baris ini berskala satuan besar dan perlu dikali faktor. */
  barisSkalaBesar(outletId: string, bahanBakuId: string, createdAt: string | null | undefined): boolean
  /**
   * true = saldo_sebelum baris ini berskala satuan besar. Sama dengan barisSkalaBesar,
   * kecuali baris transisi (opname_selisih pertama): saldo_sebelum-nya masih satuan besar
   * walau qty & saldo_sesudah-nya sudah satuan kecil.
   */
  saldoSebelumSkalaBesar(outletId: string, bahanBakuId: string, createdAt: string | null | undefined): boolean
}

const kunci = (o: string, b: string) => `${o}|${b}`

export function buatPenentuSkala(rows: TransisiSkala[]): PenentuSkala {
  // undefined di peta = pasangan tanpa stok_balance (tidak dikonversi, perilaku lama);
  // Infinity = belum pernah transisi.
  const peta = new Map<string, number>()
  for (const r of rows) {
    const t = r.transisi_at ? Date.parse(normalisasiIso(r.transisi_at)) : Number.POSITIVE_INFINITY
    peta.set(kunci(r.outlet_id, r.bahan_baku_id), Number.isNaN(t) ? Number.POSITIVE_INFINITY : t)
  }
  const banding = (outletId: string, bahanBakuId: string, createdAt: string | null | undefined, termasukTransisi: boolean) => {
    const t = peta.get(kunci(outletId, bahanBakuId))
    if (t === undefined) return false
    if (t === Number.POSITIVE_INFINITY) return true
    if (!createdAt) return false
    const c = Date.parse(normalisasiIso(createdAt))
    if (Number.isNaN(c)) return false
    return termasukTransisi ? c <= t : c < t
  }
  return {
    barisSkalaBesar: (o, b, c) => banding(o, b, c, false),
    saldoSebelumSkalaBesar: (o, b, c) => banding(o, b, c, true),
  }
}

// Postgres mengirim "2026-12-05 22:09:42.813852+07": spasi & offset jam saja tak selalu
// dibaca Date.parse. Ubah ke ISO dan potong mikrodetik ke milidetik.
function normalisasiIso(s: string): string {
  let v = s.trim().replace(' ', 'T')
  v = v.replace(/(\.\d{3})\d+/, '$1')
  v = v.replace(/([+-]\d{2})$/, '$1:00')
  return v
}

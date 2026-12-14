/* Rincian "Admin Fee & Potongan" di laba rugi mitra.
 *
 * Potongan (`summary.totalDeductions`) dulu hanya tampil sebagai satu angka.
 * Akumulator ini menampung asalnya — komisi aplikasi (admin fee) dan promo
 * ditanggung outlet per Food App, diskon kasir, serta potongan yang datanya
 * tidak terinci (bulan closing / jalur cadangan). Totalnya tidak pernah
 * dihitung ulang: `selisih` menutup sisa supaya
 *   Σ platforms.total + foodAppsTanpaPlatform + kasir + selisih = totalDeductions
 */

export type PlatformPotongan = 'gofood' | 'grabfood' | 'shopeefood' | 'tiktokgo'

export const URUTAN_PLATFORM: PlatformPotongan[] = ['gofood', 'grabfood', 'shopeefood', 'tiktokgo']

/** Satu hari settlement satu aplikasi (outlet terpilih digabung). */
export interface RincianPotonganHarian {
  /** YYYY-MM-DD */
  tanggal: string
  omzet: number
  orderCount: number
  komisi: number
  promoMerchant: number
  tanpaRincian: number
  total: number
}

export interface RincianPotonganPlatform {
  platform: PlatformPotongan
  omzet: number
  orderCount: number
  /** Admin fee aplikasi (platform_settlements.commission). */
  komisi: number
  /** Promo ditanggung outlet. */
  promoMerchant: number
  /** Potongan platform ini yang tidak bisa dipecah komisi/promo. */
  tanpaRincian: number
  total: number
  /** Rincian per tanggal, terurut naik. Potongan bulan tutup buku tidak punya
   *  tanggal sehingga Σ harian bisa lebih kecil dari `total`. */
  harian: RincianPotonganHarian[]
}

export interface RincianPotongan {
  platforms: RincianPotonganPlatform[]
  /** Potongan Food Apps tanpa info aplikasi (bulan closing / cadangan RPC). */
  foodAppsTanpaPlatform: number
  /** Diskon/promo kasir & sumber non-aplikasi. */
  kasir: number
  /** totalDeductions − semua di atas; normalnya 0. */
  selisih: number
  total: number
}

export interface AkumulatorPotongan {
  platforms: Map<PlatformPotongan, Omit<RincianPotonganPlatform, 'harian'>>
  harian: Map<PlatformPotongan, Map<string, RincianPotonganHarian>>
  foodAppsTanpaPlatform: number
  kasir: number
}

const n = (x: unknown) => Number(x) || 0

export function buatAkumulatorPotongan(): AkumulatorPotongan {
  return { platforms: new Map(), harian: new Map(), foodAppsTanpaPlatform: 0, kasir: 0 }
}

export function catatPotonganPlatform(
  acc: AkumulatorPotongan,
  platform: PlatformPotongan,
  v: NilaiPotongan & { tanggal?: string | null },
): void {
  const cur = acc.platforms.get(platform) ?? {
    platform, omzet: 0, orderCount: 0, komisi: 0, promoMerchant: 0, tanpaRincian: 0, total: 0,
  }
  tambahkan(cur, v)
  acc.platforms.set(platform, cur)
  if (v.tanggal) {
    const tanggal = String(v.tanggal).slice(0, 10)
    const perTanggal = acc.harian.get(platform) ?? new Map<string, RincianPotonganHarian>()
    const hari = perTanggal.get(tanggal) ?? {
      tanggal, omzet: 0, orderCount: 0, komisi: 0, promoMerchant: 0, tanpaRincian: 0, total: 0,
    }
    tambahkan(hari, v)
    perTanggal.set(tanggal, hari)
    acc.harian.set(platform, perTanggal)
  }
}

type NilaiPotongan = { omzet?: number; orderCount?: number; komisi?: number; promoMerchant?: number; tanpaRincian?: number }

function tambahkan(cur: Required<NilaiPotongan> & { total: number }, v: NilaiPotongan) {
  cur.omzet += n(v.omzet)
  cur.orderCount += n(v.orderCount)
  cur.komisi += n(v.komisi)
  cur.promoMerchant += n(v.promoMerchant)
  cur.tanpaRincian += n(v.tanpaRincian)
  cur.total = cur.komisi + cur.promoMerchant + cur.tanpaRincian
}

export function catatPotonganKasir(acc: AkumulatorPotongan, jumlah: number): void {
  acc.kasir += n(jumlah)
}

export function catatFoodAppsTanpaPlatform(acc: AkumulatorPotongan, jumlah: number): void {
  acc.foodAppsTanpaPlatform += n(jumlah)
}

export function selesaikanRincianPotongan(acc: AkumulatorPotongan, totalDeductions: number): RincianPotongan {
  const platforms = URUTAN_PLATFORM
    .map(p => acc.platforms.get(p))
    .filter((p): p is Omit<RincianPotonganPlatform, 'harian'> => !!p && (p.omzet > 0 || p.total !== 0))
    .map(p => ({
      ...p,
      harian: [...(acc.harian.get(p.platform)?.values() ?? [])]
        .map(h => ({ ...h }))
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal)),
    }))
  const total = n(totalDeductions)
  const terinci = platforms.reduce((s, p) => s + p.total, 0) + acc.foodAppsTanpaPlatform + acc.kasir
  return {
    platforms,
    foodAppsTanpaPlatform: acc.foodAppsTanpaPlatform,
    kasir: acc.kasir,
    selisih: total - terinci,
    total,
  }
}

export function gabungRincianPotongan(xs: (RincianPotongan | undefined)[], totalDeductions: number): RincianPotongan {
  const acc = buatAkumulatorPotongan()
  for (const r of xs) {
    if (!r) continue
    for (const p of r.platforms) {
      const harian = p.harian ?? []
      // Bagian bertanggal dicatat per hari, sisanya (tutup buku) tanpa tanggal.
      for (const h of harian) catatPotonganPlatform(acc, p.platform, h)
      const sisa = (k: keyof NilaiPotongan) => n(p[k]) - harian.reduce((s, h) => s + n(h[k]), 0)
      catatPotonganPlatform(acc, p.platform, {
        omzet: sisa('omzet'), orderCount: sisa('orderCount'), komisi: sisa('komisi'),
        promoMerchant: sisa('promoMerchant'), tanpaRincian: sisa('tanpaRincian'),
      })
    }
    acc.foodAppsTanpaPlatform += n(r.foodAppsTanpaPlatform)
    acc.kasir += n(r.kasir)
  }
  return selesaikanRincianPotongan(acc, totalDeductions)
}

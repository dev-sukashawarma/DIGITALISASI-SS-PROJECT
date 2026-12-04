import { addDaysStr } from '@/lib/ownerDashboardCache'
import type { HasilWasteHermes } from './tipe'

// Aturan angka waste = halaman Waste & Laba Rugi dashboard (RPC get_waste_periode):
//  - hanya laporan APPROVED yang dihitung sebagai kerugian
//  - tanggal = tanggal WIB laporan dibuat (bukan N×24 jam ke belakang)
//  - outlet = semua kecuali type 'test' dan status 'pending' (Persiapan) — Gudang Pusat IKUT
//  - nilai = qty (satuan besar) × bahan_baku_harga.harga_beli (per satuan besar)
// get_waste_periode hanya memberi total per outlet (tanpa rincian bahan), dan rinciannya
// (get_waste_summary_v2) mewajibkan login owner/admin — jadi rincian dihitung di sini dengan
// aturan yang disalin apa adanya. Totalnya dicek sama dengan get_waste_periode
// (__paritas__/waste.paritas.test.ts). Laporan yang belum diputuskan dilaporkan terpisah.

export interface OutletWaste {
  id: string
  name: string
  type?: string | null
  status?: string | null
}

/** Outlet yang ikut dihitung = outlet_ids_terhitung() untuk owner/admin. */
export function outletWasteTerhitung<T extends OutletWaste>(outlets: T[]): T[] {
  return outlets.filter((o) => (o.type ?? '') !== 'test' && (o.status ?? 'active') !== 'pending')
}

export type RentangWaste = { ok: true; dari: string; sampai: string } | { ok: false; pesan: string }

export function rentangWaste(hariIni: string, a: { hari?: number; dari?: string; sampai?: string }): RentangWaste {
  if (a.dari || a.sampai) {
    if (!a.dari || !a.sampai) return { ok: false, pesan: 'Isi "dari" dan "sampai" sekaligus, atau pakai "hari".' }
    if (a.dari > a.sampai) return { ok: false, pesan: '"dari" tidak boleh sesudah "sampai".' }
    if (a.sampai > addDaysStr(a.dari, 92)) return { ok: false, pesan: 'Rentang maksimal 93 hari.' }
    return { ok: true, dari: a.dari, sampai: a.sampai }
  }
  const hari = Math.max(1, Math.min(90, a.hari ?? 30))
  return { ok: true, dari: addDaysStr(hariIni, -(hari - 1)), sampai: hariIni }
}

export interface BarisWaste {
  status: string
  outlet: string
  bahan: string
  satuan: string
  qty: number
  hargaBeli: number
  alasan: string | null
}

type Akum = { nama: string; satuan: string; totalQty: number; frekuensi: number; alasan: Record<string, number>; nilai: number }
type AkumOutlet = { nama: string; frekuensi: number; totalQty: number; nilai: number }

export function ringkasWaste(
  rows: BarisWaste[],
  opts: { limit: number; bahan?: string; dari: string; sampai: string },
): Omit<HasilWasteHermes, 'rentang_hari'> {
  const filterBahan = opts.bahan ? opts.bahan.trim().toLowerCase() : null
  const perBahan = new Map<string, Akum>()
  const perOutlet = new Map<string, AkumOutlet>()
  let total = 0
  let laporan = 0
  let menungguLaporan = 0
  let menungguNilai = 0

  for (const r of rows) {
    const status = String(r.status || '').toUpperCase()
    if (status === 'REJECTED') continue
    if (filterBahan && !r.bahan.toLowerCase().includes(filterBahan)) continue
    const qty = Number(r.qty) || 0
    const nilai = qty * (Number(r.hargaBeli) || 0)
    if (status !== 'APPROVED') {
      menungguLaporan++
      menungguNilai += nilai
      continue
    }
    laporan++
    total += nilai

    const b = perBahan.get(r.bahan) ?? { nama: r.bahan, satuan: r.satuan, totalQty: 0, frekuensi: 0, alasan: {}, nilai: 0 }
    b.totalQty += qty
    b.frekuensi += 1
    b.nilai += nilai
    const alasan = (r.alasan || 'Lainnya').replace(/alasan/gi, 'ket').trim() || 'Lainnya'
    b.alasan[alasan] = (b.alasan[alasan] || 0) + 1
    perBahan.set(r.bahan, b)

    const o = perOutlet.get(r.outlet) ?? { nama: r.outlet, frekuensi: 0, totalQty: 0, nilai: 0 }
    o.frekuensi += 1
    o.totalQty += qty
    o.nilai += nilai
    perOutlet.set(r.outlet, o)
  }

  const top_bahan = [...perBahan.values()]
    .sort((a, b) => b.nilai - a.nilai || b.totalQty - a.totalQty || a.nama.localeCompare(b.nama))
    .slice(0, opts.limit)
    .map((b) => {
      const urut = Object.entries(b.alasan).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
      const spesifik = urut.filter(([k]) => !/^(lainnya|-)$/i.test(k.trim()))
      return {
        bahan: b.nama,
        satuan: b.satuan,
        total_qty: Math.round(b.totalQty * 100) / 100,
        frekuensi: b.frekuensi,
        estimasi_kerugian: Math.round(b.nilai),
        faktor_dominan: (spesifik[0] ?? urut[0])?.[0] ?? '-',
      }
    })

  const top_outlet = [...perOutlet.values()]
    .sort((a, b) => b.nilai - a.nilai || b.frekuensi - a.frekuensi || a.nama.localeCompare(b.nama))
    .slice(0, opts.limit)
    .map((o) => ({
      outlet: o.nama,
      frekuensi: o.frekuensi,
      total_qty: Math.round(o.totalQty * 10) / 10,
      estimasi_kerugian: Math.round(o.nilai),
    }))

  return {
    periode: { dari: opts.dari, sampai: opts.sampai },
    total_laporan: laporan,
    total_estimasi_kerugian: Math.round(total),
    menunggu_persetujuan: { laporan: menungguLaporan, estimasi_kerugian: Math.round(menungguNilai) },
    top_bahan,
    top_outlet,
  }
}

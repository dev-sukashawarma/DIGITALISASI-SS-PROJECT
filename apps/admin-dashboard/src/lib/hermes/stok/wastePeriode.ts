import type { HasilWastePeriode } from './tipe'

// Fungsi murni: agregasi waste per outlet. Rumus identik RPC get_waste_periode
// (dipakai Laba Rugi / Profit): nilai = qty x harga_beli; bahan tanpa harga = 0.
export function hitungWastePeriode(input: {
  dari: string
  sampai: string
  lokasi: { id: string; nama: string; tipe: string }[]
  harga: { bahanId: string; harga: number }[]
  laporan: { outletId: string; bahanId: string; qty: number }[]
}): HasilWastePeriode {
  const harga = new Map(input.harga.map((h) => [h.bahanId, h.harga]))
  const lokasi = new Map(input.lokasi.map((l) => [l.id, l]))
  const per = new Map<string, { laporan: number; nilai: number }>()
  for (const r of input.laporan) {
    if (!lokasi.has(r.outletId)) continue
    const cur = per.get(r.outletId) ?? { laporan: 0, nilai: 0 }
    cur.laporan += 1
    cur.nilai += r.qty * (harga.get(r.bahanId) ?? 0)
    per.set(r.outletId, cur)
  }
  const perOutlet = [...per.entries()]
    .map(([id, v]) => ({
      outlet: lokasi.get(id)!.nama,
      tipe: lokasi.get(id)!.tipe,
      laporan: v.laporan,
      nilai_waste: Math.round(v.nilai),
    }))
    .sort((a, b) => b.nilai_waste - a.nilai_waste || a.outlet.localeCompare(b.outlet))
  return {
    dari: input.dari,
    sampai: input.sampai,
    total_laporan: perOutlet.reduce((s, o) => s + o.laporan, 0),
    // Total dari nilai mentah agar tak menumpuk pembulatan per outlet.
    total_nilai_waste: Math.round([...per.values()].reduce((s, v) => s + v.nilai, 0)),
    per_outlet: perOutlet,
  }
}

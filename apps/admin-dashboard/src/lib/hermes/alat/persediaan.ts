import { z } from 'zod'
import { addDaysStr } from '@/lib/ownerDashboardCache'
import { resolvePeriode, type KodePeriode } from '@/lib/sukaBot/periode'
import {
  kelompokLokasiPersediaan,
  ringkasNilaiPersediaan,
  totalNilaiPersediaan,
  type NilaiPersediaanOutlet,
  type NilaiPersediaanRow,
} from '@/lib/persediaan/nilaiPersediaan'
import type { DefinisiAlat, KonteksHermes } from '../registry'
import { pilihOutlet } from '../absensi/outlet'
import type { KonteksPersediaan } from '../persediaan/tipe'

// Domain stok — angka dari fungsi yang sama dengan layarnya (tanpa rumus baru):
//   nilai_persediaan     = layar Nilai Persediaan app Stok (view nilai_persediaan_spv +
//                          ringkas/total/kelompok, disalin ke lib/persediaan/nilaiPersediaan.ts)
//   stok_opname_selisih  = aturan "Selisih Rp" Jurnal Rekonsiliasi "Pantau Semua Cabang" app Stok,
//                          diterapkan ke setiap opname finalized di rentang (lib/persediaan/selisihOpname.ts)

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
const galat = (pesan: string) => ({ status: 'galat', pesan })
const rp = (n: number) => Math.round(Number(n) || 0)
const persediaanDari = (ctx: KonteksHermes) => (ctx as unknown as { persediaan: KonteksPersediaan }).persediaan

const LABEL_STATUS: Record<NilaiPersediaanRow['status'], string> = {
  pasti: 'pasti',
  skala_belum_pasti: 'satuan belum pasti',
  data_belum_lengkap: 'belum bisa dinilai (harga/isi kemasan belum diisi)',
}

function barisBahan(it: NilaiPersediaanRow) {
  const pasti = it.status === 'pasti'
  return {
    bahan: it.bahan,
    jumlah: pasti ? Math.round(Number(it.jumlah_satuan_besar) * 10) / 10 : null,
    satuan: pasti ? it.satuan : null,
    nilai: rp(it.nilai),
    status_nilai: LABEL_STATUS[it.status],
    ...(it.status === 'skala_belum_pasti' ? { nilai_antara: [rp(it.nilai_min), rp(it.nilai_max)] } : {}),
  }
}

function ringkasLokasi(o: NilaiPersediaanOutlet) {
  return {
    lokasi: o.outlet,
    kelompok: kelompokLokasiPersediaan(o),
    jumlah_bahan: o.jml_bahan,
    nilai: rp(o.nilai_pasti + o.nilai_belum_pasti),
    nilai_pasti: rp(o.nilai_pasti),
    nilai_belum_pasti: rp(o.nilai_belum_pasti),
    baris_belum_pasti: o.jml_belum_pasti,
    baris_tanpa_harga: o.jml_data_kurang,
  }
}

export const ALAT_PERSEDIAAN: DefinisiAlat[] = [
  {
    nama: 'nilai_persediaan',
    domain: 'stok',
    deskripsi:
      'Nilai persediaan bahan baku (uang yang sedang berbentuk barang) di gudang dan outlet saat ini — angka SAMA dengan layar Nilai Persediaan di App Stok: nilai pasti, nilai belum pasti (satuan belum dipastikan opname, dengan rentang batas bawah–atas), baris yang belum bisa dinilai, pembagian Gudang/Outlet/lainnya, nilai per lokasi, dan bahan bernilai terbesar.',
    sumber: 'App Stok (Nilai Persediaan)',
    catatanMeta:
      'Nilai pasti dan belum pasti sengaja dipisah seperti layarnya: nilai belum pasti hanya tafsir terbaik, nilai sebenarnya di antara batas_bawah dan batas_atas. Baris tanpa harga tercatat 0, bukan berarti stoknya tak bernilai.',
    skema: z
      .object({
        outlet: z.string().min(1).max(60).optional().describe('Nama lokasi/outlet (sebagian nama boleh). Kosongkan untuk semua lokasi.'),
        jumlah_bahan: z.number().int().min(1).max(50).optional().describe('Jumlah bahan bernilai terbesar yang ditampilkan (default 10).'),
      })
      .strict(),
    contoh: {},
    jalankan: async (ctx: KonteksHermes, a: { outlet?: string; jumlah_bahan?: number }) => {
      const k = persediaanDari(ctx)
      const semua = ringkasNilaiPersediaan(await k.nilai())
      const n = a.jumlah_bahan ?? 10
      let lokasi = semua
      if (a.outlet) {
        const pilih = pilihOutlet(
          semua.map((o) => ({ id: o.outlet_id, name: o.outlet, type: o.outlet_type ?? '' })),
          a.outlet,
        )
        if (!pilih.ok) return galat(pilih.pesan)
        const ids = new Set(pilih.outlets.map((o) => o.id))
        lokasi = semua.filter((o) => ids.has(o.outlet_id))
      }
      const t = totalNilaiPersediaan(lokasi)
      const kel = { gudang: [] as NilaiPersediaanOutlet[], outlet: [] as NilaiPersediaanOutlet[], lainnya: [] as NilaiPersediaanOutlet[] }
      for (const o of lokasi) kel[kelompokLokasiPersediaan(o)].push(o)
      const jumlah = (l: NilaiPersediaanOutlet[]) => rp(l.reduce((s, o) => s + o.nilai_pasti + o.nilai_belum_pasti, 0))

      // Bahan terbesar: satu lokasi = rincian lokasi itu (urutan layar); banyak lokasi = dijumlah per bahan.
      let bahan_terbesar: Record<string, unknown>[]
      if (lokasi.length === 1) {
        bahan_terbesar = lokasi[0].items.slice(0, n).map(barisBahan)
      } else {
        const per = new Map<string, { bahan: string; nilai: number; lokasi: number; belum_pasti: number }>()
        for (const o of lokasi)
          for (const it of o.items) {
            const p = per.get(it.bahan_baku_id) ?? { bahan: it.bahan, nilai: 0, lokasi: 0, belum_pasti: 0 }
            p.nilai += it.nilai
            p.lokasi += 1
            if (it.status === 'skala_belum_pasti') p.belum_pasti += 1
            per.set(it.bahan_baku_id, p)
          }
        bahan_terbesar = [...per.values()]
          .sort((x, y) => y.nilai - x.nilai)
          .slice(0, n)
          .map((p) => ({ bahan: p.bahan, nilai: rp(p.nilai), jumlah_lokasi: p.lokasi, baris_belum_pasti: p.belum_pasti }))
      }

      return {
        status: 'ok',
        per_tanggal: k.hariIni,
        cakupan: a.outlet ? lokasi.map((o) => o.outlet) : 'semua lokasi',
        total: {
          nilai_pasti: rp(t.nilai_pasti),
          nilai_belum_pasti: rp(t.nilai_belum_pasti),
          nilai_pasti_plus_belum_pasti: rp(t.nilai_pasti + t.nilai_belum_pasti),
          batas_bawah: rp(t.batas_bawah),
          batas_atas: rp(t.batas_atas),
          baris_belum_pasti: t.jml_belum_pasti,
          baris_belum_bisa_dinilai: t.jml_data_kurang,
        },
        kelompok: {
          gudang: { nilai: jumlah(kel.gudang), jumlah_lokasi: kel.gudang.length },
          outlet: { nilai: jumlah(kel.outlet), jumlah_lokasi: kel.outlet.length },
          lainnya: { nilai: jumlah(kel.lainnya), lokasi: kel.lainnya.map((o) => o.outlet) },
        },
        per_lokasi: lokasi.map(ringkasLokasi),
        bahan_terbesar,
      }
    },
  },
  {
    nama: 'stok_opname_selisih',
    domain: 'stok',
    deskripsi:
      'Selisih opname stok dalam Rupiah untuk satu periode (opname yang sudah final): total selisih bersih, total selisih negatif (fisik kurang dari sistem = kerugian) dan positif (fisik lebih), per outlet, serta bahan dengan kerugian dan surplus terbesar. Harga per item sama dengan kolom Selisih Rp di Jurnal Rekonsiliasi App Stok (harga kiriman terakhir ke outlet pada tanggal opname, cadangan harga master).',
    sumber: 'App Stok (Jurnal Rekonsiliasi — Selisih Rp opname)',
    catatanMeta:
      'Aturan Rupiah per item sama dengan Jurnal Rekonsiliasi mode Pantau Semua Cabang (yang hanya menampilkan opname terakhir tiap cabang); di sini diterapkan ke setiap opname final dalam periode. Outlet tes dan outlet Persiapan tidak dihitung. Setiap opname final mengoreksi stok sistem ke hasil hitung, jadi selisih bersih periode = total koreksi. Total negatif/positif kotor ikut memuat salah ketik yang dikoreksi opname berikutnya (pasangan + dan − bernilai hampir sama, lihat item_selisih_terbesar); untuk menilai kerugian pakai selisih bersih.',
    skema: z
      .object({
        periode: z
          .enum(['hari_ini', 'kemarin', 'minggu_ini', 'minggu_lalu', 'bulan_ini', 'bulan_lalu', 'rentang'])
          .describe('Periode tanggal opname. Pakai "rentang" + dari/sampai untuk tanggal tertentu.'),
        dari: TGL.optional(),
        sampai: TGL.optional(),
        outlet: z.string().min(1).max(60).optional().describe('Nama outlet (sebagian nama boleh). Kosongkan untuk semua.'),
        jumlah_bahan: z.number().int().min(1).max(30).optional().describe('Jumlah bahan teratas per daftar (default 10).'),
      })
      .strict(),
    contoh: { periode: 'bulan_lalu' },
    jalankan: async (
      ctx: KonteksHermes,
      a: { periode: KodePeriode; dari?: string; sampai?: string; outlet?: string; jumlah_bahan?: number },
    ) => {
      const k = persediaanDari(ctx)
      let p
      try {
        p = resolvePeriode(a.periode, k.hariIni, { dari: a.dari, sampai: a.sampai })
      } catch (e) {
        return galat(e instanceof Error ? e.message : String(e))
      }
      // Tiap opname menghasilkan ratusan kunci harga; > 2 bulan terlalu berat untuk satu panggilan.
      if (p.sampai > addDaysStr(p.dari, 61)) return galat('Rentang maksimal 62 hari untuk selisih opname. Pecah per bulan.')
      const d = await k.selisihOpname({ dari: p.dari, sampai: p.sampai })
      let outletIds = new Set(d.outlets.map((o) => o.id))
      if (a.outlet) {
        const pilih = pilihOutlet(
          d.outlets.map((o) => ({ id: o.id, name: o.name, type: o.type ?? '' })),
          a.outlet,
        )
        if (!pilih.ok) return galat(pilih.pesan)
        outletIds = new Set(pilih.outlets.map((o) => o.id))
      }
      const nama = new Map(d.outlets.map((o) => [o.id, o.name]))
      const opname = d.opname.filter((o) => outletIds.has(o.outlet_id))
      const items = d.items.filter((i) => outletIds.has(i.outlet_id))
      const n = a.jumlah_bahan ?? 10

      type Agr = { negatif: number; positif: number; item: number }
      const kosong = (): Agr => ({ negatif: 0, positif: 0, item: 0 })
      const tambah = (g: Agr, rpItem: number) => {
        g.item += 1
        if (rpItem < 0) g.negatif += rpItem
        if (rpItem > 0) g.positif += rpItem
      }
      const total = kosong()
      let perkiraan = 0
      const perOutlet = new Map<string, Agr & { opname: number }>()
      for (const o of opname) {
        const g = perOutlet.get(o.outlet_id) ?? { ...kosong(), opname: 0 }
        g.opname += 1
        perOutlet.set(o.outlet_id, g)
      }
      const perBahan = new Map<string, Agr & { outlet: Set<string> }>()
      for (const it of items) {
        tambah(total, it.selisih_rp)
        if (it.harga_perkiraan) perkiraan += 1
        tambah(perOutlet.get(it.outlet_id)!, it.selisih_rp)
        const b = perBahan.get(it.bahan_baku_id) ?? { ...kosong(), outlet: new Set<string>() }
        tambah(b, it.selisih_rp)
        b.outlet.add(it.outlet_id)
        perBahan.set(it.bahan_baku_id, b)
      }
      const opById = new Map(opname.map((o) => [o.id, o]))
      const bahan = [...perBahan.entries()].map(([id, b]) => ({
        bahan: d.namaBahan[id] ?? 'bahan tanpa nama',
        selisih_bersih_rp: rp(b.negatif + b.positif),
        selisih_negatif_rp: rp(b.negatif),
        selisih_positif_rp: rp(b.positif),
        jumlah_item_berselisih: b.item,
        jumlah_outlet: b.outlet.size,
      }))

      return {
        status: 'ok',
        periode: { dari: p.dari, sampai: p.sampai, label: p.label },
        cakupan: a.outlet ? [...outletIds].map((id) => nama.get(id)) : 'semua outlet',
        jumlah_opname: opname.length,
        total: {
          selisih_bersih_rp: rp(total.negatif + total.positif),
          selisih_negatif_rp: rp(total.negatif),
          selisih_positif_rp: rp(total.positif),
          jumlah_item_berselisih: total.item,
          item_harga_perkiraan: perkiraan,
        },
        per_outlet: [...perOutlet.entries()]
          .map(([id, g]) => ({
            outlet: nama.get(id) ?? id,
            jumlah_opname: g.opname,
            selisih_bersih_rp: rp(g.negatif + g.positif),
            selisih_negatif_rp: rp(g.negatif),
            selisih_positif_rp: rp(g.positif),
            jumlah_item_berselisih: g.item,
          }))
          .sort((x, y) => x.selisih_bersih_rp - y.selisih_bersih_rp),
        bahan_kerugian_terbesar: [...bahan]
          .filter((b) => b.selisih_bersih_rp < 0)
          .sort((x, y) => x.selisih_bersih_rp - y.selisih_bersih_rp)
          .slice(0, n),
        bahan_surplus_terbesar: [...bahan]
          .filter((b) => b.selisih_bersih_rp > 0)
          .sort((x, y) => y.selisih_bersih_rp - x.selisih_bersih_rp)
          .slice(0, n),
        // Item tunggal bernilai terbesar (mutlak) — tempat salah ketik biasanya terlihat.
        item_selisih_terbesar: [...items]
          .sort((x, y) => Math.abs(y.selisih_rp) - Math.abs(x.selisih_rp))
          .slice(0, n)
          .map((it) => ({
            outlet: nama.get(it.outlet_id) ?? it.outlet_id,
            tanggal_opname: opById.get(it.opname_id)?.tanggal ?? null,
            bahan: d.namaBahan[it.bahan_baku_id] ?? 'bahan tanpa nama',
            selisih_rp: rp(it.selisih_rp),
          })),
      }
    },
  },
]

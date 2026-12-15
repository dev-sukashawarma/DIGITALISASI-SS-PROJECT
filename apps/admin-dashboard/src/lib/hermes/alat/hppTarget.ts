import { z } from 'zod'
import { getItemHpp } from '@/lib/hpp/fetchHpp'
import { barisKanalHpp, type ItemHppLayar } from '@/lib/hpp/layarHpp'
import type { DefinisiAlat, KonteksHermes } from '../registry'
import { pilihOutlet } from '../absensi/outlet'
import type { KonteksHppTarget } from '../hppTarget/tipe'

// hpp_menu     = layar Resep › HPP (lib/hpp/layarHpp.ts), dengan HPP override yang berlaku
//                pada tanggal diminta (riwayat per kunci = public.menu_hpp_pada).
// target_harian = papan Target Penjualan di Ringkasan Bisnis (lib/target/papanTarget.ts).
// Tidak ada rumus baru di sini: alat hanya memilih, mengurutkan, dan membulatkan.

const TGL = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'format YYYY-MM-DD')
const galat = (pesan: string) => ({ status: 'galat', pesan })
const rp = (n: number | null) => (n === null ? null : Math.round(Number(n) || 0))
const persen1 = (n: number) => Math.round(n * 10) / 10
const ctxHt = (ctx: KonteksHermes) => (ctx as unknown as { hppTarget: KonteksHppTarget }).hppTarget

/**
 * HPP mitra per kanal. Mulai 1 Des 2026 = HPP + overhead pusat 10% (x 1,00); November x 1,12.
 * Sebelumnya = aturan laporan (getItemHpp, outlet mitra selain Cileungsi).
 */
function hppMitra(hppPusat: number | null, menuId: string, tanggal: string): number | null {
  if (hppPusat === null || !(hppPusat > 0)) return null
  return getItemHpp({ id: menuId, hpp_override: hppPusat }, 'mitra', undefined, undefined, null, null, tanggal).hpp
}

function susunMenu(item: ItemHppLayar, tanggal: string, arsip: boolean) {
  const kanal = barisKanalHpp(item, arsip).map((k) => {
    const hppPusat = k.hppPusat === null ? null : Number(k.hppPusat)
    const mitra = hppMitra(hppPusat, item.id, tanggal)
    const fc = hppPusat !== null && k.price > 0 ? persen1((hppPusat / k.price) * 100) : null
    return {
      kanal: k.label,
      harga_jual: rp(k.price),
      hpp_pusat: rp(hppPusat),
      sumber_hpp: k.hppOverride !== null && k.hppOverride !== undefined ? 'hpp_override' : hppPusat !== null ? 'resep_bom' : 'belum_diatur',
      food_cost_persen: fc,
      laba_kotor_pusat: hppPusat !== null ? rp(k.price - hppPusat) : null,
      hpp_mitra: mitra,
      food_cost_mitra_persen: mitra !== null && k.price > 0 ? persen1((mitra / k.price) * 100) : null,
    }
  })
  return {
    menu: item.name,
    kategori: item.categoryFullName ?? item.category,
    paket: item.isPackage,
    ...(item.isPackage && item.isPartial ? { hpp_paket_belum_lengkap: true } : {}),
    hpp_resep_bom: rp(item.hpp),
    tersedia_kasir: item.isAvailable,
    tersedia_online: item.isAvailableOnline,
    kanal,
  }
}

const foodCostUtama = (m: ReturnType<typeof susunMenu>) => m.kanal[0]?.food_cost_persen ?? -1

export const ALAT_HPP_TARGET: DefinisiAlat[] = [
  {
    nama: 'hpp_menu',
    domain: 'finance',
    deskripsi:
      'HPP per menu pada satu tanggal (bawaan hari ini) — angka SAMA dengan layar Resep › HPP: harga jual, HPP pusat, food cost %, laba kotor, dan HPP mitra per kanal (OFFLINE, FOODAPPS, TIKTOK GO; SS ONLINE hanya arsip). HPP pusat = HPP override yang berlaku pada tanggal itu (riwayat HPP bertanggal), kalau kosong = HPP resep/BOM; paket tanpa override = jumlah HPP isinya. Cari dengan nama menu (sebagian boleh); tanpa nama = daftar menu aktif urut food cost tertinggi.',
    sumber: 'Resep › HPP (admin)',
    catatanMeta:
      'HPP mitra mulai 1 Des 2026 = HPP + overhead pusat 10% (semua mitra); November 2026 x 1,12. Sebelum 1 Nov memakai aturan laporan (Okt: x1,00, kecuali Cileungsi x1,10; sebelum Okt: x1,10). HPP resep/BOM memakai harga bahan hari ini. HPP dinamis (harga kiriman) tidak disertakan — lihat panel HPP Dinamis di app Stok.',
    skema: z
      .object({
        menu: z.string().min(2).max(80).optional().describe('Nama menu (sebagian boleh). Kosongkan untuk daftar menu aktif.'),
        tanggal: TGL.optional().describe('Tanggal berlaku HPP (YYYY-MM-DD). Bawaan hari ini.'),
        sertakan_arsip_ss_online: z.boolean().optional().describe('Sertakan kanal & menu SS Online (ditutup 1 Des 2026, arsip).'),
        jumlah: z.number().int().min(1).max(200).optional().describe('Batas jumlah menu (bawaan 60).'),
      })
      .strict(),
    contoh: {},
    jalankan: async (ctx: KonteksHermes, a: { menu?: string; tanggal?: string; sertakan_arsip_ss_online?: boolean; jumlah?: number }) => {
      const ht = ctxHt(ctx)
      const tanggal = a.tanggal ?? ht.hariIni
      if (tanggal > ht.hariIni) return galat('Tanggal tidak boleh di masa depan.')
      const arsip = a.sertakan_arsip_ss_online === true
      const batas = a.jumlah ?? 60
      const semua = await ht.itemHpp(tanggal)
      // Sama dengan layar: kategori SS Online (ecommerce) disembunyikan kecuali arsip dibuka.
      const terlihat = arsip ? semua : semua.filter((i) => i.categoryId !== 'ecommerce')

      let pilihan: ItemHppLayar[]
      if (a.menu) {
        const q = a.menu.trim().toLowerCase()
        const persis = terlihat.filter((i) => i.name.trim().toLowerCase() === q)
        pilihan = persis.length > 0 ? persis : terlihat.filter((i) => i.name.toLowerCase().includes(q))
        if (pilihan.length === 0) return galat(`Menu "${a.menu}" tidak ditemukan di layar HPP.`)
      } else {
        pilihan = terlihat.filter((i) => i.isAvailable || i.isAvailableOnline)
      }
      const menu = pilihan.map((i) => susunMenu(i, tanggal, arsip)).sort((x, y) => foodCostUtama(y) - foodCostUtama(x))
      return {
        status: 'ok',
        tanggal_berlaku: tanggal,
        jumlah_menu: menu.length,
        ...(menu.length > batas ? { ditampilkan: batas } : {}),
        menu: menu.slice(0, batas),
      }
    },
  },
  {
    nama: 'target_harian',
    domain: 'penjualan',
    deskripsi:
      'Capaian target penjualan harian per outlet pada satu tanggal (bawaan hari ini) — angka SAMA dengan papan "Target Penjualan" di Ringkasan Bisnis: target, omzet kotor, persen capaian, tercapai atau belum, urut persen tertinggi. Opsional rekap bulan berjalan (tanggal 1 s/d tanggal diminta) per outlet.',
    sumber: 'Ringkasan Bisnis (papan Target Penjualan)',
    catatanMeta:
      'Omzet = omzet kotor (omzet + potongan) Kartu 1 Ringkasan Bisnis. Hanya outlet yang punya target > 0 pada hari itu. Rekap bulan berjalan = jumlah target & omzet hari-hari yang bertarget.',
    skema: z
      .object({
        tanggal: TGL.optional().describe('Tanggal (YYYY-MM-DD). Bawaan hari ini.'),
        outlet: z.string().min(1).max(60).optional().describe('Nama outlet (sebagian boleh). Kosongkan untuk semua.'),
        bulan_berjalan: z.boolean().optional().describe('Sertakan rekap tanggal 1 bulan itu s/d tanggal diminta.'),
      })
      .strict(),
    contoh: {},
    jalankan: async (ctx: KonteksHermes, a: { tanggal?: string; outlet?: string; bulan_berjalan?: boolean }) => {
      const ht = ctxHt(ctx)
      const tanggal = a.tanggal ?? ht.hariIni
      if (tanggal > ht.hariIni) return galat('Tanggal tidak boleh di masa depan.')
      const dari = a.bulan_berjalan ? `${tanggal.slice(0, 8)}01` : tanggal
      const hari = await ht.papanTarget(dari, tanggal)
      const hariIniPapan = hari.find((h) => h.tanggal === tanggal)?.baris ?? []

      let idTerpilih: Set<string> | null = null
      if (a.outlet) {
        const kandidat = new Map<string, { id: string; name: string; type: string }>()
        for (const h of hari) for (const b of h.baris) kandidat.set(b.outlet_id, { id: b.outlet_id, name: b.outlet_name, type: 'internal' })
        const p = pilihOutlet([...kandidat.values()].sort((x, y) => x.name.localeCompare(y.name, 'id')), a.outlet)
        if (!p.ok) return galat(p.pesan)
        idTerpilih = new Set(p.outlets.map((o) => o.id))
      }
      const ikut = <T extends { outlet_id: string }>(r: T) => !idTerpilih || idTerpilih.has(r.outlet_id)

      const per_outlet = hariIniPapan.filter(ikut).map((r) => ({
        outlet: r.outlet_name,
        target: rp(r.target_amount),
        omzet_kotor: rp(r.omzet_today),
        persen: Math.round(r.pct),
        tercapai: r.pct >= 100,
      }))

      let bulan: Record<string, unknown> | undefined
      if (a.bulan_berjalan) {
        const agg = new Map<string, { outlet: string; target: number; omzet: number; hari_bertarget: number; hari_tercapai: number }>()
        for (const h of hari) {
          for (const r of h.baris.filter(ikut)) {
            const cur = agg.get(r.outlet_id) ?? { outlet: r.outlet_name, target: 0, omzet: 0, hari_bertarget: 0, hari_tercapai: 0 }
            cur.target += r.target_amount
            cur.omzet += r.omzet_today
            cur.hari_bertarget += 1
            if (r.pct >= 100) cur.hari_tercapai += 1
            agg.set(r.outlet_id, cur)
          }
        }
        bulan = {
          dari,
          sampai: tanggal,
          per_outlet: [...agg.values()]
            .map((x) => ({
              outlet: x.outlet,
              target: rp(x.target),
              omzet_kotor: rp(x.omzet),
              persen: x.target > 0 ? Math.round((x.omzet / x.target) * 100) : 0,
              hari_bertarget: x.hari_bertarget,
              hari_tercapai: x.hari_tercapai,
            }))
            .sort((x, y) => y.persen - x.persen),
        }
      }

      return {
        status: 'ok',
        tanggal,
        jumlah_outlet_bertarget: per_outlet.length,
        jumlah_tercapai: per_outlet.filter((p) => p.tercapai).length,
        per_outlet,
        ...(bulan ? { bulan_berjalan: bulan } : {}),
        ...(tanggal === ht.hariIni ? { catatan: 'Hari ini masih berjalan; omzet terus bertambah.' } : {}),
      }
    },
  },
]


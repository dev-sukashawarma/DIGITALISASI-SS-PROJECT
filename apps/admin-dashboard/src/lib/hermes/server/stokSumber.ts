import { outletTerhitung, type OutletInfo } from '@/lib/sukaBot/alat/penjualan'
import { cariSatu, normalisasiOutlet } from '@/lib/sukaBot/pencarian'
import { addDaysStr, jakartaDate } from '@/lib/ownerDashboardCache'
import { fetchAllPages } from '@/lib/fetchAllPages'
import type { BahanInfo, BarisStok } from '@/lib/sukaBot/alat/stok'
import type { AktivitasStokRingkas, KonteksStokHermes, SuratJalanRingkas, HasilWastePeriode } from '../stok/tipe'
import { hitungWastePeriode } from '../stok/wastePeriode'
import { outletWasteTerhitung, ringkasWaste, type OutletWaste } from '../stok/waste'

export function buatKonteksStok(svc: any, rawOutlets: OutletInfo[], hariIni: string): KonteksStokHermes {
  const outlets = outletTerhitung(rawOutlets)
  const cariOutletIds = (nama?: string) => {
    if (!nama) return outlets.map((o) => o.id)
    const h = cariSatu(nama, outlets, (o) => o.name, normalisasiOutlet)
    if (h.status === 'cocok') return [h.item.id]
    if (h.status === 'ambigu') {
      throw new Error(`Outlet "${nama}" ambigu. Kandidat: ${h.kandidat.map((o) => o.name).join(', ')}`)
    }
    throw new Error(`Outlet "${nama}" tidak ditemukan.`)
  }

  const ambilAktivitas = async (
    tabel: 'opname' | 'permintaan_bahan',
    opts: { outlet?: string; hari: number; limit: number },
  ): Promise<AktivitasStokRingkas[]> => {
    const outletIds = cariOutletIds(opts.outlet)
    const sejak = new Date(Date.now() - opts.hari * 24 * 60 * 60 * 1000)
    const filterSejak = tabel === 'opname'
      ? sejak.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
      : sejak.toISOString()
    const kolom = tabel === 'opname'
      ? 'outlet_id, tanggal, status, tipe, created_at'
      : 'outlet_id, status, created_at'
    const { data, error } = await svc
      .from(tabel)
      .select(kolom)
      .in('outlet_id', outletIds)
      .gte(tabel === 'opname' ? 'tanggal' : 'created_at', filterSejak)
      .order('created_at', { ascending: false })
      .limit(opts.limit)
    if (error) throw new Error(`${tabel}: ${error.message}`)
    const namaOutlet = new Map(outlets.map((o) => [o.id, o.name]))
    return (data ?? []).map((r: any) => ({
      outlet: namaOutlet.get(r.outlet_id) ?? '(outlet tidak dikenal)',
      tanggal: r.tanggal ?? (r.created_at ? jakartaDate(r.created_at) : ''),
      status: r.status ?? 'tidak diketahui',
      ...(tabel === 'opname' && r.tipe ? { tipe: r.tipe } : {}),
    }))
  }

  return {
    hariIni,
    // Kirim rawOutlets agar lokasiStok() di alatStokBahan tetap menemukan GUDANG_PUSAT_ID (type: 'office').
    outlets: rawOutlets,
    daftarBahan: async (): Promise<BahanInfo[]> => {
      const { data, error } = await svc
        .from('bahan_baku')
        .select('id, nama, satuan, satuan_tengah, faktor_tengah, satuan_kecil, faktor_tampilan')
        .eq('is_active', true)
        .order('nama')
      if (error) throw new Error(`bahan_baku: ${error.message}`)
      return data ?? []
    },
    barisStok: async (bahanId: string): Promise<BarisStok[]> => {
      const { data, error } = await svc
        .from('monitoring_view_spv')
        .select('outlet_id, bahan_baku_id, current_qty, last_opname_date, saldo_is_gram')
        .eq('bahan_baku_id', bahanId)
      if (error) throw new Error(`monitoring_view_spv: ${error.message}`)
      const seen = new Set<string>()
      return (data ?? []).filter((r: any) => (seen.has(r.outlet_id) ? false : (seen.add(r.outlet_id), true)))
    },
    suratJalan: async (opts): Promise<SuratJalanRingkas[]> => {
      const validIds = outlets.map((o) => o.id)
      let q = svc
        .from('surat_jalan')
        .select(`
          id,
          outlet_id,
          status,
          created_at,
          outlets (name),
          surat_jalan_item (
            id,
            qty_dikirim,
            qty_terima,
            kondisi,
            selisih,
            bahan_baku (nama, satuan)
          )
        `)
        .in('outlet_id', validIds)
        .order('created_at', { ascending: false })
        .limit(opts.limit ?? 10)
      if (opts.status && opts.status !== 'semua') {
        q = q.eq('status', opts.status)
      }
      const { data, error } = await q
      if (error) throw new Error(`surat_jalan: ${error.message}`)
      return (data ?? []).map((sj: any) => ({
        id: sj.id,
        outlet: sj.outlets?.name ?? '(outlet tidak dikenal)',
        status: sj.status,
        tanggal: sj.created_at ? jakartaDate(sj.created_at) : null,
        item: (sj.surat_jalan_item ?? []).map((it: any) => ({
          bahan: it.bahan_baku?.nama ?? 'Bahan',
          satuan: it.bahan_baku?.satuan ?? 'pcs',
          qty_dikirim: Number(it.qty_dikirim) || 0,
          qty_terima: it.qty_terima !== null ? Number(it.qty_terima) : null,
          kondisi: it.kondisi ?? 'baik',
          selisih: it.selisih !== null ? Number(it.selisih) : 0,
        })),
      }))
    },
    opname: (opts) => ambilAktivitas('opname', opts),
    permintaanBahan: (opts) => ambilAktivitas('permintaan_bahan', opts),
    waste: async (opts) => {
      // Aturan = get_waste_periode (lihat ../stok/waste.ts). Daftar outlet sengaja dibaca ulang
      // dengan kolom status: Gudang Pusat ikut dihitung, outlet tes & Persiapan tidak.
      const { data: rawSemua, error: errOutlet } = await svc.from('outlets').select('id, name, type, status').order('name')
      if (errOutlet) throw new Error(`outlets: ${errOutlet.message}`)
      const daftar = outletWasteTerhitung((rawSemua ?? []) as OutletWaste[])
      let ids = daftar.map((o) => o.id)
      if (opts.outlet) {
        const h = cariSatu(opts.outlet, daftar, (o) => o.name, normalisasiOutlet)
        if (h.status === 'ambigu') throw new Error(`Outlet "${opts.outlet}" ambigu. Kandidat: ${h.kandidat.map((o) => o.name).join(', ')}`)
        if (h.status !== 'cocok') throw new Error(`Outlet "${opts.outlet}" tidak ditemukan.`)
        ids = [h.item.id]
      }
      const namaOutlet = new Map(daftar.map((o) => [o.id, o.name]))

      const [rawHarga, rows] = await Promise.all([
        fetchAllPages<any>(() =>
          svc.from('bahan_baku_harga').select('bahan_baku_id, harga_beli').order('bahan_baku_id', { ascending: true }),
        ),
        ids.length === 0
          ? Promise.resolve([])
          : fetchAllPages<any>(() =>
              svc
                .from('stok_waste_reports')
                .select('id, qty, reason, status, outlet_id, bahan_baku_id, bahan_baku!inner(nama, satuan)')
                .in('outlet_id', ids)
                .neq('status', 'REJECTED')
                .gte('created_at', `${opts.dari}T00:00:00+07:00`)
                .lt('created_at', `${addDaysStr(opts.sampai, 1)}T00:00:00+07:00`)
                .order('created_at', { ascending: true })
                .order('id', { ascending: true }),
            ),
      ])

      const harga = new Map<string, number>()
      for (const p of rawHarga) if (!harga.has(p.bahan_baku_id)) harga.set(p.bahan_baku_id, Number(p.harga_beli) || 0)

      return ringkasWaste(
        rows.map((r: any) => ({
          status: r.status ?? '',
          outlet: namaOutlet.get(r.outlet_id) ?? '(outlet tidak dikenal)',
          bahan: r.bahan_baku?.nama ?? 'Bahan Baku',
          satuan: r.bahan_baku?.satuan ?? 'unit',
          qty: Number(r.qty) || 0,
          hargaBeli: harga.get(r.bahan_baku_id) ?? 0,
          alasan: r.reason ?? null,
        })),
        { limit: opts.limit, bahan: opts.bahan, dari: opts.dari, sampai: opts.sampai },
      )
    },
    wastePeriode: async ({ dari, sampai }): Promise<HasilWastePeriode> => {
      // Sama dengan RPC get_waste_periode yang dipakai Laba Rugi: status APPROVED,
      // tanggal created_at WIB, nilai = qty x bahan_baku_harga.harga_beli.
      // Outlet = semua lokasi kecuali test & marketplace (gudang pusat ikut, dipisah via tipe).
      const [lokasi, hargaRows] = await Promise.all([
        fetchAllPages<any>(() => svc.from('outlets').select('id, name, type').order('id', { ascending: true })),
        fetchAllPages<any>(() => svc.from('bahan_baku_harga').select('bahan_baku_id, harga_beli').order('bahan_baku_id', { ascending: true })),
      ])
      const lokasiTerhitung = lokasi.filter((o: any) => o.type !== 'test' && o.type !== 'marketplace')
      const ids = lokasiTerhitung.map((o: any) => o.id)
      const rows = ids.length === 0
        ? []
        : await fetchAllPages<any>(() =>
            svc
              .from('stok_waste_reports')
              .select('id, outlet_id, bahan_baku_id, qty')
              .in('outlet_id', ids)
              .eq('status', 'APPROVED')
              .gte('created_at', `${dari}T00:00:00+07:00`)
              .lt('created_at', `${tambahSatuHari(sampai)}T00:00:00+07:00`)
              .order('id', { ascending: true }),
          )
      return hitungWastePeriode({
        dari,
        sampai,
        lokasi: lokasiTerhitung.map((o: any) => ({ id: o.id, nama: o.name, tipe: o.type ?? '' })),
        harga: hargaRows.map((h: any) => ({ bahanId: h.bahan_baku_id, harga: Number(h.harga_beli) || 0 })),
        laporan: rows.map((r: any) => ({ outletId: r.outlet_id, bahanId: r.bahan_baku_id, qty: Number(r.qty) || 0 })),
      })
    },
  }
}

function tambahSatuHari(tgl: string): string {
  const d = new Date(`${tgl}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

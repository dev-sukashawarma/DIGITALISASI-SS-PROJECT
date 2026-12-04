import { outletTerhitung, type OutletInfo } from '@/lib/sukaBot/alat/penjualan'
import { cariSatu, normalisasiOutlet } from '@/lib/sukaBot/pencarian'
import { jakartaDate } from '@/lib/ownerDashboardCache'
import { fetchAllPages } from '@/lib/fetchAllPages'
import type { BahanInfo, BarisStok } from '@/lib/sukaBot/alat/stok'
import type { AktivitasStokRingkas, KonteksStokHermes, SuratJalanRingkas, HasilWasteHermes, HasilWastePeriode } from '../stok/tipe'
import { hitungWastePeriode } from '../stok/wastePeriode'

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
    waste: async (opts): Promise<HasilWasteHermes> => {
      const outletIds = opts.outlet ? cariOutletIds(opts.outlet) : outlets.map((o) => o.id)
      const sejak = new Date(Date.now() - opts.hari * 24 * 60 * 60 * 1000).toISOString()

      const [rawPrices, rows] = await Promise.all([
        fetchAllPages<any>(() =>
          svc
            .from('bahan_baku_harga')
            .select('bahan_baku_id, harga_beli, harga_updated_at')
            .order('harga_updated_at', { ascending: false })
            .order('bahan_baku_id', { ascending: true }),
        ),
        outletIds.length === 0
          ? Promise.resolve([])
          : fetchAllPages<any>(() =>
              svc
                .from('stok_waste_reports')
                .select(`
                  id,
                  qty,
                  reason,
                  status,
                  created_at,
                  outlet_id,
                  bahan_baku_id,
                  outlets (name),
                  bahan_baku (nama, satuan)
                `)
                .in('outlet_id', outletIds)
                .neq('status', 'REJECTED')
                .gte('created_at', sejak)
                .order('created_at', { ascending: false })
                .order('id', { ascending: false }),
            ),
      ])

      const priceMap = new Map<string, number>()
      for (const p of rawPrices) {
        if (!priceMap.has(p.bahan_baku_id)) {
          priceMap.set(p.bahan_baku_id, Number(p.harga_beli) || 0)
        }
      }
      const filterBahan = opts.bahan ? opts.bahan.trim().toLowerCase() : null

      let totalEstKerugianExact = 0
      const bahanMap: Record<string, { nama: string; satuan: string; totalQty: number; frekuensi: number; reasons: Record<string, number>; estKerugianExact: number }> = {}
      const outletMap: Record<string, { nama: string; frekuensi: number; totalQty: number; estKerugianExact: number }> = {}

      let hitungLaporan = 0

      for (const r of rows) {
        if (String(r.status || 'APPROVED').toUpperCase() === 'REJECTED') continue
        const bNama = r.bahan_baku?.nama || 'Bahan Baku'
        if (filterBahan && !bNama.toLowerCase().includes(filterBahan)) {
          continue
        }

        hitungLaporan++
        const sat = r.bahan_baku?.satuan || 'unit'
        const qty = Number(r.qty) || 0
        const hBeli = priceMap.get(r.bahan_baku_id) || 0
        const exactLoss = qty * hBeli
        totalEstKerugianExact += exactLoss

        if (!bahanMap[bNama]) {
          bahanMap[bNama] = { nama: bNama, satuan: sat, totalQty: 0, frekuensi: 0, reasons: {}, estKerugianExact: 0 }
        }
        bahanMap[bNama].totalQty += qty
        bahanMap[bNama].frekuensi += 1
        bahanMap[bNama].estKerugianExact += exactLoss

        const rClean = (r.reason || 'Lainnya').replace(/alasan/gi, 'ket').trim()
        bahanMap[bNama].reasons[rClean] = (bahanMap[bNama].reasons[rClean] || 0) + 1

        const outNama = r.outlets?.name || '(outlet tidak dikenal)'
        if (!outletMap[outNama]) {
          outletMap[outNama] = { nama: outNama, frekuensi: 0, totalQty: 0, estKerugianExact: 0 }
        }
        outletMap[outNama].frekuensi += 1
        outletMap[outNama].totalQty += qty
        outletMap[outNama].estKerugianExact += exactLoss
      }

      const topBahan = Object.values(bahanMap)
        .sort((a, b) => b.estKerugianExact - a.estKerugianExact || b.totalQty - a.totalQty)
        .slice(0, opts.limit)
        .map((b) => {
          const sortedReasons = Object.entries(b.reasons).sort((x, y) => y[1] - x[1])
          const nonGeneric = sortedReasons.filter(([k]) => !/^(lainnya|-)$/i.test(k.trim()))
          const topReason = (nonGeneric[0] || sortedReasons[0])?.[0] || '-'
          return {
            bahan: b.nama,
            satuan: b.satuan,
            total_qty: Math.round(b.totalQty * 100) / 100,
            frekuensi: b.frekuensi,
            estimasi_kerugian: Math.round(b.estKerugianExact),
            faktor_dominan: topReason,
          }
        })

      const topOutlet = Object.values(outletMap)
        .sort((a, b) => b.estKerugianExact - a.estKerugianExact || b.frekuensi - a.frekuensi)
        .slice(0, opts.limit)
        .map((o) => ({
          outlet: o.nama,
          frekuensi: o.frekuensi,
          total_qty: Math.round(o.totalQty * 10) / 10,
        }))

      return {
        rentang_hari: opts.hari,
        total_laporan: hitungLaporan,
        total_estimasi_kerugian: Math.round(totalEstKerugianExact),
        top_bahan: topBahan,
        top_outlet: topOutlet,
      }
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

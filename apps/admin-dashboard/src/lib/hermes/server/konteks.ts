// Hanya untuk route /api/hermes/* dan /api/mcp SETELAH autentikasi lolos.
import { laporanPosUntukScope, type CakupanLaporan } from '@/lib/posReport/laporan'
import { buatAmbilLaporan, ambilOutlets } from '@/lib/sukaBot/server/sumberData'
import { outletTerhitung } from '@/lib/sukaBot/alat/penjualan'
import { cariSatu, normalisasiOutlet } from '@/lib/sukaBot/pencarian'
import { addDaysStr, jakartaDate } from '@/lib/ownerDashboardCache'
import { fetchAllPages } from '@/lib/fetchAllPages'
import type { KonteksHermes } from '../registry'
import { buatKonteksAbsensi } from './absensiSumber'
import { buatKonteksHrRinci } from './hrRinciSumber'
import { buatKonteksFinance } from './financeSumber'
import { buatKonteksStok } from './stokSumber'
import { buatKonteksSistem } from './sistemSumber'
import { buatKonteksReview } from './reviewSumber'
import { buatKonteksMitra } from './mitraSumber'
import { buatKonteksFinance2 } from './finance2Sumber'
import { buatKonteksPersediaan } from './persediaanSumber'
import { buatKonteksHppTarget } from './hppTargetSumber'
import { buatKonteksAppRetail } from './appRetailSumber'

export async function konteksHermes(svc: any, sekarang: Date): Promise<KonteksHermes> {
  // Cakupan 'all' = sama dengan role berakses penuh (owner/admin) di layar Rangkuman Penjualan,
  // jadi angka & cache-nya identik. bolehBacaXendit=true agar service-role membaca biaya Xendit
  // aktual dari Balance History (boleh_baca_xendit() berbasis auth.uid() mengembalikan false di service-role).
  const cakupan: CakupanLaporan = { supabase: svc, scopeKey: 'all', allowedOutletIds: 'all', bolehBacaXendit: true }
  const outlets = await ambilOutlets(svc)
  const hariIni = jakartaDate(sekarang)
  return {
    sekarang,
    penjualan: {
      outlets,
      hariIni,
      sekarang,
      ambilLaporan: buatAmbilLaporan((req) => laporanPosUntukScope(req, cakupan)),
      auditVoid: async (opts) => {
        const rentangHari = Math.max(1, Math.min(30, opts.hari ?? 1))
        const tanggalMulai = addDaysStr(hariIni, -(rentangHari - 1))
        const sejak = `${tanggalMulai}T00:00:00+07:00`
        const daftarTerhitung = outletTerhitung(outlets)

        let targetIds = daftarTerhitung.map((o) => o.id)
        if (opts.outlet) {
          const h = cariSatu(opts.outlet, daftarTerhitung, (o) => o.name, normalisasiOutlet)
          if (h.status === 'cocok') {
            targetIds = [h.item.id]
          } else if (h.status === 'ambigu') {
            throw new Error(
              `Outlet "${opts.outlet}" ambigu. Kandidat: ${h.kandidat.map((o) => o.name).join(', ')}`,
            )
          } else {
            throw new Error(`Outlet "${opts.outlet}" tidak ditemukan di daftar outlet operasional.`)
          }
        }

        const rows =
          targetIds.length === 0
            ? []
            : await fetchAllPages<any>(() =>
                svc
                  .from('orders')
                  .select('id, total_amount, created_at, outlet_id, outlets(name)')
                  .in('outlet_id', targetIds)
                  .gte('created_at', sejak)
                  .eq('status', 'cancelled')
                  .order('created_at', { ascending: false })
                  .order('id', { ascending: false }),
              )

        let totalNilai = 0
        for (const v of rows) {
          totalNilai += Number(v.total_amount) || 0
        }

        const limit = Math.max(1, Math.min(50, opts.limit ?? 20))
        const daftarVoid = rows.slice(0, limit).map((v) => {
          const amt = Number(v.total_amount) || 0
          const waktuWib = v.created_at
            ? new Date(v.created_at).toLocaleTimeString('id-ID', {
                timeZone: 'Asia/Jakarta',
                hour: '2-digit',
                minute: '2-digit',
              })
            : '-'
          return {
            id: v.id,
            outlet: v.outlets?.name ?? '(outlet tidak dikenal)',
            total_nilai: amt,
            waktu: waktuWib,
          }
        })

        return {
          rentang_hari: rentangHari,
          total_void: rows.length,
          total_nilai_void: totalNilai,
          daftar_void: daftarVoid,
        }
      },
      statusBuka: async (opts) => {
        const tgl = opts.tanggal ?? hariIni
        const startToday = `${tgl}T00:00:00+07:00`
        const startTomorrow = `${addDaysStr(tgl, 1)}T00:00:00+07:00`

        const opOutlets = outlets.filter((o) => {
          const n = o.name.toLowerCase()
          return (
            (o.type === 'internal' || o.type === 'mitra') &&
            o.is_active &&
            !n.includes('pusat') &&
            !n.includes('gudang') &&
            !n.includes('office') &&
            !n.includes('online') &&
            !n.includes('tes') &&
            !n.includes('test')
          )
        })
        const opIds = opOutlets.map((o) => o.id)

        const { data, error } =
          opIds.length === 0
            ? { data: [], error: null }
            : await svc
                .from('shifts')
                .select('id, outlet_id, status, start_time, end_time, outlets(name, type, is_active)')
                .in('outlet_id', opIds)
                .gte('start_time', startToday)
                .lt('start_time', startTomorrow)
                .order('start_time', { ascending: true })

        if (error) throw new Error(`shifts: ${error.message}`)

        const shiftRows = (data ?? []) as any[]
        const openedMap = new Map<string, { outlet: string; jamBuka: string }>()
        for (const s of shiftRows) {
          if (s.outlet_id && !openedMap.has(s.outlet_id)) {
            const startWib = s.start_time
              ? new Date(s.start_time).toLocaleTimeString('id-ID', {
                  timeZone: 'Asia/Jakarta',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '-'
            const outName = s.outlets?.name ?? outlets.find((o) => o.id === s.outlet_id)?.name ?? 'Cabang'
            openedMap.set(s.outlet_id, { outlet: outName, jamBuka: startWib })
          }
        }

        const daftarSudahBuka = Array.from(openedMap.values()).map((b) => ({
          outlet: b.outlet,
          jam_buka: b.jamBuka,
        }))

        const daftarBelumBuka = opOutlets
          .filter((o) => !openedMap.has(o.id))
          .map((o) => o.name)

        return {
          tanggal: tgl,
          total_outlet_aktif: opOutlets.length,
          total_sudah_buka: openedMap.size,
          total_belum_buka: daftarBelumBuka.length,
          daftar_belum_buka: daftarBelumBuka,
          daftar_sudah_buka: daftarSudahBuka,
        }
      },
    },
    absensi: buatKonteksAbsensi(svc, sekarang),
    hrRinci: buatKonteksHrRinci(svc, sekarang),
    finance: buatKonteksFinance(svc, sekarang, outlets),
    stok: buatKonteksStok(svc, outlets, hariIni),
    sistem: buatKonteksSistem(svc, sekarang),
    review: buatKonteksReview(svc, sekarang),
    mitra: buatKonteksMitra(svc, hariIni),
    finance2: buatKonteksFinance2(svc, sekarang),
    persediaan: buatKonteksPersediaan(svc, hariIni),
    hppTarget: buatKonteksHppTarget(svc, hariIni),
    appRetail: buatKonteksAppRetail(svc, sekarang),
  }
}

// @vitest-environment node
/**
 * Harness paritas Jurnal Rekonsiliasi terhadap DB produksi (BACA SAJA).
 *
 * Tidak jalan di suite biasa. Contoh (dari apps/stok):
 *   JURNAL_PARITAS=rekam JURNAL_PARITAS_STAFF_ID=<id admin aktif> vitest run src/lib/stok/jurnal/__paritas__
 *   JURNAL_PARITAS=banding-penuh | banding-qty   (opsional JURNAL_PARITAS_DIR, bawaan "lama")
 *
 * Rekaman berisi harga & data operasional: disimpan di apps/stok/.paritas/, TIDAK di-commit.
 */
import fs from 'fs'
import path from 'path'
import { parseEnv } from 'util'
import { describe, it, expect, vi } from 'vitest'
import { SAMPEL, SAMPEL_UKUR } from './sampel'
import { bedaPenuh, bedaQty, kartuTakSeimbang } from '../paritas'

const MODE = process.env.JURNAL_PARITAS
const DIR = path.join(process.cwd(), '.paritas', process.env.JURNAL_PARITAS_DIR || 'lama')

vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }) }))
vi.mock('next/cache', () => ({ unstable_cache: (fn: any) => fn, revalidateTag: () => {}, updateTag: () => {} }))
vi.mock('@suka/auth', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  createSupabaseServerClient: () => ({}),
  getVerifiedUserId: async () => process.env.JURNAL_PARITAS_STAFF_ID,
}))

const json = (x: unknown) => JSON.parse(JSON.stringify(x))
const FIELD_TIMELINE = ['id', 'created_at', 'tipe', 'qty', 'harga_sj_besar'] as const

describe.skipIf(!MODE)('paritas Jurnal Rekonsiliasi', () => {
  // vitest.setup.ts memasang URL & kunci palsu; loadEnvFile tidak menimpa variabel
  // yang sudah ada, jadi nilai .env.local ditimpakan eksplisit.
  if (MODE && fs.existsSync('.env.local')) {
    Object.assign(process.env, parseEnv(fs.readFileSync('.env.local', 'utf8')))
  }

  it('ringkasan semua cabang berjalan dan Rp selisih berupa angka', async () => {
    const { fetchMultiOutletOverview } = await import('@/app/actions/jurnalMutasi')
    const t0 = Date.now()
    const hasil = await fetchMultiOutletOverview()
    console.log(`[paritas] ringkasan-cabang: ${Date.now() - t0} ms, ${hasil.length} outlet`)
    for (const o of hasil) {
      if (!o.last_opname) continue
      expect(Number.isFinite(o.last_opname.total_selisih_rp)).toBe(true)
    }
  }, 5 * 60_000)

  // Mode ukur: hanya catat waktu sampel berat, tanpa pembanding.
  if (MODE === 'ukur') {
    for (const s of SAMPEL_UKUR) {
      it(`ukur ${s.nama}`, async () => {
        const { fetchReconciliationSnapshot } = await import('@/app/actions/jurnalMutasi')
        const t0 = Date.now()
        const snap = await fetchReconciliationSnapshot(s.outletId, s.params)
        console.log(`[ukur] ${s.nama}: ${Date.now() - t0} ms, ${snap.items.length} item, perkiraan ${snap.totals.perkiraan_bahan_count}`)
        expect(snap.items.map(kartuTakSeimbang).filter(Boolean)).toEqual([])
      }, 30 * 60_000)
    }
    return
  }

  for (const s of SAMPEL) {
    it(s.nama, async () => {
      const { fetchReconciliationSnapshot, fetchItemTransactionLedger } = await import('@/app/actions/jurnalMutasi')
      const t0 = Date.now()
      const snap = json(await fetchReconciliationSnapshot(s.outletId, s.params))
      const timeline: Record<string, unknown> = {}
      for (const bahanId of s.timeline ?? []) {
        timeline[bahanId] = json(
          await fetchItemTransactionLedger(s.outletId, bahanId, snap.period.start_date, snap.period.end_date)
        )
      }
      console.log(`[paritas] ${s.nama}: ${Date.now() - t0} ms, ${snap.items.length} item`)
      const hasil = { snap, timeline }
      const berkas = path.join(DIR, `${s.nama}.json`)

      if (MODE === 'rekam') {
        fs.mkdirSync(DIR, { recursive: true })
        fs.writeFileSync(berkas, JSON.stringify(hasil, null, 1))
        return
      }

      const lama = JSON.parse(fs.readFileSync(berkas, 'utf8'))
      if (MODE === 'banding-penuh') {
        expect(bedaPenuh(lama, hasil)).toEqual([])
        return
      }
      // banding-qty
      expect(bedaQty(lama.snap, snap)).toEqual([])
      expect(snap.items.map(kartuTakSeimbang).filter(Boolean)).toEqual([])
      for (const [bahanId, rows] of Object.entries(lama.timeline as Record<string, any[]>)) {
        const pilih = (rs: any[]) => rs.map((r) => Object.fromEntries(FIELD_TIMELINE.map((f) => [f, r[f]])))
        expect(bedaPenuh(pilih(rows), pilih((timeline as any)[bahanId]))).toEqual([])
      }
    }, 15 * 60_000)
  }
})

// Uji paritas sekali-jalan ke produksi (baca saja). Tidak jalan di CI: butuh HERMES_PARITAS=1.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { buatKonteksStok } from '../server/stokSumber'
import { ambilOutlets } from '@/lib/sukaBot/server/sumberData'

const jalan = process.env.HERMES_PARITAS === '1'
describe.skipIf(!jalan)('paritas stok_waste vs get_waste_periode', () => {
  it('November 2026 = Rp 8.994.811 (angka dashboard)', async () => {
    const env = Object.fromEntries(
      readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]),
    )
    const svc = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    const k = buatKonteksStok(svc, await ambilOutlets(svc), '2026-12-04')
    const r = await k.waste({ dari: '2026-11-01', sampai: '2026-11-30', limit: 30 })
    console.log(JSON.stringify({ total: r.total_estimasi_kerugian, laporan: r.total_laporan, menunggu: r.menunggu_persetujuan, gudang: r.top_outlet.find((o) => /GUDANG/i.test(o.outlet)) }))
    expect(r.total_estimasi_kerugian).toBe(8_994_811)
    expect(r.total_laporan).toBe(1404)
  }, 60_000)
})

// Uji paritas sekali-jalan ke produksi (baca saja). Tidak jalan di CI: butuh HERMES_PARITAS=1.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { buatKonteksStok } from '../server/stokSumber'
import { ambilOutlets } from '@/lib/sukaBot/server/sumberData'

const jalan = process.env.HERMES_PARITAS === '1'
describe.skipIf(!jalan)('paritas stok_waste vs get_waste_periode', () => {
  it('total November 2026 = get_waste_periode (sumber halaman Waste & Laba Rugi)', async () => {
    const env = Object.fromEntries(
      readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]),
    )
    const svc = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    const k = buatKonteksStok(svc, await ambilOutlets(svc), '2026-12-04')
    const r = await k.waste({ dari: '2026-11-01', sampai: '2026-11-30', limit: 30 })
    console.log(JSON.stringify({ total: r.total_estimasi_kerugian, laporan: r.total_laporan, menunggu: r.menunggu_persetujuan, gudang: r.top_outlet.find((o) => /GUDANG/i.test(o.outlet)) }))
    const { data, error } = await svc.rpc('get_waste_periode', { p_from: '2026-11-01', p_to: '2026-11-30' })
    if (error) throw error
    const rpc = (data ?? []).reduce((s: number, x: any) => s + Number(x.nilai_waste), 0)
    expect(r.total_estimasi_kerugian).toBe(Math.round(rpc))
  }, 60_000)
})

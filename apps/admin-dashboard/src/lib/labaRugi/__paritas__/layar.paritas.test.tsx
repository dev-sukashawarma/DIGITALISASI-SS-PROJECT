// @ts-nocheck
// Uji paritas sekali-jalan ke produksi (BACA SAJA). Tidak jalan di CI: butuh LABA_RUGI_PARITAS=1
// dan berkas ProfitViewLama.tsx (salinan ProfitView sebelum rumus dipindah, JANGAN di-commit):
//   git show 7a096d7a7:apps/admin-dashboard/src/app/dashboard/owner/profit/ProfitView.tsx //     > src/lib/labaRugi/__paritas__/ProfitViewLama.tsx
//   LABA_RUGI_PARITAS=1 ./node_modules/.bin/vitest run src/lib/labaRugi/__paritas__
// Hapus lagi ProfitViewLama.tsx setelahnya (ia ikut ter-build kalau tertinggal di src/).
// Hasil 2026-12-04: 11/11 identik (Agu–Des, Global/Internal/Mitra, 5 kasus satu outlet).
//
// Layar lama dan layar baru dirender dengan data produksi yang SAMA (dimuat lewat
// muatInputLabaRugiServer), lalu semua props modal & ekspor yang berisi angka hasil
// hitungan dibandingkan. Sekaligus: ringkasan hitungLabaRugi (yang dipakai alat MCP)
// dibandingkan dengan angka yang diterima modal ekspor layar lama.
import { describe, it, expect, vi, beforeAll } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import React from 'react'
import { render, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const ctx = vi.hoisted(() => ({ data: null as any, filter: null as any, captured: {} as Record<string, any> }))

vi.mock('@/components/NetProfitBreakdownModal', () => ({ NetProfitBreakdownModal: (p: any) => { ctx.captured.net = p; return null } }))
vi.mock('@/components/profit/GrossSalesBreakdownModal', () => ({ GrossSalesBreakdownModal: (p: any) => { ctx.captured.sales = p; return null } }))
vi.mock('@/components/profit/CogsWasteBreakdownModal', () => ({ CogsWasteBreakdownModal: (p: any) => { ctx.captured.cogs = p; return null } }))
vi.mock('@/components/profit/OpexBreakdownModal', () => ({ OpexBreakdownModal: (p: any) => { ctx.captured.opex = p; return null } }))
vi.mock('@/components/profit/DownloadProfitDataModal', () => ({ DownloadProfitDataModal: (p: any) => { ctx.captured.download = p; return null } }))
vi.mock('@/components/BiayaRabPanel', () => ({ BiayaRabPanel: () => null }))
vi.mock('@/components/PeriodFilter', () => ({ PeriodFilter: () => null }))
vi.mock('@/lib/supabase', () => {
  const ch: any = { on: () => ch, subscribe: () => ch }
  return { createClient: () => ({ channel: () => ch, removeChannel: () => {} }) }
})
vi.mock('@/hooks/useScopedFilter', () => ({
  useScopedFilter: () => ({ filter: ctx.filter, setFilter: () => {}, lockedOutletId: null }),
}))
vi.mock('@/hooks/useOutlets', () => ({ useOutlets: () => ({ data: ctx.data.rawOutlets }) }))
vi.mock('@/hooks/useMitraInvestments', () => ({ useMitraInvestments: () => ({ investments: ctx.data.mitraInvestments, loading: false, error: null }) }))
vi.mock('@/hooks/useSalesDaily', () => ({
  // Sama dengan hook asli: nama outlet diisi dari daftar outlet pemanggil (bila ada).
  useSalesDaily: (_f: any, outlets?: { id: string; name: string }[]) => {
    const base = ctx.data.salesRows
    if (!outlets || outlets.length === 0) return { rows: base, loading: false, error: null }
    const nama = new Map(outlets.map((o) => [o.id, o.name]))
    return { rows: base.map((r: any) => ({ ...r, outlet_name: nama.get(r.outlet_id) ?? 'Outlet Tidak Dikenal' })), loading: false, error: null }
  },
}))
vi.mock('@/hooks/useExpenses', () => ({ useExpenses: () => ({ rows: ctx.data.expenseRows, loading: false, error: null }) }))
vi.mock('@/hooks/useHpp', () => ({ useHpp: () => ({ rows: ctx.data.hppRows, loading: false, error: null }) }))
vi.mock('@/hooks/useWaste', () => ({ useWaste: () => ({ rows: ctx.data.wasteRows, loading: false, error: null }) }))
vi.mock('@/hooks/useTikTokSettlement', () => ({ useTikTokSettlement: () => ({ settlements: {} }) }))
vi.mock('@/hooks/useHRPayroll', () => ({ useHRPayroll: () => ({ data: ctx.data.hrPayroll, isLoading: false }) }))
vi.mock('@/hooks/usePendapatanLain', () => ({ usePendapatanLain: (_f: any, enabled: boolean) => ({ data: enabled ? ctx.data.pendapatanLain : undefined }) }))
vi.mock('@/app/actions/prorataAuxiliary', () => ({ getProrataAuxiliaryDataAction: async () => ctx.data.auxData }))

const jalan = process.env.LABA_RUGI_PARITAS === '1' && existsSync('src/lib/labaRugi/__paritas__/ProfitViewLama.tsx')

const PERIODE: Array<[string, string]> = [
  ['2026-08-01', '2026-08-31'],
  ['2026-09-01', '2026-09-30'],
  ['2026-10-01', '2026-10-31'],
  ['2026-11-01', '2026-11-30'],
  ['2026-11-10', '2026-11-20'],
  ['2026-12-01', '2026-12-04'],
]
const SCOPE = ['all', 'internal', 'mitra'] as const

// Buang fungsi & elemen React supaya props bisa dibandingkan sebagai data.
const bersih = (v: any) => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'function' ? undefined : x && x.$$typeof ? '<el>' : x)))

describe.skipIf(!jalan)('paritas layar Laba Rugi lama vs baru (+ alat MCP)', () => {
  let svc: any, muat: any, hitung: any, Lama: any, Baru: any
  beforeAll(async () => {
    const env = Object.fromEntries(
      readFileSync('.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]),
    )
    for (const [k, v] of Object.entries(env)) process.env[k] = v as string
    const { createClient } = await vi.importActual<any>('@supabase/supabase-js')
    svc = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    muat = (await import('../muatServer')).muatInputLabaRugiServer
    hitung = (await import('../hitung')).hitungLabaRugi
    // Jalur tak-literal + @vite-ignore: berkas ini sengaja tidak ada di repo (CI cukup melewati tes).
    const jalurLama = path.resolve('src/lib/labaRugi/__paritas__/ProfitViewLama.tsx')
    Lama = (await import(/* @vite-ignore */ jalurLama)).default
    Baru = (await import('@/app/dashboard/owner/profit/ProfitView')).default
  }, 120_000)

  const renderDan = (View: any, scope: string) => {
    ctx.captured = {}
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
    qc.setQueryData(['prorata-auxiliary-data', ctx.filter.from, ctx.filter.to], ctx.data.auxData)
    render(<QueryClientProvider client={qc}><View scope={scope} /></QueryClientProvider>)
    const hasil = bersih(ctx.captured)
    cleanup()
    return hasil
  }

  for (const [from, to] of PERIODE) {
    it(`${from} s/d ${to}`, async () => {
      ctx.filter = { from, to, outletId: 'all', source: 'all' }
      // pendapatanLain dimuat dengan scope 'all' (scope mitra tak memakainya).
      ctx.data = await muat(svc, { scope: 'all', filter: { from, to, outletId: 'all' } })
      const ringkas: Record<string, any> = {}
      for (const scope of SCOPE) {
        const lama = renderDan(Lama, scope)
        const baru = renderDan(Baru, scope)
        expect(Object.keys(lama).sort()).toEqual(['cogs', 'download', 'net', 'opex', 'sales'])
        expect(baru).toEqual(lama)

        // Alat MCP memakai hitungLabaRugi langsung — harus sama dengan angka layar lama.
        const h = hitung({ ...ctx.data, scope, filter: { from, to, outletId: 'all' } })
        const s = lama.download.currentData.summaryData
        const dariAlat = Object.fromEntries(
          Object.keys(s).map((k) => [k, k === 'potonganFeeManajemenPusat' ? h.hoFeeOffset.appliedDeduction : h[k]]),
        )
        expect(bersih(dariAlat)).toEqual(s)
        expect(bersih(h.outletBreakdown)).toEqual(lama.download.currentData.outletBreakdown)
        ringkas[scope] = { omzet: Math.round(s.actualGrossSales), laba: Math.round(s.displayLaba), outlet: lama.download.currentData.outletBreakdown.length }
      }
      console.log(JSON.stringify({ periode: `${from}..${to}`, ...ringkas }))
    }, 600_000)
  }
  // Filter satu outlet (closing per outlet internal Oktober, mitra BEP, bulan berjalan).
  const SATU_OUTLET: Array<[string, string, 'all' | 'internal' | 'mitra', RegExp]> = [
    ['2026-10-01', '2026-10-31', 'internal', /EMPANG/i],
    ['2026-10-01', '2026-10-31', 'mitra', /CIBUBUR/i],
    ['2026-11-01', '2026-11-30', 'mitra', /CIBUBUR/i],
    ['2026-11-01', '2026-11-30', 'internal', /BNR/i],
    ['2026-12-01', '2026-12-04', 'mitra', /CILEUNGSI/i],
  ]
  for (const [from, to, scope, pola] of SATU_OUTLET) {
    it(`${from} s/d ${to} ${scope} ${pola}`, async () => {
      const semua = await muat(svc, { scope: 'all', filter: { from, to, outletId: 'all' } })
      const o = semua.rawOutlets.find((x: any) => pola.test(x.name))
      expect(o).toBeTruthy()
      ctx.filter = { from, to, outletId: o.id, source: 'all' }
      ctx.data = await muat(svc, { scope, filter: { from, to, outletId: o.id } })
      const lama = renderDan(Lama, scope)
      const baru = renderDan(Baru, scope)
      expect(baru).toEqual(lama)
      const h = hitung({ ...ctx.data, scope, filter: { from, to, outletId: o.id } })
      const s = lama.download.currentData.summaryData
      expect(bersih(Object.fromEntries(Object.keys(s).map((k) => [k, k === 'potonganFeeManajemenPusat' ? h.hoFeeOffset.appliedDeduction : h[k]])))).toEqual(s)
      console.log(JSON.stringify({ periode: `${from}..${to}`, scope, outlet: o.name, omzet: Math.round(s.actualGrossSales), laba: Math.round(s.displayLaba) }))
    }, 600_000)
  }
})

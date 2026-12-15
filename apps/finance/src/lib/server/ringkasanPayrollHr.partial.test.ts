import { describe, it, expect } from 'vitest'
import { hitungRingkasanPayrollHr, type OutletOperationalInfo } from './ringkasanPayrollHr'

function buatSupabaseMock(params: {
  outlets: any[]
  payrollByMonth: Record<string, any[]>
  activeStaff?: any[]
  assignments?: any[]
  orders?: any[]
  attendance?: any[]
  dailyBonusByMonthOutlet?: Record<string, any[]>
  /** Simulasikan RPC multi gagal (mis. migration belum ter-apply) → kode wajib kembali per outlet. */
  multiGagal?: boolean
  /** Penampung nama RPC yang dipanggil, untuk asersi jalur. */
  rpcCalls?: string[]
}) {
  const makeBuilder = (table: string) => {
    const filters: { type: string; col?: string; val?: any }[] = []
    const builder: any = {
      select: () => builder,
      eq: (col: string, val: any) => { filters.push({ type: 'eq', col, val }); return builder },
      in: (col: string, val: any[]) => { filters.push({ type: 'in', col, val }); return builder },
      gte: (col: string, val: any) => { filters.push({ type: 'gte', col, val }); return builder },
      lte: (col: string, val: any) => { filters.push({ type: 'lte', col, val }); return builder },
      order: () => builder,
      limit: () => builder,
      range: () => Promise.resolve(resolveQuery()),
      maybeSingle: () => Promise.resolve({ data: resolveQuery().data[0] ?? null, error: null }),
      then: (onFulfilled: any, onRejected: any) => Promise.resolve(resolveQuery()).then(onFulfilled, onRejected),
    }

    function resolveQuery(): { data: any[]; error: null } {
      if (table === 'outlets') return { data: params.outlets, error: null }
      if (table === 'staff_outlets') return { data: params.assignments ?? [], error: null }
      if (table === 'outlet_staff') return { data: params.activeStaff ?? [], error: null }
      if (table === 'attendance_logs') return { data: [], error: null }
      if (table === 'payroll_records') {
        const yEq = filters.find(f => f.type === 'eq' && f.col === 'period_year')?.val
        const mEq = filters.find(f => f.type === 'eq' && f.col === 'period_month')?.val
        if (yEq && mEq) {
          return { data: params.payrollByMonth[`${yEq}-${mEq}`] ?? [], error: null }
        }
        return { data: Object.values(params.payrollByMonth).flat(), error: null }
      }
      if (table === 'orders') {
        let rows = params.orders ?? []
        for (const f of filters) {
          if (f.type === 'eq' && f.col === 'outlet_id') rows = rows.filter(r => r.outlet_id === f.val)
          if (f.type === 'gte' && f.col === 'created_at') rows = rows.filter(r => r.created_at >= f.val)
          if (f.type === 'lte' && f.col === 'created_at') rows = rows.filter(r => r.created_at <= f.val)
        }
        return { data: rows, error: null }
      }
      if (table === 'attendance') {
        let rows = params.attendance ?? []
        for (const f of filters) {
          if (f.type === 'eq' && f.col === 'outlet_id') rows = rows.filter(r => r.outlet_id === f.val)
          if (f.type === 'gte' && f.col === 'ts_server') rows = rows.filter(r => r.ts_server >= f.val)
          if (f.type === 'lte' && f.col === 'ts_server') rows = rows.filter(r => r.ts_server <= f.val)
        }
        return { data: rows, error: null }
      }
      return { data: [], error: null }
    }
    return builder
  }

  return {
    from: (table: string) => makeBuilder(table),
    rpc: async (fn: string, args: any) => {
      params.rpcCalls?.push(fn)
      if (fn === 'get_daily_outlet_bonus_detail_multi') {
        if (params.multiGagal) return { data: null, error: { message: 'Could not find the function', code: 'PGRST202' } }
        const rows = (args.p_outlet_ids as string[]).flatMap(
          oid => params.dailyBonusByMonthOutlet?.[`${args.p_year}-${args.p_month}-${oid}`] ?? []
        )
        return { data: rows, error: null }
      }
      if (fn === 'get_daily_outlet_bonus_detail') {
        const key = `${args.p_year}-${args.p_month}-${args.p_outlet_id}`
        return { data: params.dailyBonusByMonthOutlet?.[key] ?? [], error: null }
      }
      return { data: [], error: null }
    },
  }
}

describe('Perhitungan Gaji Outlet Parsial & Kru Mutasi', () => {
  it('menghitung rasio kehadiran kru retail F&B proporsional 26 hari kerja', () => {
    const gapok = 2000000
    const uangMakanHarian = 15000
    const hariHadir = 4

    const gapokProrata = Math.round((Math.min(1, hariHadir / 26)) * gapok)
    const uangMakan = hariHadir * uangMakanHarian
    const totalGaji = gapokProrata + uangMakan

    expect(gapokProrata).toBe(307692)
    expect(uangMakan).toBe(60000)
    expect(totalGaji).toBe(367692)
  })

  it('melakukan fair split untuk kru mutasi antar cabang (contoh Ciseeng 11 hari dan Pamulang 15 hari)', () => {
    const gapok = 2600000
    const hariCiseeng = 11
    const hariPamulang = 15

    const rasioCiseeng = Math.min(1, hariCiseeng / 26)
    const rasioPamulang = Math.min(1, hariPamulang / 26)

    const bebanCiseeng = Math.round(gapok * rasioCiseeng)
    const bebanPamulang = Math.round(gapok * rasioPamulang)

    expect(bebanCiseeng).toBe(1100000)
    expect(bebanPamulang).toBe(1500000)
    expect(bebanCiseeng + bebanPamulang).toBe(gapok)
  })

  it('mengalokasikan beban manajer proporsional hari kalender operasional toko', () => {
    const gajiUtuhManajer = 4500000
    const jumlahCabangBinaan = 5
    const alokasiNormal = gajiUtuhManajer / jumlahCabangBinaan // 900.000

    // Paledang beroperasi 6 hari dari 31 hari kalender
    const hariKalenderPaledang = 6
    const totalHariKalender = 31
    const rasioKalender = hariKalenderPaledang / totalHariKalender

    const alokasiPaledang = Math.round(alokasiNormal * rasioKalender)
    expect(alokasiPaledang).toBe(174194) // jauh lebih adil daripada Rp 900.000 utuh
  })

  it('menerapkan smart filter overlap: beban Rp 0 jika filter berada di luar periode buka toko', () => {
    const opInfo: OutletOperationalInfo = {
      isPartial: true,
      activeDays: 5,
      totalMonthDays: 31,
      operationalCalendarDays: 6,
      calendarRatio: 6 / 31,
      firstDate: '2026-10-26',
      lastDate: '2026-10-31',
      note: 'Mulai beroperasi 26 Okt'
    }

    // Filter sebelum toko buka (1 - 15 Okt)
    const fStart = '2026-10-01'
    const fEnd = '2026-10-15'
    const overlapStart = fStart > opInfo.firstDate! ? fStart : opInfo.firstDate!
    const overlapEnd = fEnd < opInfo.lastDate! ? fEnd : opInfo.lastDate!

    const isOverlap = overlapStart <= overlapEnd
    expect(isOverlap).toBe(false) // tidak ada overlap, beban = Rp 0
  })

  it('menerapkan smart filter overlap: menghitung proporsi hari buka jika filter mencakup tanggal buka', () => {
    const opInfo: OutletOperationalInfo = {
      isPartial: true,
      activeDays: 5,
      totalMonthDays: 31,
      operationalCalendarDays: 6,
      calendarRatio: 6 / 31,
      firstDate: '2026-10-26',
      lastDate: '2026-10-31'
    }

    // Filter 1 - 30 Okt (mencakup 26 s/d 30 Okt = 5 hari)
    const fStart = '2026-10-01'
    const fEnd = '2026-10-30'
    const overlapStart = fStart > opInfo.firstDate! ? fStart : opInfo.firstDate!
    const overlapEnd = fEnd < opInfo.lastDate! ? fEnd : opInfo.lastDate!

    expect(overlapStart).toBe('2026-10-26')
    expect(overlapEnd).toBe('2026-10-30')

    const overlapDays = Math.round((new Date(overlapEnd).getTime() - new Date(overlapStart).getTime()) / (1000 * 60 * 60 * 24)) + 1
    expect(overlapDays).toBe(5)

    const overlapRatio = overlapDays / opInfo.operationalCalendarDays!
    expect(overlapRatio).toBeCloseTo(5 / 6, 4)
  })

  it('tidak menandai toko normal sebagai toko buka terlambat (mencegah false positive)', () => {
    const primaryPeriod = { month: 10, year: 2026 }
    const periodMonthStart = '2026-10-01'
    const createdStr = '2026-06-09' // toko lama

    // Kasus 1: toko normal dengan aktivitas tgl 1
    const firstDateNormal = '2026-10-01'
    const isNewlyCreated1 = Boolean(createdStr && createdStr >= periodMonthStart)
    const isLateStart1 = firstDateNormal > periodMonthStart && (isNewlyCreated1 || firstDateNormal >= `${primaryPeriod.year}-10-07`)
    expect(isLateStart1).toBe(false)

    // Kasus 2: toko normal yang rekap POS pertama tgl 3
    const firstDateDay3 = '2026-10-03'
    const isLateStart2 = firstDateDay3 > periodMonthStart && (isNewlyCreated1 || firstDateDay3 >= `${primaryPeriod.year}-10-07`)
    expect(isLateStart2).toBe(false) // tidak false positive

    // Kasus 3: Paledang baru buka tgl 26
    const firstDatePaledang = '2026-10-26'
    const isLateStart3 = firstDatePaledang > periodMonthStart && (isNewlyCreated1 || firstDatePaledang >= `${primaryPeriod.year}-10-07`)
    expect(isLateStart3).toBe(true) // benar terdeteksi parsial
  })

  it('memisahkan baseline kontrak utuh 1 bulan (Card 1) vs beban riil operasional (Card 2)', () => {
    const crewItems = [
      { fullBasic: 2000000, allocatedBasic: 461538, fullRoutine: 2000000, allocatedRoutine: 461538 },
      { fullBasic: 2000000, allocatedBasic: 461538, fullRoutine: 2000000, allocatedRoutine: 461538 },
    ]

    const fullCrewBasicSalary = crewItems.reduce((s, c) => s + c.fullBasic, 0)
    const crewBasicSalary = crewItems.reduce((s, c) => s + c.allocatedBasic, 0)

    expect(fullCrewBasicSalary).toBe(4000000)
    expect(crewBasicSalary).toBe(923076)
    expect(fullCrewBasicSalary).toBeGreaterThan(crewBasicSalary)
  })

  it('menjaga baseline 1/N manajer & cabang nonaktif tetap invarian pada sub-rentang tanggal di bulan yang sama ([BUG-3])', async () => {
    const sb = buatSupabaseMock({
      outlets: [
        { id: 'empang', name: 'EMPANG', slug: 'empang', type: 'internal', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
        { id: 'ciseeng', name: 'CISEENG', slug: 'ciseeng', type: 'mitra', is_active: false, status: 'inactive', created_at: '2026-05-01T00:00:00Z' },
      ],
      payrollByMonth: {
        '2026-10': [
          {
            id: 'slip-emp', period_month: 10, period_year: 2026, outlet_id: 'empang',
            basic_salary: 2_600_000, allowance_meal: 390_000, allowance_presence: 390_000, bonus: 0, deductions: 0, total_salary: 2_990_000, status: 'finalized',
            staff_id: 's-emp', outlet_staff: { id: 's-emp', name: 'Kru Empang', role: 'crew', outlet_id: 'empang' },
          },
          {
            id: 'slip-rm', period_month: 10, period_year: 2026, outlet_id: 'empang',
            basic_salary: 4_000_000, allowance_meal: 0, allowance_presence: 0, bonus: 800_000, deductions: 0, total_salary: 4_800_000, status: 'finalized',
            staff_id: 's-rm', outlet_staff: { id: 's-rm', name: 'RM Utama', role: 'regional_manager', outlet_id: 'empang' },
          },
        ],
      },
      orders: [
        { outlet_id: 'ciseeng', status: 'completed', created_at: '2026-10-05T10:00:00+07:00' },
        { outlet_id: 'empang', status: 'completed', created_at: '2026-10-05T10:00:00+07:00' },
      ],
      attendance: [
        { outlet_staff_id: 's-emp', outlet_id: 'empang', type: 'in', ts_server: '2026-10-01T08:00:00+07:00' },
        { outlet_staff_id: 's-cis', outlet_id: 'ciseeng', type: 'in', ts_server: '2026-10-01T08:00:00+07:00' },
        { outlet_staff_id: 's-cis', outlet_id: 'ciseeng', type: 'in', ts_server: '2026-10-11T08:00:00+07:00' },
      ],
      dailyBonusByMonthOutlet: {},
    })

    const fullMonth = await hitungRingkasanPayrollHr({ from: '2026-10-01', to: '2026-10-31', outletId: 'empang' }, sb)
    const lateSubRange = await hitungRingkasanPayrollHr({ from: '2026-10-20', to: '2026-10-31', outletId: 'empang' }, sb)

    // Alokasi RM ke Empang mengikuti timeline harian (1-11 Okt 2 outlet = 709.677, 12-31 Okt 1 outlet = 2.580.645 -> 3.290.323)
    // dan tetap invarian pada 1-31 Okt maupun sub-rentang 20-31 Okt!
    expect(fullMonth.managerRoutineAllocation).toBe(3_290_323)
    expect(lateSubRange.managerRoutineAllocation).toBe(3_290_323)
    // Dan pagi hari tanpa order (0 pcs): bonus RM = Rp 0, tidak bocor Rp 800.000 dari slip bulanan ([BUG-6])!
    expect(lateSubRange.managerBonusAllocation).toBe(0)
  })

  it('mendekomposisi rentang lintas bulan menjadi periodBreakdown tanpa menduplikasi staffDetails & tanpa menggandakan kolom allowance_meal/presence ([BUG-1, BUG-9])', async () => {
    const sb = buatSupabaseMock({
      outlets: [
        { id: 'empang', name: 'EMPANG', slug: 'empang', type: 'internal', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
      ],
      payrollByMonth: {
        '2026-09': [],
        '2026-9': [
          {
            id: 'slip-sep', period_month: 9, period_year: 2026, outlet_id: 'empang',
            basic_salary: 2_600_000, allowance_meal: 390_000, allowance_presence: 390_000, bonus: 0, deductions: 0, total_salary: 2_990_000, status: 'finalized',
            staff_id: 's-emp', outlet_staff: { id: 's-emp', name: 'Kru Empang', role: 'crew', outlet_id: 'empang' },
          },
        ],
        '2026-10': [
          {
            id: 'slip-oct', period_month: 10, period_year: 2026, outlet_id: 'empang',
            basic_salary: 2_600_000, allowance_meal: 390_000, allowance_presence: 390_000, bonus: 0, deductions: 0, total_salary: 2_990_000, status: 'finalized',
            staff_id: 's-emp', outlet_staff: { id: 's-emp', name: 'Kru Empang', role: 'crew', outlet_id: 'empang' },
          },
        ],
      },
      orders: [
        { outlet_id: 'empang', status: 'completed', created_at: '2026-09-01T10:00:00+07:00' },
        { outlet_id: 'empang', status: 'completed', created_at: '2026-10-01T10:00:00+07:00' },
      ],
      attendance: [
        { outlet_staff_id: 's-emp', outlet_id: 'empang', type: 'in', ts_server: '2026-09-01T08:00:00+07:00' },
        { outlet_staff_id: 's-emp', outlet_id: 'empang', type: 'in', ts_server: '2026-10-01T08:00:00+07:00' },
      ],
      dailyBonusByMonthOutlet: {
        '2026-9-empang': [
          { bonus_date: '2026-09-28', outlet_id: 'empang', outlet_name: 'EMPANG', total_pcs: 100, pool_amount: 10_000, crew_count: 1, bonus_per_crew: 10_000, crew_list: [{ crew_id: 's-emp', crew_name: 'Kru Empang', role: 'crew' }] },
        ],
        '2026-10-empang': [
          { bonus_date: '2026-10-10', outlet_id: 'empang', outlet_name: 'EMPANG', total_pcs: 200, pool_amount: 20_000, crew_count: 1, bonus_per_crew: 20_000, crew_list: [{ crew_id: 's-emp', crew_name: 'Kru Empang', role: 'crew' }] },
        ],
      },
    })

    const res = await hitungRingkasanPayrollHr({ from: '2026-09-25', to: '2026-10-25', outletId: 'ALL_OUTLETS' }, sb)
    expect(res.periodBreakdown).toHaveLength(2)
    // Baseline 1 bulan TIDAK tergandakan 2x; staffDetails tetap 1 kru unik (tidak memicu React duplicate key)
    expect(res.crewCount).toBe(1)
    expect(res.staffDetails?.filter(s => !s.isManagerAllocation)).toHaveLength(1)
    expect(res.basicSalary).toBe(2_600_000)
    expect(res.allowances).toBe(390_000)
    // Bonus dijumlahkan akurat lintas bulan (10.000 Sep + 20.000 Okt)
    expect(res.crewBonus).toBe(30_000)
  })

  it('bonus harian semua outlet diambil lewat SATU RPC multi; bila gagal jatuh ke per outlet dengan hasil sama', async () => {
    const buat = (multiGagal: boolean, rpcCalls: string[]) => buatSupabaseMock({
      outlets: [
        { id: 'empang', name: 'EMPANG', slug: 'empang', type: 'internal', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
        { id: 'ciseeng', name: 'CISEENG', slug: 'ciseeng', type: 'internal', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
      ],
      payrollByMonth: {
        '2026-10': [
          {
            id: 'slip-emp', period_month: 10, period_year: 2026, outlet_id: 'empang',
            basic_salary: 2_600_000, allowance_meal: 0, allowance_presence: 0, bonus: 0, deductions: 0, total_salary: 2_600_000, status: 'finalized',
            staff_id: 's-emp', outlet_staff: { id: 's-emp', name: 'Kru Empang', role: 'crew', outlet_id: 'empang' },
          },
          {
            id: 'slip-cis', period_month: 10, period_year: 2026, outlet_id: 'ciseeng',
            basic_salary: 2_600_000, allowance_meal: 0, allowance_presence: 0, bonus: 0, deductions: 0, total_salary: 2_600_000, status: 'finalized',
            staff_id: 's-cis', outlet_staff: { id: 's-cis', name: 'Kru Ciseeng', role: 'crew', outlet_id: 'ciseeng' },
          },
        ],
      },
      orders: [
        { outlet_id: 'empang', status: 'completed', created_at: '2026-10-01T10:00:00+07:00' },
        { outlet_id: 'ciseeng', status: 'completed', created_at: '2026-10-01T10:00:00+07:00' },
      ],
      attendance: [
        { outlet_staff_id: 's-emp', outlet_id: 'empang', type: 'in', ts_server: '2026-10-01T08:00:00+07:00' },
        { outlet_staff_id: 's-cis', outlet_id: 'ciseeng', type: 'in', ts_server: '2026-10-01T08:00:00+07:00' },
      ],
      dailyBonusByMonthOutlet: {
        '2026-10-empang': [
          { bonus_date: '2026-10-01', outlet_id: 'empang', outlet_name: 'EMPANG', total_pcs: 200, pool_amount: 20_000, crew_count: 1, bonus_per_crew: 20_000, crew_list: [{ crew_id: 's-emp', crew_name: 'Kru Empang', role: 'crew' }] },
        ],
        '2026-10-ciseeng': [
          { bonus_date: '2026-10-01', outlet_id: 'ciseeng', outlet_name: 'CISEENG', total_pcs: 70, pool_amount: 7_000, crew_count: 1, bonus_per_crew: 7_000, crew_list: [{ crew_id: 's-cis', crew_name: 'Kru Ciseeng', role: 'crew' }] },
        ],
      },
      multiGagal,
      rpcCalls,
    })

    const panggilanMulti: string[] = []
    const viaMulti = await hitungRingkasanPayrollHr({ from: '2026-10-01', to: '2026-10-31', outletId: 'ALL_OUTLETS' }, buat(false, panggilanMulti))
    expect(panggilanMulti.filter(n => n === 'get_daily_outlet_bonus_detail_multi')).toHaveLength(1)
    expect(panggilanMulti).not.toContain('get_daily_outlet_bonus_detail')
    expect(viaMulti.crewBonus).toBe(27_000)

    const panggilanCadangan: string[] = []
    const viaCadangan = await hitungRingkasanPayrollHr({ from: '2026-10-01', to: '2026-10-31', outletId: 'ALL_OUTLETS' }, buat(true, panggilanCadangan))
    expect(panggilanCadangan.filter(n => n === 'get_daily_outlet_bonus_detail')).toHaveLength(2)
    expect(viaCadangan.crewBonus).toBe(viaMulti.crewBonus)
    expect(viaCadangan.totalSalary).toBe(viaMulti.totalSalary)
  })

  it('tetap menghitung Gaji & Bonus HR Payroll untuk Pondok Aren dan Paledang pada Oktober 2026 (hanya pengeluaran non-HR yang dinolkan)', async () => {
    const PONDOK_AREN = '48b980da-5a42-4a9b-a952-86ab5db6666a'
    const PALEDANG = '550e8400-e29b-41d4-a716-446655440003'
    const CISEENG = '0ddba13b-fa0e-4bc7-819b-57fe1ec7bf9b'

    const sb = buatSupabaseMock({
      outlets: [
        { id: CISEENG, name: 'MITRA CISEENG', slug: 'mitra-ciseeng', type: 'mitra', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
        { id: PONDOK_AREN, name: 'MITRA PONDOK AREN', slug: 'mitra-pondok-aren', type: 'mitra', is_active: true, status: 'active', created_at: '2026-10-01T00:00:00Z' },
        { id: PALEDANG, name: 'MITRA PALEDANG', slug: 'paledang-bogor', type: 'mitra', is_active: true, status: 'active', created_at: '2026-10-01T00:00:00Z' },
      ],
      payrollByMonth: {
        '2026-10': [
          {
            id: 'rm-oct', period_month: 10, period_year: 2026, outlet_id: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
            basic_salary: 3_000_000, allowance_meal: 0, allowance_presence: 0, bonus: 0, deductions: 0, total_salary: 3_000_000, status: 'finalized',
            staff_id: 's-rm', outlet_staff: { id: 's-rm', name: 'RM Indra', role: 'regional_manager', outlet_id: 'ffffffff-ffff-ffff-ffff-ffffffffffff' },
          },
          {
            id: 'crew-cis-oct', period_month: 10, period_year: 2026, outlet_id: CISEENG,
            basic_salary: 2_600_000, allowance_meal: 0, allowance_presence: 0, bonus: 0, deductions: 0, total_salary: 2_600_000, status: 'finalized',
            staff_id: 's-cis', outlet_staff: { id: 's-cis', name: 'Kru Ciseeng', role: 'crew', outlet_id: CISEENG },
          },
          {
            id: 'crew-pa-oct', period_month: 10, period_year: 2026, outlet_id: PONDOK_AREN,
            basic_salary: 2_600_000, allowance_meal: 0, allowance_presence: 0, bonus: 0, deductions: 0, total_salary: 2_600_000, status: 'finalized',
            staff_id: 's-pa', outlet_staff: { id: 's-pa', name: 'Kru Pondok Aren', role: 'crew', outlet_id: PONDOK_AREN },
          },
          {
            id: 'crew-pal-oct', period_month: 10, period_year: 2026, outlet_id: PALEDANG,
            basic_salary: 2_600_000, allowance_meal: 0, allowance_presence: 0, bonus: 0, deductions: 0, total_salary: 2_600_000, status: 'finalized',
            staff_id: 's-pal', outlet_staff: { id: 's-pal', name: 'Kru Paledang', role: 'crew', outlet_id: PALEDANG },
          },
        ],
        '2026-11': [
          {
            id: 'rm-nov', period_month: 11, period_year: 2026, outlet_id: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
            basic_salary: 3_000_000, allowance_meal: 0, allowance_presence: 0, bonus: 0, deductions: 0, total_salary: 3_000_000, status: 'finalized',
            staff_id: 's-rm', outlet_staff: { id: 's-rm', name: 'RM Indra', role: 'regional_manager', outlet_id: 'ffffffff-ffff-ffff-ffff-ffffffffffff' },
          },
          {
            id: 'crew-pa-nov', period_month: 11, period_year: 2026, outlet_id: PONDOK_AREN,
            basic_salary: 2_600_000, allowance_meal: 0, allowance_presence: 0, bonus: 0, deductions: 0, total_salary: 2_600_000, status: 'finalized',
            staff_id: 's-pa', outlet_staff: { id: 's-pa', name: 'Kru Pondok Aren', role: 'crew', outlet_id: PONDOK_AREN },
          },
        ],
      },
      orders: [
        { outlet_id: CISEENG, status: 'completed', created_at: '2026-10-01T10:00:00+07:00' },
        { outlet_id: PONDOK_AREN, status: 'completed', created_at: '2026-10-01T10:00:00+07:00' },
        { outlet_id: PALEDANG, status: 'completed', created_at: '2026-10-01T10:00:00+07:00' },
        { outlet_id: CISEENG, status: 'completed', created_at: '2026-11-01T10:00:00+07:00' },
        { outlet_id: PONDOK_AREN, status: 'completed', created_at: '2026-11-01T10:00:00+07:00' },
        { outlet_id: PALEDANG, status: 'completed', created_at: '2026-11-01T10:00:00+07:00' },
      ],
      dailyBonusByMonthOutlet: {
        [`2026-10-${PONDOK_AREN}`]: [
          { bonus_date: '2026-10-15', outlet_id: PONDOK_AREN, outlet_name: 'MITRA PONDOK AREN', total_pcs: 100, pool_amount: 10_000, crew_count: 1, bonus_per_crew: 10_000, crew_list: [{ crew_id: 's-pa', crew_name: 'Kru Pondok Aren', role: 'crew' }] },
        ],
        [`2026-10-${PALEDANG}`]: [
          { bonus_date: '2026-10-28', outlet_id: PALEDANG, outlet_name: 'MITRA PALEDANG', total_pcs: 100, pool_amount: 10_000, crew_count: 1, bonus_per_crew: 10_000, crew_list: [{ crew_id: 's-pal', crew_name: 'Kru Paledang', role: 'crew' }] },
        ],
      },
    })

    // 1. Oktober 2026 (Opsi 2C — Timeline Harian):
    //    - 1–14 Okt (14 hr): hanya Ciseeng aktif (1 outlet) -> 14/31 * 3jt = 1.354.838,71
    //    - 15–27 Okt (13 hr): Ciseeng + Pondok Aren (2 outlet) -> 13/31 * 3jt / 2 = 629.032,26 per outlet
    //    - 28–31 Okt (4 hr): Ciseeng + Pondok Aren + Paledang (3 outlet) -> 4/31 * 3jt / 3 = 129.032,26 per outlet
    const paOct = await hitungRingkasanPayrollHr({ from: '2026-10-01', to: '2026-10-31', outletId: PONDOK_AREN }, sb)
    const palOct = await hitungRingkasanPayrollHr({ from: '2026-10-01', to: '2026-10-31', outletId: PALEDANG }, sb)
    expect(paOct.crewBonus).toBe(10_000)
    expect(paOct.managerRoutineAllocation).toBe(758_065) // 629.032,26 + 129.032,26
    expect(paOct.managerBonusAllocation).toBe(5_000)
    expect(paOct.totalSalary).toBe(2_473_065) // kru 17/26 * 2.600.000 (1.700.000) + 10.000 + 758.065 + 5.000
    expect(palOct.crewBonus).toBe(10_000)
    expect(palOct.managerRoutineAllocation).toBe(129_032) // 4/31 * 3jt / 3
    expect(palOct.managerBonusAllocation).toBe(5_000)
    expect(palOct.totalSalary).toBe(544_032) // kru 4/26 * 2.600.000 (400.000) + 10.000 + 129.032 + 5.000

    // 2. Oktober 2026: Ciseeng menanggung porsi hari aktifnya secara timeline harian, total RM = 100% (Rp 3.000.000, selisih Rp 0)
    const cisOct = await hitungRingkasanPayrollHr({ from: '2026-10-01', to: '2026-10-31', outletId: CISEENG }, sb)
    expect(cisOct.managerRoutineAllocation).toBe(2_112_903)
    expect(cisOct.totalSalary).toBe(4_712_903)

    const allOct = await hitungRingkasanPayrollHr({ from: '2026-10-01', to: '2026-10-31', outletId: 'ALL_OUTLETS' }, sb)
    expect(allOct.managerRoutineAllocation).toBe(3_000_000) // 100% gaji RM terbebankan (Rp 0 hilang)
    expect(allOct.totalSalary).toBe(7_730_000)

    // 3. November 2026: tetap normal
    const paNov = await hitungRingkasanPayrollHr({ from: '2026-11-01', to: '2026-11-30', outletId: PONDOK_AREN }, sb)
    expect(paNov.managerRoutineAllocation).toBe(1_000_000)
    expect(paNov.totalSalary).toBe(3_600_000)
  })

  it('mengelompokkan kru Gudang SS Online (type: gudang) ke PUSAT agar tidak bocor ke Semua Outlet (ALL_OUTLETS), namun tetap mengalokasikan RM ke cabang ritel', async () => {
    const GUDANG_ONLINE = 'd23e11b3-23f1-4f9a-b428-cc73e1aa9b91'
    const EMPANG = '550e8400-e29b-41d4-a716-446655440005'

    const sb = buatSupabaseMock({
      outlets: [
        { id: EMPANG, name: 'SUKA SHAWARMA EMPANG', slug: 'empang', type: 'internal', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
        { id: GUDANG_ONLINE, name: 'GUDANG SS ONLINE', slug: 'gudang-ss-online', type: 'gudang', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
      ],
      payrollByMonth: {
        '2026-10': [
          {
            id: 'slip-emp', period_month: 10, period_year: 2026, outlet_id: EMPANG,
            basic_salary: 2_600_000, allowance_meal: 390_000, allowance_presence: 390_000, bonus: 0, deductions: 0, total_salary: 2_990_000, status: 'finalized',
            staff_id: 's-emp', outlet_staff: { id: 's-emp', name: 'Kru Empang', role: 'crew', outlet_id: EMPANG },
          },
          {
            id: 'slip-gilang', period_month: 10, period_year: 2026, outlet_id: null,
            basic_salary: 2_000_000, allowance_meal: 390_000, allowance_presence: 390_000, bonus: 300, deductions: 0, total_salary: 2_390_300, status: 'finalized',
            staff_id: 's-gilang', outlet_staff: { id: 's-gilang', name: 'Gilang Gumala Putra', role: 'crew', outlet_id: GUDANG_ONLINE },
          },
          {
            id: 'slip-isman', period_month: 10, period_year: 2026, outlet_id: null,
            basic_salary: 2_000_000, allowance_meal: 140_000, allowance_presence: 140_000, bonus: 0, deductions: 0, total_salary: 2_140_000, status: 'draft',
            staff_id: 's-isman', outlet_staff: { id: 's-isman', name: 'Ismansyah', role: 'crew', outlet_id: GUDANG_ONLINE },
          },
          {
            id: 'slip-rm', period_month: 10, period_year: 2026, outlet_id: null,
            basic_salary: 5_000_000, allowance_meal: 0, allowance_presence: 0, bonus: 0, deductions: 0, total_salary: 5_000_000, status: 'finalized',
            staff_id: 's-rm', outlet_staff: { id: 's-rm', name: 'Indra Adam Sami', role: 'regional_manager', outlet_id: GUDANG_ONLINE },
          },
        ],
      },
      orders: [
        { outlet_id: EMPANG, status: 'completed', created_at: '2026-10-05T10:00:00+07:00' },
        { outlet_id: GUDANG_ONLINE, status: 'completed', created_at: '2026-10-05T10:00:00+07:00' },
      ],
      attendance: [
        { outlet_staff_id: 's-emp', outlet_id: EMPANG, type: 'in', ts_server: '2026-10-05T08:00:00+07:00' },
        { outlet_staff_id: 's-gilang', outlet_id: GUDANG_ONLINE, type: 'in', ts_server: '2026-10-05T08:00:00+07:00' },
        { outlet_staff_id: 's-isman', outlet_id: GUDANG_ONLINE, type: 'in', ts_server: '2026-10-05T08:00:00+07:00' },
      ],
      dailyBonusByMonthOutlet: {
        [`2026-10-${EMPANG}`]: [
          { bonus_date: '2026-10-05', outlet_id: EMPANG, outlet_name: 'SUKA SHAWARMA EMPANG', total_pcs: 100, pool_amount: 10_000, crew_count: 1, bonus_per_crew: 10_000, crew_list: [{ crew_id: 's-emp', crew_name: 'Kru Empang', role: 'crew' }] },
        ],
        [`2026-10-${GUDANG_ONLINE}`]: [
          { bonus_date: '2026-10-05', outlet_id: GUDANG_ONLINE, outlet_name: 'GUDANG SS ONLINE', total_pcs: 3, pool_amount: 300, crew_count: 1, bonus_per_crew: 300, crew_list: [{ crew_id: 's-gilang', crew_name: 'Gilang Gumala Putra', role: 'crew' }] },
        ],
      },
    })

    const allOutlets = await hitungRingkasanPayrollHr({ from: '2026-10-01', to: '2026-10-31', outletId: 'ALL_OUTLETS' }, sb)
    const empangOnly = await hitungRingkasanPayrollHr({ from: '2026-10-01', to: '2026-10-31', outletId: EMPANG }, sb)
    const pusatOnly = await hitungRingkasanPayrollHr({ from: '2026-10-01', to: '2026-10-31', outletId: 'PUSAT' }, sb)

    expect(allOutlets.basicSalary + allOutlets.allowances - allOutlets.deductions).toBe(7_990_000)
    expect(empangOnly.basicSalary + empangOnly.allowances - empangOnly.deductions + (empangOnly.managerRoutineAllocation ?? 0)).toBe(7_990_000)
    expect(allOutlets.crewBonus).toBe(10_000)
    expect(allOutlets.managerBonusAllocation).toBe(5_000)
    expect(pusatOnly.basicSalary + pusatOnly.allowances - pusatOnly.deductions).toBe(4_530_000)
  })

  it('memisahkan beban PT Akbar Capital (100% dikeluarkan, 50/50 dibagi proporsional) dari OPEX Head Office', async () => {
    const PUSAT_UUID = 'ffffffff-ffff-ffff-ffff-ffffffffffff'
    const sb = buatSupabaseMock({
      outlets: [],
      payrollByMonth: {
        '2026-11': [
          {
            id: 'slip-ss', period_month: 11, period_year: 2026, outlet_id: PUSAT_UUID,
            basic_salary: 4_000_000, allowance_meal: 390_000, allowance_presence: 390_000,
            bonus: 0, deductions: 0, total_salary: 4_390_000, status: 'draft',
            payroll_allocations: [{ company_name: 'PT Suka Profit Berkah', percentage: 100 }],
            staff_id: 's-ss', outlet_staff: { id: 's-ss', name: 'Staf SS', role: 'staff_pusat', outlet_id: PUSAT_UUID },
          },
          {
            id: 'slip-akbar', period_month: 11, period_year: 2026, outlet_id: PUSAT_UUID,
            basic_salary: 3_500_000, allowance_meal: 390_000, allowance_presence: 390_000,
            bonus: 0, deductions: 0, total_salary: 3_890_000, status: 'draft',
            payroll_allocations: [{ company_name: 'PT Akbar Capital', percentage: 100 }],
            staff_id: 's-akbar', outlet_staff: { id: 's-akbar', name: 'Rendy Irawan', role: 'developer', outlet_id: PUSAT_UUID },
          },
          {
            id: 'slip-split', period_month: 11, period_year: 2026, outlet_id: PUSAT_UUID,
            basic_salary: 4_200_000, allowance_meal: 390_000, allowance_presence: 390_000,
            bonus: 0, deductions: 250_000, total_salary: 4_340_000, status: 'draft',
            payroll_allocations: [
              { company_name: 'PT Suka Profit Berkah', percentage: 50 },
              { company_name: 'PT Akbar Capital', percentage: 50 },
            ],
            staff_id: 's-split', outlet_staff: { id: 's-split', name: 'Muhammad Irsyad Tawaqal', role: 'developer', outlet_id: PUSAT_UUID },
          },
        ],
      },
    })

    const pusat = await hitungRingkasanPayrollHr({ from: '2026-11-01', to: '2026-11-30', outletId: 'PUSAT' }, sb)

    // Hanya Staf SS (100%) + Irsyad (50%); Rendy (100% PT Akbar Capital) harus keluar
    expect(pusat.totalStaff).toBe(2)
    expect(pusat.basicSalary).toBe(4_000_000 + 2_100_000)
    expect(pusat.allowances).toBe(390_000 + 195_000)
    expect(pusat.deductions).toBe(125_000)
    expect(pusat.totalSalary).toBe(4_390_000 + 2_170_000)
    expect((pusat.staffDetails ?? []).map(s => s.staffName)).not.toContain('Rendy Irawan')
  })

  it('mendukung override PT Uang Makan & Kasbon (Gapok Akbar Capital, Uang Makan SS)', async () => {
    const PUSAT_UUID = 'ffffffff-ffff-ffff-ffff-ffffffffffff'
    const sb = buatSupabaseMock({
      outlets: [],
      payrollByMonth: {
        '2026-11': [
          {
            id: 'slip-rendy', period_month: 11, period_year: 2026, outlet_id: PUSAT_UUID,
            basic_salary: 3_500_000, allowance_meal: 390_000, allowance_presence: 390_000,
            bonus: 0, deductions: 0, deduction_kasbon: 0, total_salary: 3_890_000, status: 'draft',
            payroll_allocations: [
              { company_name: 'PT Akbar Capital', percentage: 100 },
              { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'meal' },
            ],
            staff_id: 's-rendy', outlet_staff: { id: 's-rendy', name: 'Rendy Irawan', role: 'developer', outlet_id: PUSAT_UUID },
          },
          {
            id: 'slip-irsyad', period_month: 11, period_year: 2026, outlet_id: PUSAT_UUID,
            basic_salary: 4_200_000, allowance_meal: 390_000, allowance_presence: 390_000,
            bonus: 0, deductions: 250_000, deduction_kasbon: 250_000, total_salary: 4_340_000, status: 'draft',
            payroll_allocations: [
              { company_name: 'PT Suka Profit Berkah', percentage: 50 },
              { company_name: 'PT Akbar Capital', percentage: 50 },
              { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'meal' },
              { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'kasbon' },
            ],
            staff_id: 's-irsyad', outlet_staff: { id: 's-irsyad', name: 'Muhammad Irsyad Tawaqal', role: 'developer', outlet_id: PUSAT_UUID },
          },
        ],
      },
    })

    const pusat = await hitungRingkasanPayrollHr({ from: '2026-11-01', to: '2026-11-30', outletId: 'PUSAT' }, sb)

    // Rendy: basic 0, meal 390rb; Irsyad: basic 2.1jt, meal 390rb, kasbon 250rb
    expect(pusat.basicSalary).toBe(2_100_000)
    expect(pusat.allowances).toBe(780_000)
    expect(pusat.deductions).toBe(250_000)
    expect(pusat.totalSalary).toBe(390_000 + 2_240_000)
  })

  it('mengalokasikan 100% sisa hari (<26) kru lintas cabang ke outlet terdaftar (Opsi 1: reguler ke outlet utama, backup bagi rata)', async () => {
    const EMPANG = '550e8400-e29b-41d4-a716-446655440005'
    const PALEDANG = '550e8400-e29b-41d4-a716-446655440003'
    const KALISARI = '550e8400-e29b-41d4-a716-446655440009'
    const SUKMAJAYA = '550e8400-e29b-41d4-a716-446655440010'

    const makeAtt = (staffId: string, outletId: string, days: number, startDay = 1) =>
      Array.from({ length: days }, (_, i) => ({
        outlet_staff_id: staffId,
        outlet_id: outletId,
        type: 'in',
        ts_server: `2026-11-${String(startDay + i).padStart(2, '0')}T08:00:00+07:00`,
      }))

    const sb = buatSupabaseMock({
      outlets: [
        { id: EMPANG, name: 'EMPANG', slug: 'empang', type: 'internal', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
        { id: PALEDANG, name: 'PALEDANG', slug: 'paledang', type: 'mitra', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
        { id: KALISARI, name: 'KALISARI', slug: 'kalisari', type: 'mitra', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
        { id: SUKMAJAYA, name: 'SUKMAJAYA', slug: 'sukmajaya', type: 'mitra', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
      ],
      assignments: [
        // Emul (backup) terdaftar di Empang & Paledang
        { staff_id: 's-emul', outlet_id: EMPANG, outlet_staff: { id: 's-emul', role: 'crew', sub_role: 'crew_backup', is_active: true } },
        { staff_id: 's-emul', outlet_id: PALEDANG, outlet_staff: { id: 's-emul', role: 'crew', sub_role: 'crew_backup', is_active: true } },
      ],
      payrollByMonth: {
        '2026-11': [
          {
            id: 'slip-emul', period_month: 11, period_year: 2026, outlet_id: EMPANG,
            basic_salary: 2_100_000, allowance_meal: 390_000, allowance_presence: 390_000,
            bonus: 0, sales_bonus: 0, deductions: 0, total_salary: 2_490_000, status: 'draft',
            staff_id: 's-emul',
            outlet_staff: { id: 's-emul', name: 'Emul Mulyana', role: 'crew', sub_role: 'crew_backup', outlet_id: EMPANG },
          },
          {
            id: 'slip-daud', period_month: 11, period_year: 2026, outlet_id: SUKMAJAYA,
            basic_salary: 2_000_000, allowance_meal: 0, allowance_presence: 0,
            bonus: 0, sales_bonus: 0, deductions: 0, total_salary: 2_000_000, status: 'draft',
            staff_id: 's-daud',
            outlet_staff: { id: 's-daud', name: 'Ahmad Daud', role: 'crew', sub_role: 'crew_regular', outlet_id: SUKMAJAYA },
          },
        ],
      },
      orders: [
        { outlet_id: EMPANG, status: 'completed', created_at: '2026-11-01T10:00:00+07:00' },
        { outlet_id: PALEDANG, status: 'completed', created_at: '2026-11-01T10:00:00+07:00' },
        { outlet_id: KALISARI, status: 'completed', created_at: '2026-11-01T10:00:00+07:00' },
        { outlet_id: SUKMAJAYA, status: 'completed', created_at: '2026-11-01T10:00:00+07:00' },
      ],
      attendance: [
        // Emul: 21 hr Empang + 1 hr Paledang = 22/26 hr (sisa 4/26 dibagi rata ke Empang & Paledang)
        ...makeAtt('s-emul', EMPANG, 21, 1),
        ...makeAtt('s-emul', PALEDANG, 1, 22),
        // Daud (reguler, home=Sukmajaya): 2 hr Kalisari + 15 hr Sukmajaya = 17/26 hr (sisa 9/26 masuk 100% ke Sukmajaya)
        ...makeAtt('s-daud', KALISARI, 2, 7),
        ...makeAtt('s-daud', SUKMAJAYA, 15, 14),
      ],
    })

    const all = await hitungRingkasanPayrollHr({ from: '2026-11-01', to: '2026-11-30', outletId: 'ALL_OUTLETS' }, sb)
    const empang = await hitungRingkasanPayrollHr({ from: '2026-11-01', to: '2026-11-30', outletId: EMPANG }, sb)
    const paledang = await hitungRingkasanPayrollHr({ from: '2026-11-01', to: '2026-11-30', outletId: PALEDANG }, sb)
    const kalisari = await hitungRingkasanPayrollHr({ from: '2026-11-01', to: '2026-11-30', outletId: KALISARI }, sb)
    const sukmajaya = await hitungRingkasanPayrollHr({ from: '2026-11-01', to: '2026-11-30', outletId: SUKMAJAYA }, sb)

    // Total 100% slip terserap tanpa ada yang hilang
    expect(all.totalSalary).toBe(2_490_000 + 2_000_000)
    // Emul (backup): Empang + Paledang = 2.490.000, dan Paledang mendapat 1/26 + 50% dari sisa 4/26
    expect(empang.totalSalary + paledang.totalSalary).toBe(2_490_000)
    expect(paledang.totalSalary).toBe(287_308)
    expect(empang.totalSalary).toBe(2_202_692)
    // Daud (reguler): Kalisari tetap murni 2/26 (153.846), sisanya penuh masuk ke outlet utama Sukmajaya (1.846.154)
    expect(kalisari.totalSalary).toBe(153_846)
    expect(sukmajaya.totalSalary).toBe(1_846_154)
    expect(kalisari.totalSalary + sukmajaya.totalSalary).toBe(2_000_000)
  })

  it('mengecualikan bonus kru inactive (expelled/resigned) yang sales_bonus=0 atau tanpa slip HR dari OPEX Bonus Kru', async () => {
    const PEKAYON = '550e8400-e29b-41d4-a716-446655440011'
    const sb = buatSupabaseMock({
      outlets: [
        { id: PEKAYON, name: 'MITRA PEKAYON', slug: 'mitra-pekayon', type: 'mitra', is_active: true, status: 'active', created_at: '2026-01-01T00:00:00Z' },
      ],
      payrollByMonth: {
        '2026-11': [
          {
            id: 'slip-aktif', period_month: 11, period_year: 2026, outlet_id: PEKAYON,
            basic_salary: 2_000_000, allowance_meal: 390_000, allowance_presence: 390_000,
            bonus: 50_000, sales_bonus: 50_000, deductions: 0, total_salary: 2_440_000, status: 'draft',
            staff_id: 's-aktif',
            outlet_staff: { id: 's-aktif', name: 'Kru Aktif', role: 'crew', status: 'active', outlet_id: PEKAYON },
          },
          {
            id: 'slip-keluar', period_month: 11, period_year: 2026, outlet_id: PEKAYON,
            basic_salary: 0, allowance_meal: 390_000, allowance_presence: 390_000,
            bonus: 0, sales_bonus: 0, deductions: 300_000, total_salary: 90_000, status: 'draft',
            staff_id: 's-keluar',
            outlet_staff: { id: 's-keluar', name: 'Damar Keluar', role: 'leader', status: 'inactive', outlet_id: PEKAYON },
          },
        ],
      },
      orders: [{ outlet_id: PEKAYON, status: 'completed', created_at: '2026-11-05T10:00:00+07:00' }],
      dailyBonusByMonthOutlet: {
        [`2026-11-${PEKAYON}`]: [
          {
            bonus_date: '2026-11-05', outlet_id: PEKAYON, outlet_name: 'MITRA PEKAYON',
            total_pcs: 1500, pool_amount: 150_000, crew_count: 3, bonus_per_crew: 50_000,
            crew_list: [
              { crew_id: 's-aktif', crew_name: 'Kru Aktif', role: 'crew' },
              { crew_id: 's-keluar', crew_name: 'Damar Keluar', role: 'leader' },
              { crew_id: 's-noslip', crew_name: 'Reja Tanpa Slip', role: 'leader' },
            ],
          },
        ],
      },
    })

    const res = await hitungRingkasanPayrollHr({ from: '2026-11-01', to: '2026-11-30', outletId: PEKAYON }, sb)
    // Hanya Kru Aktif (Rp 50.000) yang dihitung; Damar (inactive + sb=0) & Reja (tanpa slip) dikecualikan
    expect(res.crewBonus).toBe(50_000)
  })
})

'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { useQuery } from '@tanstack/react-query'
import { Button, Spinner } from '@suka/design-system'
import {
  Download,
  DollarSign,
  Users,
  CreditCard,
  MessageSquare,
  Zap,
  ArrowRight,
  RefreshCw,
  Banknote,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Info,
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { usePayroll } from '@/hooks/usePayroll'
import { useOutlets } from '@/hooks/useOutlets'
import { usePayrollMutations } from '@/hooks/usePayrollMutations'
import { PayrollTable } from '@/components/modules/PayrollTable'
import { PayrollSlipForm } from '@/components/modules/PayrollSlipForm'
import { EditBonusModal } from '@/components/modules/EditBonusModal'
import { BulkWAModal } from '@/components/modules/BulkWAModal'
import { KasbonGuardModal, type PendingKasbonItem } from '@/components/modules/KasbonGuardModal'
import { filterPendingKasbonsForGuard, type RawPendingKasbonRow } from '@/lib/kasbon/pendingGuard'
import { FinalizeConfirmModal } from '@/components/modules/FinalizeConfirmModal'
import { nominalTermin } from '@/lib/payroll/terminPayroll'
import { formatRupiah } from '@/lib/format'
import { exportCsv } from '@/lib/exportCsv'
import { getPayrollBreakdown } from '@/lib/payrollBreakdown'
import { isRendyOrDeveloperStaff, KANTOR_PUSAT_ID } from '@/lib/staffFilters'
import { todayWib } from '@/lib/dateIso'
import type { PayrollRecord } from '@/lib/types'
import { DEFAULT_PAYROLL_ALLOCATION, normalizePayrollAllocations, splitPayrollBreakdown } from '@/lib/payrollAllocation'
import { useEntitas } from '@/hooks/useEntitas'
import { labelEntitas, saringPerPt, ENTITAS_SPB_KODE } from '@/lib/entitas'
import { barisEksporPerPt } from '@/lib/exportPayrollPerPt'
import { sheetEksporLengkap, buatWorkbookLengkap } from '@/lib/exportPayrollLengkap'

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
]

/**
 * Payroll satu PT. `/payroll` = PT Suka Profit Berkah (SPB) dan tempat aksi massal bulanan
 * (generate, sinkron, finalisasi — berlaku untuk SEMUA PT, finalisasi tetap sekali sebulan);
 * `/pt/akbar/payroll`, `/pt/barmen/payroll` = tampilan, slip, ekspor & WhatsApp PT itu saja.
 */
export function HalamanPayroll({ ptKode }: { ptKode: string }) {
  // Smart default: jika tanggal sekarang masih <= 10 (awal bulan), default ke bulan sebelumnya
  // karena di awal bulan HR biasanya sedang memproses & membagikan slip gaji bulan lalu.
  const todayParts = todayWib().split('-').map(Number)
  const currentDay = todayParts[2]
  const currentMonth = todayParts[1]
  const currentYear = todayParts[0]

  const initialMonth = currentDay <= 10
    ? (currentMonth === 1 ? 12 : currentMonth - 1)
    : currentMonth
  const initialYear = currentDay <= 10 && currentMonth === 1
    ? currentYear - 1
    : currentYear

  // Payroll states
  const [month, setMonth] = useState(initialMonth)
  const [year, setYear] = useState(initialYear)
  const [selectedOutlet, setSelectedOutlet] = useState('')
  const [selectedCompany, setSelectedCompany] = useState('')
  const { data: daftarEntitas, isLoading: memuatEntitas } = useEntitas()
  const [editingSlip, setEditingSlip] = useState<PayrollRecord | null>(null)
  const [editingBonus, setEditingBonus] = useState<PayrollRecord | null>(null)
  const [showBulkWAModal, setShowBulkWAModal] = useState(false)

  const prevMonth = month === 1 ? 12 : month - 1
  const prevYear = month === 1 ? year - 1 : year
  const prevPeriodLabel = `${MONTHS[prevMonth - 1]} ${prevYear}`

  const handleSelectPreviousPeriod = () => {
    setMonth(prevMonth)
    setYear(prevYear)
    setSelectedOutlet('')
    setSelectedCompany('')
  }

  const monthOptions = useMemo(
    () => MONTHS.map((m, i) => ({ label: m, value: String(i + 1) })),
    []
  )

  // Hooks
  const { data: semuaPayroll = [], isLoading: memuatPayroll } = usePayroll(month, year)
  const aksiMassal = ptKode === ENTITAS_SPB_KODE
  const { data: outlets = [] } = useOutlets()
  const payrollMutations = usePayrollMutations()
  const loadingPayroll = memuatPayroll || memuatEntitas
  // Slip milik PT ini saja (payroll_records.entitas_id = snapshot PT saat slip dibuat).
  const payrollData = useMemo(
    () => saringPerPt(semuaPayroll, ptKode, daftarEntitas),
    [semuaPayroll, ptKode, daftarEntitas]
  )
  const ptAktif = daftarEntitas.find((e) => e.kode === ptKode)
  const namaPt = aksiMassal ? 'Suka Shawarma' : (ptAktif?.nama ?? ptKode)

  // Guard states & Pending Kasbon Query
  const [showKasbonGuard, setShowKasbonGuard] = useState(false)
  /** Tombol pintas "Gaji + Bonus": setelah gaji final, bonus langsung dikunci juga. */
  const [finalSekaligus, setFinalSekaligus] = useState(false)
  const [showFinalizeConfirm, setShowFinalizeConfirm] = useState(false)
  const [showBonusConfirm, setShowBonusConfirm] = useState(false)
  /** Konfirmasi finalisasi satu slip (tombol Final Gaji / Final Bonus di baris tabel). */
  const [slipKonfirmasi, setSlipKonfirmasi] = useState<{ jenis: 'gaji' | 'bonus'; slip: PayrollRecord } | null>(null)
  const [guardTargetStaff, setGuardTargetStaff] = useState<{ id: string; name: string } | null>(null)


  const { data: pendingKasbons = [] } = useQuery({
    queryKey: ['pending-kasbons'],
    queryFn: async () => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('cash_advances')
        .select('id, staff_id, amount, remaining, created_at, reason, status, status_hr, outlet_staff!cash_advances_staff_id_fkey(id, name, username, role, account_category, email, outlet_id, outlets!outlet_staff_outlet_id_fkey(id, name, slug))')
        .or('status_hr.eq.pending,status_hr.is.null')
        .neq('status', 'paid_off')
        .order('created_at', { ascending: false })

      if (error) throw error
      return filterPendingKasbonsForGuard((data || []) as unknown as RawPendingKasbonRow[]) as PendingKasbonItem[]
    },
  })

  // Query seluruh staff_id yang terdaftar memiliki kasbon resmi di tabel cash_advances
  const { data: systemKasbonStaffIds } = useQuery({
    queryKey: ['system-kasbon-staff-ids'],
    queryFn: async () => {
      const supabase = createClient()
      // Berpaginasi: PostgREST memotong di 1.000 baris tanpa galat, dan tabel ini terus tumbuh
      // (staf yang terpotong akan salah dicap "kasbon manual").
      const ids = new Set<string>()
      const HALAMAN = 1000
      for (let dari = 0; ; dari += HALAMAN) {
        const { data, error } = await supabase
          .from('cash_advances')
          .select('id, staff_id')
          .order('id', { ascending: true })
          .range(dari, dari + HALAMAN - 1)
        if (error) throw error
        for (const k of data ?? []) ids.add((k as { staff_id: string }).staff_id)
        if (!data || data.length < HALAMAN) break
      }
      return ids
    },
    staleTime: 60_000,
  })

  // Outlet Filter Options
  const outletOptions = useMemo(() => {
    const list = [{ label: 'Semua Outlet', value: '' }]
    const hasPusat = outlets.some((o) => o.id === KANTOR_PUSAT_ID)
    if (!hasPusat) {
      list.push({ label: 'KANTOR PUSAT', value: KANTOR_PUSAT_ID })
    }
    outlets.forEach((o) => {
      list.push({ label: o.name, value: o.id })
    })
    return list
  }, [outlets])

  // Filtered Payroll Data by Outlet
  const filteredPayrollData = useMemo(() => {
    if (!selectedOutlet) return payrollData

    return payrollData.filter((r) => {
      const staff = r.outlet_staff
      if (!staff) return false

      if (isRendyOrDeveloperStaff(staff as any)) {
        return (
          selectedOutlet === KANTOR_PUSAT_ID ||
          staff.outlet_id === selectedOutlet
        )
      }

      if (selectedOutlet === KANTOR_PUSAT_ID) {
        return (
          staff.outlet_id === KANTOR_PUSAT_ID ||
          staff.outlets?.name?.toLowerCase().includes('pusat') ||
          staff.role === 'staff_pusat' ||
          staff.role === 'developer'
        )
      }

      const targetOutlet = outlets.find((o) => o.id === selectedOutlet)
      if (staff.outlet_id === selectedOutlet) return true
      if (targetOutlet && staff.outlets?.name && staff.outlets.name.toLowerCase() === targetOutlet.name.toLowerCase()) {
        return true
      }

      return false
    })
  }, [payrollData, selectedOutlet, outlets])

  // Summary Totals for Cards & Modals
  const summaryTotals = useMemo(() => {
    let totalGajiPokok = 0
    let totalBonus = 0
    let totalSalesBonus = 0
    let totalOvertime = 0
    let totalGajiRutin = 0
    let totalKeseluruhan = 0
    let totalKasbon = 0
    let draftCount = 0

    filteredPayrollData.forEach((r) => {
      const b = getPayrollBreakdown(r)
      totalGajiPokok += b.basicSalary
      const bonus = (b.overtime + b.salesBonus) > 0 ? (b.overtime + b.salesBonus) : (Number(r.bonus) || 0)
      totalBonus += bonus
      totalSalesBonus += b.salesBonus
      totalOvertime += b.overtime
      totalGajiRutin += b.takeHomePay - b.salesBonus
      totalKeseluruhan += b.takeHomePay
      totalKasbon += b.cashAdvanceDeduction
      if (r.status === 'draft') draftCount++
    })

    return {
      totalGajiPokok,
      totalBonus,
      totalSalesBonus,
      totalOvertime,
      totalGajiRutin,
      totalKeseluruhan,
      totalKasbon,
      draftCount,
      staffCount: filteredPayrollData.length,
    }
  }, [filteredPayrollData])

  const companyPayrollSummary = useMemo(() => {
    const totals = new Map<
      string,
      {
        companyName: string
        basicAmount: number
        routineAmount: number
        salesBonusAmount: number
        amount: number
        staffCount: number
      }
    >()
    let zeroThpCount = 0
    const zeroThpStaffNames = new Set<string>()
    const splitStaffNames = new Set<string>()
    const paidStaffIds = new Set<string>()

    filteredPayrollData.forEach((record) => {
      const b = getPayrollBreakdown(record)
      const thp = b.takeHomePay
      const staffName = record.outlet_staff?.name || 'Karyawan'
      const allocations = normalizePayrollAllocations(record.payroll_allocations || DEFAULT_PAYROLL_ALLOCATION)
      const splitItems = splitPayrollBreakdown(b, allocations)
      const activeCompanies = splitItems.filter((item) => item.amount !== 0)

      if (activeCompanies.length > 1) {
        splitStaffNames.add(staffName)
      }

      if (thp === 0) {
        zeroThpCount++
        zeroThpStaffNames.add(staffName)
      } else {
        paidStaffIds.add(record.staff_id || record.id)
      }

      splitItems.forEach((item) => {
        const companyKey = item.company_name.toLocaleLowerCase('id-ID')
        const current = totals.get(companyKey) || {
          companyName: item.company_name,
          basicAmount: 0,
          routineAmount: 0,
          salesBonusAmount: 0,
          amount: 0,
          staffCount: 0,
        }
        current.basicAmount += item.basicAmount
        current.routineAmount += item.routineAmount
        current.salesBonusAmount += item.salesBonusAmount
        current.amount += item.amount
        if (item.amount !== 0) current.staffCount += 1
        totals.set(companyKey, current)
      })
    })

    const list = [...totals.entries()].sort((a, b) => b[1].amount - a[1].amount)
    const sumPtStaffCount = list.reduce((acc, [, item]) => acc + item.staffCount, 0)

    return {
      companyPayrollTotals: list,
      zeroThpCount,
      zeroThpStaffNames: Array.from(zeroThpStaffNames),
      splitStaffCount: splitStaffNames.size,
      splitStaffNames: Array.from(splitStaffNames),
      paidStaffCount: paidStaffIds.size,
      totalStaffCount: filteredPayrollData.length,
      sumPtStaffCount,
    }
  }, [filteredPayrollData])

  const companyPayrollTotals = companyPayrollSummary.companyPayrollTotals
  const selectedCompanyTotals = useMemo(() => {
    if (!selectedCompany) return null
    const found = companyPayrollTotals.find(
      ([, t]) => t.companyName.toLowerCase() === selectedCompany.toLowerCase()
    )
    return found ? found[1] : null
  }, [selectedCompany, companyPayrollTotals])

  // Status periode dihitung lintas PT: generate & finalisasi berlaku untuk semua PT sekaligus.
  const hasSlips = semuaPayroll.length > 0
  const isAllFinalized = hasSlips && semuaPayroll.every((r) => r.status === 'finalized')
  const hasDrafts = hasSlips && semuaPayroll.some((r) => r.status === 'draft')
  // Termin bonus (cair tgl 3): slip yang gajinya sudah final tapi bonusnya belum dikunci.
  const slipBonusDraft = semuaPayroll.filter((r) => r.status === 'finalized' && r.bonus_status !== 'final')
  const isBonusAllFinal = isAllFinalized && slipBonusDraft.length === 0
  // Angka di modal "Finalisasi Gaji (semua PT)": seluruh draft periode ini, lintas PT, dipecah per termin.
  const ringkasanFinalisasi = useMemo(() => {
    const draft = semuaPayroll.filter((r) => r.status === 'draft')
    const hasil = draft.reduce(
      (acc, r) => {
        const t = nominalTermin(r)
        acc.gaji += t.gaji
        acc.bonus += t.bonus
        acc.kasbon += getPayrollBreakdown(r).cashAdvanceDeduction
        return acc
      },
      { jumlah: draft.length, gaji: 0, bonus: 0, kasbon: 0 }
    )
    // Tombol pintas mengunci bonus semua slip yang bonusnya belum final (termasuk yang gajinya sudah final).
    const bonusBelumFinal = semuaPayroll.filter((r) => r.bonus_status !== 'final')
    return {
      ...hasil,
      slipBonusSekaligus: bonusBelumFinal.length,
      bonusSekaligus: bonusBelumFinal.reduce((n, r) => n + nominalTermin(r).bonus, 0),
    }
  }, [semuaPayroll])
  // Angka di modal "Finalisasi Bonus": slip yang gajinya sudah final & bonusnya masih draft.
  const ringkasanBonus = useMemo(
    () => ({
      bonus: slipBonusDraft.reduce((n, r) => n + nominalTermin(r).bonus, 0),
      dilewati: semuaPayroll.filter((r) => r.status === 'draft').length,
    }),
    [slipBonusDraft, semuaPayroll]
  )

  // Payroll Actions
  const handleGenerate = () => {
    if (!confirm(`Generate slip gaji untuk semua staf aktif periode ${MONTHS[month - 1]} ${year}?`)) return

    payrollMutations.generate.mutate(
      { month, year },
      {
        onSuccess: (count) =>
          toast.success(
            `Berhasil membuat ${count} slip gaji (Bonus Penjualan & Denda Telat otomatis terkalkulasi)`
          ),
        onError: (e: any) => toast.error(e.message || 'Gagal generate slip'),
      }
    )
  }

  const handleSyncAttendance = () => {
    payrollMutations.syncAttendanceDeductions.mutate(
      { month, year },
      {
        onSuccess: (count) =>
          toast.success(
            `Berhasil menyinkronkan denda absensi, bonus penjualan, dan reward absensi untuk ${count} slip gaji draft!`
          ),
        onError: (e: any) => toast.error(e.message || 'Gagal menyinkronkan data otomatis'),
      }
    )
  }

  const handleSyncBonusOnly = () => {
    payrollMutations.syncBonusAndRewardOnly.mutate(
      { month, year },
      {
        onSuccess: ({ updatedCount, rewardCount }) =>
          toast.success(
            updatedCount > 0
              ? `Berhasil memperbarui Sales Bonus & Reward Absensi (${rewardCount} staf kantor 0 telat) untuk ${updatedCount} slip draft tanpa mengubah denda telat.`
              : `Seluruh Sales Bonus & Reward Absensi (${rewardCount} staf kantor) sudah sinkron dengan data POS & absensi terbaru.`
          ),
        onError: (e: any) => toast.error(e.message || 'Gagal menyinkronkan bonus & reward'),
      }
    )
  }

  const handleSyncSalary = (forceAll: boolean = true) => {
    const msg = `Sync SEMUA gaji pokok & tunjangan dari Database Karyawan ke seluruh slip draft ${MONTHS[month - 1]} ${year}? (Staf baru yang belum punya slip akan otomatis ditambahkan, dan bonus/lembur yang ada tetap dipertahankan)`
    if (!confirm(msg)) return

    payrollMutations.syncSalaryFromDatabase.mutate(
      { month, year, forceAll },
      {
        onSuccess: ({ updatedCount, createdCount, skippedCount, cleanedCount }: any) => {
          if (updatedCount === 0 && (!createdCount || createdCount === 0) && (!cleanedCount || cleanedCount === 0)) {
            toast.info(`Tidak ada perubahan data${skippedCount > 0 ? ` (${skippedCount} data karyawan belum terisi di Database)` : ''}`)
          } else {
            const parts: string[] = []
            if (updatedCount > 0) parts.push(`${updatedCount} slip diupdate`)
            if (createdCount && createdCount > 0) parts.push(`${createdCount} staf baru ditambahkan`)
            if (cleanedCount && cleanedCount > 0) parts.push(`${cleanedCount} slip nonaktif dibersihkan`)
            if (skippedCount > 0) parts.push(`${skippedCount} dilewati`)
            toast.success(`Berhasil sync database: ${parts.join(', ')}`)
          }
        },
        onError: (e: any) => toast.error(e.message || 'Gagal sync gaji dari database'),
      }
    )
  }

  const executeFinalizeAll = () => {
    setShowKasbonGuard(false)
    const sekaligus = finalSekaligus
    // Semua slip periode ini yang bonusnya masih draft; RPC hanya mengunci yang gajinya sudah final.
    const idBonus = semuaPayroll.filter((r) => r.bonus_status !== 'final').map((r) => r.id)
    payrollMutations.finalizeAll.mutate(
      { month, year },
      {
        onSuccess: (res: any) => {
          const kasbon = `${res?.settledKasbonCount || 0} pembayaran kasbon disinkronkan ke Modul Kasbon`
          if (!sekaligus || idBonus.length === 0) {
            toast.success(`Gaji semua slip difinalisasi (cair tgl 1). Bonus masih bisa diubah sampai Finalisasi Bonus. (${kasbon})`)
            return
          }
          payrollMutations.finalizeBonus.mutate(
            { ids: idBonus },
            {
              onSuccess: ({ finalizedCount }) =>
                toast.success(`Gaji & bonus ${finalizedCount} slip difinalisasi — gaji cair tgl 1, bonus tgl 3. (${kasbon})`),
              onError: (e: any) =>
                toast.error(`Gaji sudah final, tapi bonus gagal dikunci: ${e.message}. Ulangi lewat tombol Finalisasi Bonus.`),
            },
          )
        },
        onError: (e: any) => toast.error(e.message || 'Gagal finalize slip'),
      }
    )
  }

  const handleFinalize = (sekaligus = false) => {
    setFinalSekaligus(sekaligus)
    // GUARD 1: Jika ada kasbon yang masih pending, tahan dan buka KasbonGuardModal
    if (pendingKasbons.length > 0) {
      setGuardTargetStaff(null)
      setShowKasbonGuard(true)
      return
    }

    // GUARD 2: Buka modal konfirmasi resmi
    setShowFinalizeConfirm(true)
  }

  const executeFinalizeSlip = (id: string, staffName: string) => {
    setShowKasbonGuard(false)
    setGuardTargetStaff(null)
    payrollMutations.finalizeSlip.mutate(
      { id },
      {
        onSuccess: () =>
          toast.success(
            `Slip gaji ${staffName} berhasil di-finalize dan potongan kasbon telah disinkronkan ke Modul Kasbon!`
          ),
        onError: (e: any) => toast.error(e.message || 'Gagal finalize slip'),
      }
    )
  }

  const handleFinalizeSlip = (id: string) => {
    const slip = payrollData.find((s) => s.id === id)
    const staffName = slip?.outlet_staff?.name || 'staf'

    // GUARD: Cek apakah staf ini memiliki kasbon yang masih pending
    const staffPending = pendingKasbons.filter((k) => k.staff_id === slip?.staff_id)
    if (staffPending.length > 0) {
      setGuardTargetStaff({ id: slip!.staff_id, name: staffName })
      setShowKasbonGuard(true)
      return
    }

    if (slip) setSlipKonfirmasi({ jenis: 'gaji', slip })
  }

  const handleFinalizeBonusAll = () => {
    if (slipBonusDraft.length === 0) return
    setShowBonusConfirm(true)
  }

  const executeFinalizeBonusAll = () => {
    payrollMutations.finalizeBonus.mutate(
      { ids: slipBonusDraft.map((r) => r.id) },
      {
        onSuccess: ({ finalizedCount }) => {
          setShowBonusConfirm(false)
          toast.success(`Bonus ${finalizedCount} slip difinalisasi — siap dicairkan finance tgl 3.`)
        },
        onError: (e: any) => toast.error(e.message || 'Gagal finalisasi bonus'),
      },
    )
  }

  const handleFinalizeBonusSlip = (slip: PayrollRecord) => {
    setSlipKonfirmasi({ jenis: 'bonus', slip })
  }

  const executeFinalizeBonusSlip = (slip: PayrollRecord) => {
    const nama = slip.outlet_staff?.name || 'staf'
    payrollMutations.finalizeBonus.mutate(
      { ids: [slip.id] },
      {
        onSuccess: () => {
          setSlipKonfirmasi(null)
          toast.success(`Bonus ${nama} difinalisasi.`)
        },
        onError: (e: any) => toast.error(e.message || 'Gagal finalisasi bonus'),
      },
    )
  }

  const handleUpdateBonus = (values: { id: string; overtime: number; salesBonus: number }) => {
    const nama = editingBonus?.outlet_staff?.name
    payrollMutations.updateBonus.mutate(values, {
      onSuccess: () => {
        toast.success(`Bonus ${nama ?? 'slip'} diperbarui`)
        setEditingBonus(null)
      },
      onError: (e: any) => toast.error(e.message || 'Gagal memperbarui bonus'),
    })
  }

  const handleUpdateSlip = (values: any) => {
    if (!editingSlip) return
    payrollMutations.updateSlip.mutate(values, {
      onSuccess: () => {
        toast.success(`Slip gaji ${editingSlip.outlet_staff?.name} berhasil diperbarui`)
        setEditingSlip(null)
      },
      onError: (e: any) => toast.error(e.message || 'Gagal memperbarui slip'),
    })
  }

  const handleDeleteSlip = (slip: PayrollRecord) => {
    const staffName = slip.outlet_staff?.name || 'karyawan ini'
    if (!confirm(`Hapus slip gaji draft untuk "${staffName}"?`)) return

    payrollMutations.deleteSlip.mutate(slip.id, {
      onSuccess: () => toast.success(`Slip draft untuk ${staffName} berhasil dihapus.`),
      onError: (e: any) => toast.error(e.message || 'Gagal menghapus slip draft'),
    })
  }

  const handleExportPayroll = () => {
    if (!filteredPayrollData.length) {
      toast.error('Tidak ada data payroll untuk diexport')
      return
    }

    const rows = filteredPayrollData.map((r) => {
      const b = getPayrollBreakdown(r)
      return {
        Nama: r.outlet_staff?.name || '-',
        Role: r.outlet_staff?.role || '-',
        Outlet: isRendyOrDeveloperStaff(r.outlet_staff as any) ? 'Kantor Pusat' : (r.outlet_staff?.outlets?.name || 'Pusat'),
        Periode: `${r.period_month}/${r.period_year}`,
        'Gaji Pokok': b.basicSalary,
        'Tunjangan Makan': b.mealAllowance,
        'Tunjangan Transportasi': b.transportAllowance,
        'Tunjangan Telekomunikasi': b.communicationAllowance,
        'Sales Bonus': b.salesBonus,
        'Tunjangan Jabatan': b.positionAllowance,
        Lembur: b.overtime,
        'Potongan Kasbon': b.cashAdvanceDeduction,
        'Potongan BPJS': b.bpjsDeduction,
        'Denda Telat': b.lateDeduction,
        'Potongan Lain': b.otherDeduction,
        'Total Penerimaan': b.totalEarnings,
        'Total Potongan': b.totalDeductions,
        'Total Gaji Bersih (THP)': b.takeHomePay,
        PT: r.entitas?.nama || labelEntitas(r.entitas_id, daftarEntitas),
        Status: r.status,
      }
    })

    const outletLabel = selectedOutlet
      ? `_${(outlets.find((o) => o.id === selectedOutlet)?.name || 'Outlet').replace(/[^a-zA-Z0-9]/g, '_')}`
      : ''

    exportCsv(
      rows,
      Object.keys(rows[0]).map((k) => ({ key: k as any, label: k })),
      `Payroll_SukaHR${outletLabel}_${MONTHS[month - 1]}_${year}`
    )
    toast.success('Data payroll berhasil diexport ke CSV')
  }

  /** Excel untuk transfer bank: satu sheet per PT + RINGKASAN. */
  const handleExportPerPt = async () => {
    if (!filteredPayrollData.length) {
      toast.error('Tidak ada data payroll untuk diexport')
      return
    }
    try {
      const XLSX = await import('xlsx')
      const wb = XLSX.utils.book_new()
      barisEksporPerPt(filteredPayrollData, daftarEntitas).forEach(({ sheet, rows }) => {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), sheet)
      })
      XLSX.writeFile(wb, `Payroll_per_PT_${MONTHS[month - 1]}_${year}.xlsx`)
      toast.success('Payroll per PT berhasil diexport')
    } catch (e: any) {
      toast.error(e?.message || 'Gagal export payroll per PT')
    }
  }

  /** Excel lengkap: detail per karyawan (semua komponen + bank + status), ringkasan per PT & per outlet. */
  const handleExportExcelLengkap = async () => {
    if (!filteredPayrollData.length) {
      toast.error('Tidak ada data payroll untuk diexport')
      return
    }
    try {
      const sheets = sheetEksporLengkap(filteredPayrollData, daftarEntitas ?? [], month, year)
      const outletNama = selectedOutlet ? outlets.find((o) => o.id === selectedOutlet)?.name || 'Outlet' : ''
      const wb = await buatWorkbookLengkap(sheets, {
        periode: `${MONTHS[month - 1]} ${year}`,
        outletLabel: outletNama || 'Semua Outlet',
        ptLabel: selectedCompany,
      })
      const buf = await wb.xlsx.writeBuffer()
      const blob = new Blob([buf], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const outletLabel = outletNama ? `_${outletNama.replace(/[^a-zA-Z0-9]/g, '_')}` : ''
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `Payroll_Lengkap${outletLabel}_${MONTHS[month - 1]}_${year}.xlsx`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success('Payroll lengkap berhasil diexport ke Excel')
    } catch (e: any) {
      toast.error(e?.message || 'Gagal export Excel')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Payroll & Slip Gaji ${namaPt}`}
        description="Kalkulasi gaji otomatis, cetak slip resmi A5, pengiriman slip via WhatsApp (WAHA), dan sinkronisasi potongan denda absensi &amp; kasbon."
      >
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold shadow-2xs">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span>Live Realtime Sync Aktif</span>
        </div>
      </PageHeader>

      {/* Quick Link Banner to Perizinan & Kasbon */}
      <div className="bg-[#FDF9F3] border border-suka-orange/20 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-100 text-suka-orange flex items-center justify-center shrink-0 font-bold">
            <CreditCard size={18} />
          </div>
          <div>
            <p className="text-xs font-extrabold text-suka-brown">Modul Kasbon &amp; Perizinan Terpadu</p>
            <p className="text-[11px] text-suka-gray-500">
              Pengajuan kasbon, persetujuan pinjaman, dan pembayaran cicilan kini dikelola di Pusat Perizinan &amp; Kasbon.
            </p>
          </div>
        </div>
        <Link
          href="/perizinan/kasbon"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-orange-50 border border-suka-orange/30 text-suka-orange rounded-xl text-xs font-extrabold transition-all shrink-0 self-start sm:self-center"
        >
          <span>Buka Modul Kasbon</span>
          <ArrowRight size={13} />
        </Link>
      </div>

      {/* Kasbon Approval Guard Banner if any kasbon is still pending */}
      {pendingKasbons.length > 0 && (
        <div className="bg-amber-50/95 border-2 border-amber-300 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs animate-in fade-in">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
              <AlertTriangle size={20} />
            </div>
            <div>
              <p className="text-xs font-black text-amber-950 flex items-center gap-2">
                <span>Guard Finalisasi: Ada {pendingKasbons.length} Pengajuan Kasbon Menunggu Persetujuan HR</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-200 text-amber-900 font-bold uppercase tracking-wide">
                  Perlu Tindakan
                </span>
              </p>
              <p className="text-[11px] text-amber-900 mt-1">
                Terdapat total{' '}
                <strong>
                  {formatRupiah(
                    pendingKasbons.reduce((sum, k) => sum + (Number(k.amount) || 0), 0)
                  )}
                </strong>{' '}
                pengajuan kasbon staf yang statusnya masih <strong>Menunggu Persetujuan</strong> di Modul Kasbon.
                Mohon lakukan persetujuan (Setujui atau Tolak) sebelum memfinalisasi slip gaji agar tidak ada selisih potongan.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
            <button
              type="button"
              onClick={() => {
                setGuardTargetStaff(null)
                setShowKasbonGuard(true)
              }}
              className="px-3 py-2 bg-white hover:bg-stone-50 border border-amber-300 text-amber-900 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer"
            >
              Lihat Rincian ({pendingKasbons.length})
            </button>
            <Link
              href="/perizinan/kasbon"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black shadow-xs transition-all cursor-pointer"
            >
              <span>Buka Modul Kasbon</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {/* Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-suka-gray-200 shadow-sm">
            <div className="flex items-center gap-2 flex-wrap">
              <Select
                options={monthOptions}
                value={String(month)}
                onChange={(val) => setMonth(Number(val))}
                placeholder="Pilih Bulan"
                className="min-w-[130px]"
              />
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-24 rounded-xl border border-suka-gray-200 px-3 py-2 text-xs sm:text-sm font-bold font-mono outline-none focus:border-suka-orange bg-white text-suka-ink"
              />
              <div className="flex items-center gap-1.5">
                <Select
                  options={outletOptions}
                  value={selectedOutlet}
                  onChange={setSelectedOutlet}
                  placeholder="Semua Outlet"
                  searchable={true}
                  searchPlaceholder="Cari outlet..."
                  className="min-w-[190px]"
                />
                {selectedOutlet && (
                  <button
                    type="button"
                    onClick={() => setSelectedOutlet('')}
                    className="px-2.5 py-2 text-xs font-semibold text-suka-gray-500 hover:text-suka-ink bg-stone-50 hover:bg-stone-100 border border-suka-gray-200 rounded-xl transition-colors cursor-pointer"
                    title="Reset ke Semua Outlet"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                onClick={() => {
                  if (filteredPayrollData.length === 0) {
                    toast.error('Belum ada slip gaji untuk dikirim pada filter atau periode ini.')
                    return
                  }
                  setShowBulkWAModal(true)
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
              >
                <MessageSquare size={15} />
                <span>Kirim Massal WhatsApp (WAHA)</span>
              </Button>
              {/* Status Badge jika seluruh slip periode ini sudah di-Finalize */}
              {isBonusAllFinal && (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold shadow-2xs">
                  <CheckCircle2 size={15} className="text-emerald-600" />
                  <span>Gaji &amp; Bonus Terfinalisasi ({payrollData.length} Slip)</span>
                </div>
              )}
              {isAllFinalized && !isBonusAllFinal && (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold shadow-2xs">
                  <CheckCircle2 size={15} className="text-sky-600" />
                  <span>Gaji final · {slipBonusDraft.length} bonus belum final</span>
                </div>
              )}
              {aksiMassal && slipBonusDraft.length > 0 && !hasDrafts && (
                <Button
                  type="button"
                  onClick={handleSyncBonusOnly}
                  disabled={payrollMutations.syncBonusAndRewardOnly.isPending}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                  title="Perbarui Sales Bonus POS & Reward Absensi pada slip yang bonusnya belum final. Gaji yang sudah final tidak berubah."
                >
                  {payrollMutations.syncBonusAndRewardOnly.isPending ? (
                    <Spinner size={16} />
                  ) : (
                    <>
                      <Sparkles size={14} />
                      <span>Sinkron Bonus &amp; Reward</span>
                    </>
                  )}
                </Button>
              )}
              {aksiMassal && slipBonusDraft.length > 0 && (
                <Button
                  type="button"
                  onClick={handleFinalizeBonusAll}
                  disabled={payrollMutations.finalizeBonus.isPending}
                  className="bg-sky-700 hover:bg-sky-800 text-white font-bold rounded-xl text-xs shadow-sm"
                  title="Kunci bonus (lembur, sales bonus, reward) supaya finance bisa mencairkannya tgl 3"
                >
                  {payrollMutations.finalizeBonus.isPending ? <Spinner size={16} /> : `Finalisasi Bonus (${slipBonusDraft.length})`}
                </Button>
              )}

              {/* Tombol Generate hanya muncul jika BELUM ADA slip sama sekali di bulan ini */}
              {!aksiMassal && !isAllFinalized && (
                <span className="text-xs font-semibold text-suka-gray-500">
                  Generate, sinkron &amp; finalisasi slip dilakukan sekali untuk semua PT di menu Payroll Suka Shawarma.
                </span>
              )}
              {aksiMassal && !hasSlips && (
                <Button
                  type="button"
                  onClick={handleGenerate}
                  disabled={payrollMutations.generate.isPending}
                  className="bg-suka-orange hover:bg-suka-orange/90 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                >
                  {payrollMutations.generate.isPending ? <Spinner size={16} /> : 'Generate Slip (semua PT)'}
                </Button>
              )}

              {/* Tombol Sinkronisasi & Finalisasi hanya muncul jika masih ada slip Draft dan belum Finalized */}
              {aksiMassal && !isAllFinalized && hasDrafts && (
                <>
                  <Button
                    type="button"
                    onClick={() => handleSyncSalary(true)}
                    disabled={payrollMutations.syncSalaryFromDatabase.isPending}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                    title="Ambil gaji pokok dan tunjangan terbaru dari Database Karyawan ke seluruh slip draft."
                  >
                    {payrollMutations.syncSalaryFromDatabase.isPending ? (
                      <Spinner size={16} />
                    ) : (
                      <>
                        <RefreshCw size={14} />
                        <span>Sync Gaji dari DB</span>
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSyncBonusOnly}
                    disabled={payrollMutations.syncBonusAndRewardOnly.isPending}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                    title="Perbarui hanya Sales Bonus POS & Reward Absensi Staff Office (0 telat) tanpa menimpa denda telat atau potongan manual."
                  >
                    {payrollMutations.syncBonusAndRewardOnly.isPending ? (
                      <Spinner size={16} />
                    ) : (
                      <>
                        <Sparkles size={14} />
                        <span>Sinkron Bonus &amp; Reward</span>
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSyncAttendance}
                    disabled={payrollMutations.syncAttendanceDeductions.isPending}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                    title="Hitung ulang denda keterlambatan absensi, bonus penjualan, dan reward absensi untuk seluruh slip draft"
                  >
                    {payrollMutations.syncAttendanceDeductions.isPending ? (
                      <Spinner size={16} />
                    ) : (
                      <>
                        <Zap size={14} />
                        <span>Sinkron Absensi &amp; Bonus</span>
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => handleFinalize(false)}
                    disabled={payrollMutations.finalizeAll.isPending || payrollMutations.finalizeBonus.isPending}
                    className="bg-suka-brown hover:bg-suka-brown/90 text-white font-bold rounded-xl text-xs shadow-sm"
                    title="Kunci gaji (cair tgl 1). Bonus masih bisa diubah sampai Finalisasi Bonus."
                  >
                    {payrollMutations.finalizeAll.isPending && !finalSekaligus ? <Spinner size={16} /> : 'Finalisasi Gaji (semua PT)'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => handleFinalize(true)}
                    disabled={payrollMutations.finalizeAll.isPending || payrollMutations.finalizeBonus.isPending}
                    className="border border-suka-brown text-suka-brown font-bold rounded-xl text-xs"
                    title="Pintas bila data bonus sudah lengkap: kunci gaji lalu bonus dalam satu langkah."
                  >
                    {(payrollMutations.finalizeAll.isPending || payrollMutations.finalizeBonus.isPending) && finalSekaligus ? <Spinner size={16} /> : 'Gaji + Bonus sekaligus'}
                  </Button>
                </>
              )}

              <Button
                type="button"
                variant="ghost"
                onClick={handleExportPayroll}
                className="border border-suka-gray-200 font-bold rounded-xl text-xs flex items-center gap-1.5"
              >
                <Download size={14} /> Export CSV
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={handleExportExcelLengkap}
                className="border border-suka-gray-200 font-bold rounded-xl text-xs flex items-center gap-1.5"
              >
                <Download size={14} /> Export Excel (Lengkap)
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={handleExportPerPt}
                className="border border-suka-gray-200 font-bold rounded-xl text-xs flex items-center gap-1.5"
              >
                <Download size={14} /> Ekspor per PT
              </Button>
            </div>
          </div>

          {/* Summaries */}
          {payrollData.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* Card 1: TOTAL GAJI POKOK */}
              <div className="bg-white p-4 rounded-2xl border border-suka-gray-200 shadow-sm flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold shrink-0">
                  <Banknote size={22} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-suka-gray-500 uppercase truncate">
                    {selectedCompanyTotals ? `Gapok (${selectedCompanyTotals.companyName})` : 'Total Gaji Pokok'}
                  </p>
                  <p className="text-xl font-black text-suka-ink mt-0.5 font-mono">
                    {formatRupiah(selectedCompanyTotals ? selectedCompanyTotals.basicAmount : summaryTotals.totalGajiPokok)}
                  </p>
                </div>
              </div>

              {/* Card 2: TOTAL THP NON-BONUS */}
              <div className="bg-white p-4 rounded-2xl border border-suka-gray-200 shadow-sm flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-orange-50 text-suka-orange flex items-center justify-center font-bold shrink-0">
                  <DollarSign size={22} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-suka-gray-500 uppercase truncate">
                    {selectedCompanyTotals ? 'THP Non-Bonus' : 'Total THP Non-Bonus'}
                  </p>
                  <p className="text-xl font-black text-suka-ink mt-0.5 font-mono">
                    {formatRupiah(selectedCompanyTotals ? selectedCompanyTotals.routineAmount : summaryTotals.totalGajiRutin)}
                  </p>
                  <p className="text-[10px] font-semibold text-suka-gray-500 truncate mt-0.5">
                    Total + Bonus: {formatRupiah(selectedCompanyTotals ? selectedCompanyTotals.amount : summaryTotals.totalKeseluruhan)}
                  </p>
                </div>
              </div>

              {/* Card 3: SALES BONUS */}
              <div className="bg-white p-4 rounded-2xl border border-suka-gray-200 shadow-sm flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold shrink-0">
                  <Sparkles size={22} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-suka-gray-500 uppercase truncate">Sales Bonus</p>
                  <p className="text-xl font-black text-emerald-700 mt-0.5 font-mono">
                    {formatRupiah(selectedCompanyTotals ? selectedCompanyTotals.salesBonusAmount : summaryTotals.totalSalesBonus)}
                  </p>
                  {!selectedCompanyTotals && summaryTotals.totalOvertime > 0 && (
                    <p className="text-[10px] font-semibold text-suka-gray-500 truncate mt-0.5">
                      Lembur (masuk non-bonus): {formatRupiah(summaryTotals.totalOvertime)}
                    </p>
                  )}
                </div>
              </div>

              {/* Card 4: JUMLAH STAF */}
              <div className="bg-white p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 shadow-sm flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shrink-0">
                  <Users size={22} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-800 uppercase truncate">Jumlah Staf</p>
                  <p className="text-xl font-black text-emerald-900 mt-0.5">
                    {selectedCompanyTotals ? selectedCompanyTotals.staffCount : summaryTotals.staffCount} Orang
                  </p>
                </div>
              </div>
            </div>
          )}

          {payrollData.length > 0 && (
            <section className="bg-white rounded-2xl border border-suka-gray-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-suka-gray-100">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-black text-suka-brown">Rekap Beban Gaji per PT</h2>
                    <p className="text-xs text-suka-gray-500 mt-1">THP Non-Bonus dipisahkan dari Sales Bonus agar sejajar dengan OPEX. Klik baris PT untuk memfilter kartu &amp; tabel.</p>
                  </div>
                  {selectedCompany && (
                    <button
                      type="button"
                      onClick={() => setSelectedCompany('')}
                      className="text-xs font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                    >
                      Reset Filter PT
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-suka-cream/50 text-suka-gray-600 text-xs uppercase">
                    <tr>
                      <th className="text-left px-5 py-3">Badan Usaha</th>
                      <th className="text-right px-5 py-3">Karyawan</th>
                      <th className="text-right px-5 py-3">Gapok</th>
                      <th className="text-right px-5 py-3">THP Non-Bonus</th>
                      <th className="text-right px-5 py-3">Sales Bonus</th>
                      <th className="text-right px-5 py-3">Total THP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {companyPayrollTotals.map(([companyKey, totals]) => {
                      const isSelected = selectedCompany.toLowerCase() === totals.companyName.toLowerCase()
                      return (
                        <tr
                          key={companyKey}
                          onClick={() => setSelectedCompany(isSelected ? '' : totals.companyName)}
                          className={`border-t border-suka-gray-100 cursor-pointer transition-colors ${
                            isSelected ? 'bg-amber-100/70 font-bold' : 'hover:bg-amber-50/40'
                          }`}
                          title={`Klik untuk memfilter karyawan ${totals.companyName}`}
                        >
                          <td className="px-5 py-3 font-bold text-suka-ink flex items-center gap-2">
                            <span>{totals.companyName}</span>
                            {isSelected && (
                              <span className="text-[10px] bg-amber-700 text-white font-semibold px-2 py-0.5 rounded-full">
                                Filter Aktif
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right">{totals.staffCount} orang</td>
                          <td className="px-5 py-3 text-right font-mono text-suka-gray-700">{formatRupiah(totals.basicAmount)}</td>
                          <td className="px-5 py-3 text-right font-mono font-bold text-suka-ink">{formatRupiah(totals.routineAmount)}</td>
                          <td className="px-5 py-3 text-right font-mono text-emerald-700">
                            {totals.salesBonusAmount > 0 ? formatRupiah(totals.salesBonusAmount) : <span className="text-suka-gray-400">—</span>}
                          </td>
                          <td className="px-5 py-3 text-right font-mono font-black">{formatRupiah(totals.amount)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot className="bg-suka-cream/30 font-black">
                    <tr>
                      <td className="px-5 py-3">Total</td>
                      <td className="px-5 py-3 text-right">
                        <div>{summaryTotals.staffCount} orang</div>
                        {companyPayrollSummary.zeroThpCount > 0 && (
                          <div className="text-[11px] font-normal text-suka-gray-500">
                            ({companyPayrollSummary.paidStaffCount} bergaji, {companyPayrollSummary.zeroThpCount} nihil)
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right font-mono">{formatRupiah(summaryTotals.totalGajiPokok)}</td>
                      <td className="px-5 py-3 text-right font-mono">{formatRupiah(summaryTotals.totalGajiRutin)}</td>
                      <td className="px-5 py-3 text-right font-mono text-emerald-700">{formatRupiah(summaryTotals.totalSalesBonus)}</td>
                      <td className="px-5 py-3 text-right font-mono">{formatRupiah(summaryTotals.totalKeseluruhan)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {(companyPayrollSummary.splitStaffCount > 0 || companyPayrollSummary.zeroThpCount > 0) && (
                <div className="px-5 py-3.5 bg-amber-50/70 border-t border-amber-200/60 text-xs text-amber-900 flex items-start gap-2.5">
                  <Info size={16} className="text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-amber-900">Catatan Rekap ({summaryTotals.staffCount} Karyawan):</p>
                    <ul className="list-disc list-inside space-y-1 text-amber-800 text-[11px]">
                      {companyPayrollSummary.splitStaffCount > 0 && (
                        <li>
                          <strong>{companyPayrollSummary.splitStaffCount} staf</strong> beban gajinya dibagi (split cost) ke lebih dari 1 PT{' '}
                          <span className="text-amber-700 font-medium">({companyPayrollSummary.splitStaffNames.join(', ')})</span>, sehingga tercatat di masing-masing PT penanggung.
                        </li>
                      )}
                      {companyPayrollSummary.zeroThpCount > 0 && (
                        <li>
                          <strong>{companyPayrollSummary.zeroThpCount} staf</strong> memiliki THP Rp 0 (belum terisi / nihil){' '}
                          <span className="text-amber-700 font-medium">
                            ({companyPayrollSummary.zeroThpStaffNames.length <= 4
                              ? companyPayrollSummary.zeroThpStaffNames.join(', ')
                              : `${companyPayrollSummary.zeroThpStaffNames.slice(0, 3).join(', ')}, dkk (+${companyPayrollSummary.zeroThpStaffNames.length - 3})`})
                          </span>, sehingga tidak masuk beban PT mana pun di bulan ini.
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Table */}
          {loadingPayroll ? (
            <div className="flex justify-center p-12">
              <Spinner />
            </div>
          ) : (
            <PayrollTable
              rows={filteredPayrollData}
              onEdit={setEditingSlip}
              onFinalizeSlip={handleFinalizeSlip}
              onEditBonus={setEditingBonus}
              onFinalizeBonus={handleFinalizeBonusSlip}
              onDeleteSlip={handleDeleteSlip}
              periodMonth={month}
              periodYear={year}
              selectedOutlet={selectedOutlet}
              onResetOutlet={() => setSelectedOutlet('')}
              selectedCompany={selectedCompany}
              onSelectCompany={setSelectedCompany}
              onGenerate={handleGenerate}
              onSelectPreviousPeriod={handleSelectPreviousPeriod}
              previousPeriodLabel={prevPeriodLabel}
              isGenerating={payrollMutations.generate.isPending}
              systemKasbonStaffIds={systemKasbonStaffIds}
            />
          )}

          {/* Edit Slip Form Modal */}
          {editingSlip && (
            <PayrollSlipForm
              record={editingSlip}
              onSubmit={handleUpdateSlip}
              submitting={payrollMutations.updateSlip.isPending}
              onCancel={() => setEditingSlip(null)}
            />
          )}

          {editingBonus && (
            <EditBonusModal
              record={editingBonus}
              onSubmit={handleUpdateBonus}
              submitting={payrollMutations.updateBonus.isPending}
              onCancel={() => setEditingBonus(null)}
            />
          )}

          {/* Bulk WhatsApp Modal */}
          {showBulkWAModal && (
            <BulkWAModal
              records={filteredPayrollData}
              month={month}
              year={year}
              onClose={() => setShowBulkWAModal(false)}
            />
          )}

          {/* Kasbon Guard Modal */}
          <KasbonGuardModal
            isOpen={showKasbonGuard}
            onClose={() => {
              setShowKasbonGuard(false)
              setGuardTargetStaff(null)
            }}
            pendingKasbons={
              guardTargetStaff
                ? pendingKasbons.filter((k) => k.staff_id === guardTargetStaff.id)
                : pendingKasbons
            }
            targetStaffName={guardTargetStaff?.name}
            onProceedAnyway={
              guardTargetStaff
                ? () => {
                    const targetSlip = payrollData.find((s) => s.staff_id === guardTargetStaff.id)
                    setShowKasbonGuard(false)
                    setGuardTargetStaff(null)
                    // Tetap tampilkan ringkasan & konfirmasi sebelum gaji slip ini dikunci.
                    if (targetSlip) setSlipKonfirmasi({ jenis: 'gaji', slip: targetSlip })
                  }
                : () => {
                    // Tetap tampilkan ringkasan & konfirmasi sebelum gaji dikunci.
                    setShowKasbonGuard(false)
                    setShowFinalizeConfirm(true)
                  }
            }
          />

          {/* Finalize Confirmation Guard Modal */}
          <FinalizeConfirmModal
            isOpen={showFinalizeConfirm}
            onClose={() => setShowFinalizeConfirm(false)}
            onConfirm={() => {
              setShowFinalizeConfirm(false)
              executeFinalizeAll()
            }}
            isPending={payrollMutations.finalizeAll.isPending || payrollMutations.finalizeBonus.isPending}
            periodText={`${MONTHS[month - 1]} ${year}`}
            mode={finalSekaligus ? 'gajiBonus' : 'gaji'}
            totalSlips={ringkasanFinalisasi.jumlah}
            totalGaji={ringkasanFinalisasi.gaji}
            totalBonus={finalSekaligus ? ringkasanFinalisasi.bonusSekaligus : ringkasanFinalisasi.bonus}
            slipBonus={finalSekaligus ? ringkasanFinalisasi.slipBonusSekaligus : undefined}
            totalKasbonDeduction={ringkasanFinalisasi.kasbon}
          />

          <FinalizeConfirmModal
            isOpen={showBonusConfirm}
            onClose={() => setShowBonusConfirm(false)}
            onConfirm={executeFinalizeBonusAll}
            isPending={payrollMutations.finalizeBonus.isPending}
            periodText={`${MONTHS[month - 1]} ${year}`}
            mode="bonus"
            totalSlips={slipBonusDraft.length}
            totalGaji={0}
            totalBonus={ringkasanBonus.bonus}
            totalKasbonDeduction={0}
            slipDilewati={ringkasanBonus.dilewati}
          />

          {slipKonfirmasi && (
            <FinalizeConfirmModal
              isOpen
              onClose={() => setSlipKonfirmasi(null)}
              onConfirm={() => {
                const { jenis, slip } = slipKonfirmasi
                if (jenis === 'bonus') {
                  executeFinalizeBonusSlip(slip)
                } else {
                  setSlipKonfirmasi(null)
                  executeFinalizeSlip(slip.id, slip.outlet_staff?.name || 'staf')
                }
              }}
              isPending={
                slipKonfirmasi.jenis === 'bonus'
                  ? payrollMutations.finalizeBonus.isPending
                  : payrollMutations.finalizeSlip.isPending
              }
              periodText={`${MONTHS[month - 1]} ${year}`}
              mode={slipKonfirmasi.jenis}
              namaStaf={slipKonfirmasi.slip.outlet_staff?.name || 'staf'}
              totalSlips={1}
              totalGaji={nominalTermin(slipKonfirmasi.slip).gaji}
              totalBonus={nominalTermin(slipKonfirmasi.slip).bonus}
              totalKasbonDeduction={getPayrollBreakdown(slipKonfirmasi.slip).cashAdvanceDeduction}
            />
          )}
        </div>
    </div>
  )
}

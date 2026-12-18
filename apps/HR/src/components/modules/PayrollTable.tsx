'use client'

import { useState, useMemo } from 'react'
import { Button, Spinner } from '@suka/design-system'
import {
  Eye,
  Edit2,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Calendar,
  Building2,
  Trash2,
} from 'lucide-react'
import type { PayrollRecord } from '@/lib/types'
import { formatRupiah } from '@/lib/format'
import { Select } from '@/components/ui/Select'
import { SalarySlipModal } from './SalarySlipModal'
import { getPayrollBreakdown } from '@/lib/payrollBreakdown'
import { isRendyOrDeveloperStaff } from '@/lib/staffFilters'
import { isOjtStaff } from '@/lib/ojtPayrollValidation'
import { DEFAULT_PAYROLL_ALLOCATION, normalizePayrollAllocations, splitPayrollBreakdown } from '@/lib/payrollAllocation'
import { useEntitas } from '@/hooks/useEntitas'
import { statusBayarSlip, type NadaBadge } from '@/lib/payroll/statusBayar'

const NADA_BADGE_BAYAR: Record<NadaBadge, string> = {
  abu: 'bg-white text-stone-500 border-stone-200',
  kuning: 'bg-amber-50 text-amber-700 border-amber-200',
  hijau: 'bg-emerald-600 text-white border-emerald-600',
  netral: 'bg-white text-suka-gray-500 border-dashed border-suka-gray-300',
}

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
]

type SortField =
  | 'name'
  | 'outlet'
  | 'basicSalary'
  | 'allowances'
  | 'bonus'
  | 'deductions'
  | 'takeHomePay'
  | 'status'

type SortDirection = 'asc' | 'desc'

function getCleanBonusNote(slip: PayrollRecord, b: ReturnType<typeof getPayrollBreakdown>): string | null {
  if (b.overtime === 0 && b.salesBonus === 0) return null

  const parts: string[] = []
  if (b.overtime > 0) parts.push(`Lembur: ${formatRupiah(b.overtime)}`)
  if (b.salesBonus > 0) {
    const isRewardAbsensi = slip.bonus_note?.toLowerCase().includes('reward absensi')
    parts.push(isRewardAbsensi ? `Reward: ${formatRupiah(b.salesBonus)}` : `Bonus: ${formatRupiah(b.salesBonus)}`)
  }
  return parts.join(' • ') || null
}

function getCleanDeductionNote(b: ReturnType<typeof getPayrollBreakdown>): string | null {
  if (b.totalDeductions === 0) return null

  const parts: string[] = []
  if (b.cashAdvanceDeduction > 0) parts.push(`Kasbon: ${formatRupiah(b.cashAdvanceDeduction)}`)
  if (b.lateDeduction > 0) {
    parts.push(`Telat ${b.lateMinutes > 0 ? `(${b.lateMinutes}m): ` : ': '}${formatRupiah(b.lateDeduction)}`)
  }
  if (b.bpjsDeduction > 0) parts.push(`BPJS: ${formatRupiah(b.bpjsDeduction)}`)
  if (b.otherDeduction > 0) parts.push(`Lainnya: ${formatRupiah(b.otherDeduction)}`)

  return parts.join(' • ') || null
}

function SortHeader({
  label,
  field,
  currentField,
  currentDirection,
  onSort,
  align = 'left',
  className = '',
}: {
  label: string
  field: SortField
  currentField: SortField | null
  currentDirection: SortDirection
  onSort: (field: SortField) => void
  align?: 'left' | 'right' | 'center'
  className?: string
}) {
  const isActive = currentField === field

  return (
    <th
      onClick={() => onSort(field)}
      className={`px-4 py-3.5 select-none cursor-pointer hover:bg-amber-100/60 transition-colors group ${className}`}
      title={`Klik untuk mengurutkan berdasarkan ${label}`}
    >
      <div
        className={`flex items-center gap-1.5 ${
          align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'
        }`}
      >
        <span className={isActive ? 'text-suka-orange font-black' : ''}>{label}</span>
        <span
          className={`transition-colors ${
            isActive ? 'text-suka-orange' : 'text-stone-300 group-hover:text-stone-500'
          }`}
        >
          {isActive ? (
            currentDirection === 'asc' ? (
              <ArrowUp size={13} className="stroke-[2.5]" />
            ) : (
              <ArrowDown size={13} className="stroke-[2.5]" />
            )
          ) : (
            <ArrowUpDown size={12} />
          )}
        </span>
      </div>
    </th>
  )
}

export interface PayrollTableProps {
  rows: PayrollRecord[]
  onEdit: (slip: PayrollRecord) => void
  onFinalizeSlip?: (id: string) => void
  /** Slip gaji final + bonus belum final: ubah bonus (termin tgl 3). */
  onEditBonus?: (slip: PayrollRecord) => void
  onFinalizeBonus?: (slip: PayrollRecord) => void
  onDeleteSlip?: (slip: PayrollRecord) => void
  periodMonth?: number
  periodYear?: number
  selectedOutlet?: string
  onResetOutlet?: () => void
  selectedCompany?: string
  onSelectCompany?: (company: string) => void
  onGenerate?: () => void
  onSelectPreviousPeriod?: () => void
  previousPeriodLabel?: string
  isGenerating?: boolean
  systemKasbonStaffIds?: Set<string>
}

export function PayrollTable({
  rows,
  onEdit,
  onFinalizeSlip,
  onEditBonus,
  onFinalizeBonus,
  onDeleteSlip,
  periodMonth,
  periodYear,
  selectedOutlet,
  onResetOutlet,
  selectedCompany: propsSelectedCompany,
  onSelectCompany,
  onGenerate,
  onSelectPreviousPeriod,
  previousPeriodLabel,
  isGenerating = false,
  systemKasbonStaffIds,
}: PayrollTableProps) {
  const [selectedSlip, setSelectedSlip] = useState<PayrollRecord | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [internalCompany, setInternalCompany] = useState('')
  const [sortField, setSortField] = useState<SortField | null>(null)
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')

  const { data: daftarEntitas } = useEntitas()
  const activeCompany = propsSelectedCompany !== undefined ? propsSelectedCompany : internalCompany
  const setActiveCompany = onSelectCompany || setInternalCompany

  const companyOptions = useMemo(() => {
    const set = new Set<string>(daftarEntitas.map((e) => e.nama))
    rows.forEach((r) => {
      const allocs = normalizePayrollAllocations(r.payroll_allocations || DEFAULT_PAYROLL_ALLOCATION)
      allocs.forEach((a) => {
        if (a.company_name.trim() && a.percentage > 0) {
          set.add(a.company_name.trim())
        }
      })
    })

    return [
      { label: 'Semua PT', value: '' },
      ...Array.from(set).map((name) => ({
        label: name,
        value: name,
        icon: <Building2 size={14} className="text-amber-800" />,
      })),
    ]
  }, [rows, daftarEntitas])

  // Pre-calculate breakdown & searchable values
  const processedRows = useMemo(() => {
    return rows.map((r) => {
      const b = getPayrollBreakdown(r)
      const totalTunjangan =
        b.mealAllowance + b.transportAllowance + b.communicationAllowance + b.positionAllowance
      const totalBonus = b.overtime + b.salesBonus
      const outletName = isRendyOrDeveloperStaff(r.outlet_staff as any)
        ? 'Kantor Pusat'
        : r.outlet_staff?.outlets?.name || 'Pusat'
      const staffName = r.outlet_staff?.name || 'Staff'
      const roleName = r.outlet_staff?.role?.replace('_', ' ') || ''

      const allocations = normalizePayrollAllocations(r.payroll_allocations || DEFAULT_PAYROLL_ALLOCATION)

      return {
        record: r,
        b,
        totalTunjangan,
        totalBonus,
        outletName,
        staffName,
        roleName,
        allocations,
      }
    })
  }, [rows])

  // Filter & Sort
  const filteredAndSortedRows = useMemo(() => {
    let list = processedRows

    // 1. Filter Nama / Jabatan / Outlet / PT
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      list = list.filter(
        (item) =>
          item.staffName.toLowerCase().includes(q) ||
          item.roleName.toLowerCase().includes(q) ||
          item.outletName.toLowerCase().includes(q) ||
          item.allocations.some((a) => a.company_name.toLowerCase().includes(q))
      )
    }

    // 2. Filter Alokasi PT
    if (activeCompany) {
      const targetCompany = activeCompany.toLowerCase().trim()
      list = list.filter((item) =>
        item.allocations.some(
          (a) =>
            (a.company_name.toLowerCase().trim() === targetCompany ||
              a.company_name.toLowerCase().includes(targetCompany) ||
              targetCompany.includes(a.company_name.toLowerCase().trim())) &&
            a.percentage > 0
        )
      )
    }

    // 2. Sort
    if (sortField) {
      list = [...list].sort((a, b) => {
        let valA: string | number = 0
        let valB: string | number = 0

        switch (sortField) {
          case 'name':
            valA = a.staffName.toLowerCase()
            valB = b.staffName.toLowerCase()
            break
          case 'outlet':
            valA = a.outletName.toLowerCase()
            valB = b.outletName.toLowerCase()
            break
          case 'basicSalary':
            valA = a.b.basicSalary
            valB = b.b.basicSalary
            break
          case 'allowances':
            valA = a.totalTunjangan
            valB = b.totalTunjangan
            break
          case 'bonus':
            valA = a.totalBonus
            valB = b.totalBonus
            break
          case 'deductions':
            valA = a.b.totalDeductions
            valB = b.b.totalDeductions
            break
          case 'takeHomePay':
            valA = a.b.takeHomePay
            valB = b.b.takeHomePay
            break
          case 'status':
            valA = a.record.status
            valB = b.record.status
            break
        }

        if (typeof valA === 'string' && typeof valB === 'string') {
          const cmp = valA.localeCompare(valB)
          return sortDirection === 'asc' ? cmp : -cmp
        } else {
          const numA = Number(valA) || 0
          const numB = Number(valB) || 0
          return sortDirection === 'asc' ? numA - numB : numB - numA
        }
      })
    }

    return list
  }, [processedRows, searchQuery, activeCompany, sortField, sortDirection])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc')
      } else {
        setSortField(null)
        setSortDirection('asc')
      }
    } else {
      setSortField(field)
      // Numeric values default to desc (highest first), text defaults to asc (A-Z)
      if (['basicSalary', 'allowances', 'bonus', 'deductions', 'takeHomePay'].includes(field)) {
        setSortDirection('desc')
      } else {
        setSortDirection('asc')
      }
    }
  }

  return (
    <>
      {/* ── Search & Filter Controls Toolbar ── */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 p-3.5 bg-white rounded-2xl border border-suka-gray-200 shadow-2xs mb-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 max-w-2xl">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-suka-gray-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama staf, jabatan, outlet, atau PT..."
              className="w-full pl-10 pr-9 py-2 text-xs sm:text-sm rounded-xl border border-suka-gray-200 focus:border-suka-orange focus:ring-2 focus:ring-suka-orange/20 outline-none text-suka-ink transition-all placeholder:text-suka-gray-400 font-medium bg-stone-50/50 focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-0.5 rounded-full transition-colors cursor-pointer"
                title="Hapus pencarian"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Filter Alokasi PT */}
          <div className="w-full sm:w-60 shrink-0">
            <Select
              options={companyOptions}
              value={activeCompany}
              onChange={(val) => setActiveCompany(val)}
              placeholder="Semua Alokasi PT"
              className="w-full"
            />
          </div>

          {activeCompany && (
            <button
              type="button"
              onClick={() => setActiveCompany('')}
              className="px-2.5 py-2 text-xs font-semibold text-stone-500 hover:text-suka-brown bg-stone-50 hover:bg-stone-100 border border-stone-200 rounded-xl transition-colors cursor-pointer shrink-0"
              title="Reset Filter PT"
            >
              Reset PT
            </button>
          )}
        </div>

        {/* Counter & Reset Sorting */}
        <div className="flex items-center gap-2 self-end lg:self-center">
          {(sortField || activeCompany || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSortField(null)
                setSortDirection('asc')
                setActiveCompany('')
                setSearchQuery('')
              }}
              className="text-xs font-semibold text-stone-500 hover:text-suka-brown px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              Reset Filter
            </button>
          )}
          <span className="text-xs font-semibold text-stone-600 px-3.5 py-1.5 rounded-xl bg-stone-50 border border-stone-200">
            Menampilkan <strong className="text-suka-brown font-mono font-bold">{filteredAndSortedRows.length}</strong>{' '}
            dari <strong className="text-stone-700 font-mono font-bold">{rows.length}</strong> Staf
          </span>
        </div>
      </div>

      {/* ── Table Container ── */}
      <div className="overflow-hidden rounded-2xl border border-suka-gray-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[1180px]">
            <thead className="border-b border-suka-gray-200 bg-[#FDF9F3] text-suka-brown font-bold text-xs uppercase tracking-wider">
              <tr>
                <SortHeader
                  label="Nama & Jabatan"
                  field="name"
                  currentField={sortField}
                  currentDirection={sortDirection}
                  onSort={handleSort}
                  className="whitespace-nowrap min-w-[190px]"
                />
                <SortHeader
                  label="Outlet"
                  field="outlet"
                  currentField={sortField}
                  currentDirection={sortDirection}
                  onSort={handleSort}
                  className="whitespace-nowrap min-w-[170px]"
                />
                <th className="px-4 py-3.5 whitespace-nowrap min-w-[200px]">Alokasi PT</th>
                <SortHeader
                  label="Gaji Pokok"
                  field="basicSalary"
                  currentField={sortField}
                  currentDirection={sortDirection}
                  onSort={handleSort}
                  align="right"
                  className="whitespace-nowrap min-w-[125px]"
                />
                <SortHeader
                  label="Tunjangan"
                  field="allowances"
                  currentField={sortField}
                  currentDirection={sortDirection}
                  onSort={handleSort}
                  align="right"
                  className="whitespace-nowrap min-w-[115px]"
                />
                <SortHeader
                  label="Bonus / OT"
                  field="bonus"
                  currentField={sortField}
                  currentDirection={sortDirection}
                  onSort={handleSort}
                  align="right"
                  className="whitespace-nowrap min-w-[165px]"
                />
                <SortHeader
                  label="Potongan"
                  field="deductions"
                  currentField={sortField}
                  currentDirection={sortDirection}
                  onSort={handleSort}
                  align="right"
                  className="whitespace-nowrap min-w-[175px]"
                />
                <SortHeader
                  label="Total Bersih (THP)"
                  field="takeHomePay"
                  currentField={sortField}
                  currentDirection={sortDirection}
                  onSort={handleSort}
                  align="right"
                  className="whitespace-nowrap min-w-[145px]"
                />
                <SortHeader
                  label="Status"
                  field="status"
                  currentField={sortField}
                  currentDirection={sortDirection}
                  onSort={handleSort}
                  align="center"
                  className="whitespace-nowrap min-w-[95px]"
                />
                <th className="px-4 py-3.5 whitespace-nowrap text-right min-w-[115px]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-suka-gray-100">
              {filteredAndSortedRows.map(({ record: r, b, totalTunjangan, totalBonus, outletName, staffName, roleName }) => {
                const cleanBonus = getCleanBonusNote(r, b)
                const cleanDeduction = getCleanDeductionNote(b)
                const isKasbonManual = b.cashAdvanceDeduction > 0 && !!systemKasbonStaffIds && !systemKasbonStaffIds.has(r.staff_id)
                const isKasbonSystem = b.cashAdvanceDeduction > 0 && !!systemKasbonStaffIds?.has(r.staff_id)

                const isStaffOjt = isOjtStaff(r.outlet_staff as any)
                const companyAllocations = splitPayrollBreakdown(
                  b,
                  normalizePayrollAllocations(r.payroll_allocations || DEFAULT_PAYROLL_ALLOCATION)
                )

                return (
                  <tr key={r.id} className="hover:bg-amber-50/30 transition-colors">
                    <td className="px-4 py-3 align-middle">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-suka-ink text-sm leading-tight">{staffName}</span>
                        {isStaffOjt && (
                          <span
                            className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200"
                            title="On the Job Training (Gaji Pokok Prorata Rp 2.000.000/26 x Kehadiran)"
                          >
                            OJT
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-suka-brown font-semibold uppercase mt-0.5">
                        {roleName}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle text-xs font-semibold text-gray-700">
                      {outletName}
                    </td>
                    <td className="px-4 py-3 align-middle text-xs">
                      <div className="space-y-1">
                        {companyAllocations.map((allocation) => (
                          <div key={allocation.company_name} className="flex items-center justify-between gap-3 whitespace-nowrap">
                            <span className="font-semibold text-gray-700">
                              {allocation.company_name} <span className="text-gray-500">({allocation.label})</span>
                            </span>
                            <span className="font-mono font-bold text-suka-brown">{formatRupiah(allocation.amount)}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle text-right text-xs font-mono font-medium text-gray-800 tabular-nums whitespace-nowrap">
                      <div>{formatRupiah(b.basicSalary)}</div>
                      {isStaffOjt && (
                        <div className="text-[10px] text-indigo-600 font-sans font-semibold">
                          Prorata OJT
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-middle text-right text-xs font-mono font-medium text-gray-800 tabular-nums whitespace-nowrap">
                      {totalTunjangan > 0 ? (
                        formatRupiah(totalTunjangan)
                      ) : (
                        <span className="text-stone-400 font-sans">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-middle text-right text-xs font-mono font-medium text-emerald-700 tabular-nums">
                      {totalBonus > 0 ? (
                        <div>
                          <div className="font-bold whitespace-nowrap">+{formatRupiah(totalBonus)}</div>
                          {cleanBonus && (
                            <div
                              className="text-[10px] text-stone-500 font-sans font-normal leading-tight mt-0.5"
                              title={cleanBonus}
                            >
                              {cleanBonus}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-stone-400 font-sans">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-middle text-right text-xs font-mono font-medium tabular-nums">
                      {b.totalDeductions > 0 ? (
                        <div>
                          <div className="font-bold whitespace-nowrap">
                            <span
                              className={
                                isKasbonManual
                                  ? 'text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-300 font-bold'
                                  : 'text-red-600'
                              }
                            >
                              -{formatRupiah(b.totalDeductions)}
                            </span>
                          </div>
                          {cleanDeduction && (
                            <div
                              className="text-[10px] text-stone-500 font-sans font-normal leading-tight mt-1"
                              title={cleanDeduction}
                            >
                              {cleanDeduction}
                            </div>
                          )}
                          {isKasbonManual && (
                            <div className="flex items-center justify-end mt-1">
                              <span
                                className="inline-flex items-center gap-1 rounded bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide shadow-2xs"
                                title="Potongan kasbon ini tidak tercatat di Modul Kasbon Sistem (Hasil Injeksi Excel / Input Manual)"
                              >
                                <AlertCircle size={10} className="text-amber-700 shrink-0" />
                                <span>Injeksi Excel</span>
                              </span>
                            </div>
                          )}
                          {isKasbonSystem && (
                            <div className="flex items-center justify-end mt-1">
                              <span
                                className="inline-flex items-center gap-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-300 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide shadow-2xs"
                                title="Potongan kasbon resmi tersinkronisasi dari Modul Kasbon Sistem."
                              >
                                <CheckCircle2 size={10} className="text-emerald-600 shrink-0" />
                                <span>Kasbon Sistem</span>
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-stone-400 font-sans">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-middle text-right text-xs font-mono font-black text-suka-brown tabular-nums whitespace-nowrap">
                      {formatRupiah(b.takeHomePay)}
                    </td>
                    <td className="px-4 py-3 align-middle text-center whitespace-nowrap">
                      {r.status === 'finalized' ? (
                        <div className="flex flex-col items-center gap-1">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                            Gaji Final
                          </span>
                          {r.bonus_status === 'final' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                              Bonus Final
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-sky-700 border border-sky-200">
                              Bonus Draft
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-600 border border-stone-200">
                          Draft
                        </span>
                      )}
                      {(() => {
                        const bayar = statusBayarSlip(r)
                        if (!bayar) return null
                        return (
                          <div className="mt-1">
                            <span
                              title={bayar.keterangan}
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${NADA_BADGE_BAYAR[bayar.nada]}`}
                            >
                              {bayar.label}
                            </span>
                          </div>
                        )
                      })()}
                    </td>
                    <td className="px-4 py-3 align-middle text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedSlip(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900 shadow-2xs hover:bg-amber-100 transition-all cursor-pointer"
                          title="Cetak PDF / Kirim WhatsApp"
                        >
                          <Eye size={13} />
                          <span>Slip</span>
                        </button>
                        {r.status === 'finalized' && r.bonus_status !== 'final' && (
                          <>
                            {onEditBonus && (
                              <button
                                onClick={() => onEditBonus(r)}
                                className="inline-flex items-center gap-1 rounded-lg border border-suka-gray-200 bg-white px-2.5 py-1 text-xs font-bold text-suka-ink shadow-2xs hover:bg-stone-50 transition-all cursor-pointer"
                                title="Ubah lembur & bonus (cair tgl 3). Gaji sudah terkunci."
                              >
                                <Edit2 size={13} />
                                <span>Bonus</span>
                              </button>
                            )}
                            {onFinalizeBonus && (
                              <button
                                onClick={() => onFinalizeBonus(r)}
                                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-bold text-sky-800 shadow-2xs hover:bg-sky-100 transition-all cursor-pointer"
                                title="Kunci bonus slip ini supaya finance bisa mencairkannya tgl 3"
                              >
                                <CheckCircle2 size={13} />
                                <span>Final Bonus</span>
                              </button>
                            )}
                          </>
                        )}
                        {r.status !== 'finalized' && (
                          <>
                            <button
                              onClick={() => onEdit(r)}
                              className="inline-flex items-center gap-1 rounded-lg border border-suka-gray-200 bg-white px-2.5 py-1 text-xs font-bold text-suka-ink shadow-2xs hover:bg-stone-50 transition-all cursor-pointer"
                              title="Edit Komponen Gaji"
                            >
                              <Edit2 size={13} />
                              <span>Edit</span>
                            </button>
                            {onFinalizeSlip && (
                              <button
                                onClick={() => onFinalizeSlip(r.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-800 shadow-2xs hover:bg-emerald-100 transition-all cursor-pointer"
                                title="Finalisasi GAJI slip ini (cair tgl 1; otomatis potong saldo kasbon jika ada). Bonus difinalisasi terpisah."
                              >
                                <CheckCircle2 size={13} />
                                <span>Final Gaji</span>
                              </button>
                            )}
                            {onDeleteSlip && (
                              <button
                                onClick={() => onDeleteSlip(r)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-bold text-rose-700 shadow-2xs hover:bg-rose-100 transition-all cursor-pointer"
                                title="Hapus Slip Draft Ini"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}

              {filteredAndSortedRows.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-14 text-center">
                    {searchQuery ? (
                      <div className="space-y-2 max-w-sm mx-auto">
                        <p className="text-sm font-semibold text-suka-ink">
                          Tidak ada staf yang cocok dengan pencarian{' '}
                          <strong className="text-suka-brown font-bold">"{searchQuery}"</strong>
                        </p>
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="inline-flex items-center gap-1 text-xs text-suka-orange hover:text-suka-brown font-bold cursor-pointer transition-colors"
                        >
                          <X size={13} />
                          <span>Hapus filter pencarian</span>
                        </button>
                      </div>
                    ) : selectedOutlet ? (
                      <div className="space-y-3 max-w-md mx-auto py-4">
                        <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200/60">
                          <Building2 size={24} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-suka-ink">
                            Belum Ada Slip Gaji untuk Outlet Terpilih
                          </p>
                          <p className="text-xs text-suka-gray-500 mt-1">
                            Tidak ada data staf untuk outlet ini pada periode{' '}
                            {periodMonth ? MONTHS[periodMonth - 1] : ''} {periodYear || ''}.
                          </p>
                        </div>
                        {onResetOutlet && (
                          <button
                            type="button"
                            onClick={onResetOutlet}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-suka-gray-100 hover:bg-suka-gray-200 text-xs font-bold text-suka-brown cursor-pointer transition-colors"
                          >
                            <span>Tampilkan Semua Outlet</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="py-6 px-4 flex flex-col items-center justify-center text-center max-w-md mx-auto">
                        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3.5 border border-amber-200/60 shadow-xs">
                          <Sparkles size={28} />
                        </div>
                        <h3 className="text-base font-extrabold text-suka-ink">
                          Belum Ada Slip Gaji Periode {periodMonth ? MONTHS[periodMonth - 1] : ''} {periodYear || ''}
                        </h3>
                        <p className="text-xs text-suka-gray-500 mt-1.5 leading-relaxed">
                          Data slip gaji untuk periode ini belum di-generate ke database. Anda dapat men-generate slip baru sekarang, atau beralih ke periode sebelumnya.
                        </p>

                        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
                          {onGenerate && (
                            <Button
                              type="button"
                              onClick={onGenerate}
                              disabled={isGenerating}
                              className="bg-suka-orange hover:bg-suka-orange/90 text-white text-xs font-bold rounded-xl flex items-center gap-2 px-4 py-2.5 shadow-sm cursor-pointer"
                            >
                              {isGenerating ? <Spinner size={14} /> : <Sparkles size={14} />}
                              <span>Generate Slip {periodMonth ? MONTHS[periodMonth - 1] : ''} {periodYear || ''}</span>
                            </Button>
                          )}

                          {onSelectPreviousPeriod && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={onSelectPreviousPeriod}
                              className="border-suka-gray-300 text-suka-ink hover:bg-suka-gray-50 text-xs font-bold rounded-xl flex items-center gap-1.5 px-3.5 py-2.5 cursor-pointer"
                            >
                              <Calendar size={14} className="text-suka-gray-500" />
                              <span>Buka Periode {previousPeriodLabel || 'Sebelumnya'}</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedSlip && (
        <SalarySlipModal
          slip={selectedSlip}
          onClose={() => setSelectedSlip(null)}
          isKasbonManual={
            getPayrollBreakdown(selectedSlip).cashAdvanceDeduction > 0 &&
            !!systemKasbonStaffIds &&
            !systemKasbonStaffIds.has(selectedSlip.staff_id)
          }
        />
      )}
    </>
  )
}

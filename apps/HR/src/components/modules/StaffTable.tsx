'use client'

import { useState, useMemo, useEffect } from 'react'
import { Avatar, Button } from '@suka/design-system'
import {
  Edit,
  KeyRound,
  Trash2,
  Eye,
  X,
  Wallet,
  User,
  PhoneCall,
  FileText,
  Sparkles,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ArrowLeftRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  Users,
  Building2,
  ShieldX,
  History,
  UserPlus,
  PowerOff,
} from 'lucide-react'
import { StatusToggle } from './StatusToggle'
import { bisaDitugaskan } from '@/lib/outletPenugasan'
import { getStaffActivityLogs, type StaffActivityLogRecord } from '@/app/actions/users'
import type { StaffRow, StaffStatus, StaffSortKey, SortOrder, AccountCategory, Outlet } from '@/lib/types'
import { ACCOUNT_CATEGORY_LABELS } from '@/lib/types'
import { formatRupiah } from '@/lib/format'
import { isRendyOrDeveloperStaff, KANTOR_PUSAT_ID } from '@/lib/staffFilters'
import { DEFAULT_PAYROLL_ALLOCATION, getComponentAllocationCompany, getMainPayrollAllocations, normalizePayrollAllocations } from '@/lib/payrollAllocation'

function statusBadge(status: StaffStatus) {
  const map: Record<StaffStatus, string> = {
    active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    inactive: 'bg-red-50 text-red-700 border-red-200',
    on_leave: 'bg-amber-50 text-amber-700 border-amber-200',
  }
  const label: Record<StaffStatus, string> = { active: 'Aktif', inactive: 'Nonaktif', on_leave: 'Cuti' }
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${map[status]}`}>
      {label[status]}
    </span>
  )
}

function getStaffPayBreakdown(staff: StaffRow) {
  const financials = staff.financials
  const mealAllowance = financials?.allowance_meal ?? financials?.allowance_presence ?? 0
  const basicSalary = financials?.basic_salary ?? 0
  const allowances =
    mealAllowance +
    (financials?.allowance_transport ?? 0) +
    (financials?.allowance_communication ?? 0) +
    (financials?.allowance_position ?? 0)
  const bonus = financials?.sales_bonus ?? 0
  const deductions = (financials?.deduction_kasbon ?? 0) + (financials?.deduction_bpjs ?? 0)
  return { basicSalary, allowances, bonus, deductions, thp: Math.max(0, basicSalary + allowances + bonus - deductions) }
}

function flagStatusBadge(s: StaffRow) {
  const stage = s.onboarding_stage || 'regular'

  return (
    <div className="flex flex-col gap-1 items-start">
      {stage === 'training_7_days' && (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 text-[10px] font-extrabold animate-pulse">
          <Clock size={11} className="text-amber-700 shrink-0" />
          Training (7 Hari)
        </span>
      )}
      {stage === 'ojt' && (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 text-blue-900 border border-blue-300 px-2.5 py-0.5 text-[10px] font-extrabold">
          <Users size={11} className="text-blue-700 shrink-0" />
          Masa OJT
        </span>
      )}
      {stage === 'graduated' && (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 px-2.5 py-0.5 text-[10px] font-extrabold">
          <CheckCircle2 size={11} className="text-emerald-700 shrink-0" />
          Lulus PKWT
        </span>
      )}
      {stage === 'failed' && (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-900 border border-rose-300 px-2.5 py-0.5 text-[10px] font-extrabold">
          <AlertCircle size={11} className="text-rose-700 shrink-0" />
          Gugur
        </span>
      )}
      {stage === 'regular' && (
        <span className="inline-flex items-center rounded-full bg-stone-100 text-stone-700 border border-stone-200 px-2 py-0.5 text-[10px] font-bold">
          Reguler
        </span>
      )}

      {s.role === 'crew' && s.sub_role === 'crew_backup' && (
        <span className="inline-flex items-center gap-1 rounded-md bg-purple-100 text-purple-800 border border-purple-300 px-1.5 py-0.5 text-[9px] font-extrabold">
          Crew Backup
        </span>
      )}
      {s.role === 'crew' && s.sub_role === 'crew_trainee' && (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.5 text-[9px] font-extrabold">
          Trainee
        </span>
      )}
      {s.role === 'crew' && s.sub_role === 'crew_regular' && stage !== 'regular' && (
        <span className="inline-flex items-center text-[9px] font-semibold text-stone-500">
          Crew Reguler
        </span>
      )}
    </div>
  )
}

function categoryBadge(category?: AccountCategory) {
  const cat = category || 'employee'
  if (cat === 'employee') return null

  const map: Record<AccountCategory, { bg: string; label: string }> = {
    employee: { bg: 'bg-stone-100 text-stone-700 border-stone-200', label: 'Karyawan' },
    system_bot: { bg: 'bg-purple-50 text-purple-700 border-purple-200', label: 'Bot / AI' },
    kiosk: { bg: 'bg-cyan-50 text-cyan-700 border-cyan-200', label: 'Kiosk' },
    mitra_owner: { bg: 'bg-indigo-50 text-indigo-700 border-indigo-200', label: 'Mitra Owner' },
    testing: { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Testing' },
  }

  const info = map[cat] || { bg: 'bg-stone-100 text-stone-600 border-stone-200', label: cat }
  return (
    <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${info.bg}`}>
      {info.label}
    </span>
  )
}

export function StaffTable({
  rows,
  outlets = [],
  onEdit,
  onMutateOutlet,
  onResetPassword,
  onToggleStatus,
  onToggleBonus,
  onDelete,
  onHardDelete,
  sortBy,
  sortOrder,
  onSort,
}: {
  rows: StaffRow[]
  outlets?: Outlet[]
  onEdit: (s: StaffRow) => void
  onMutateOutlet?: (s: StaffRow) => void
  onResetPassword: (s: StaffRow) => void
  onToggleStatus: (s: StaffRow, next: StaffStatus) => void
  onToggleBonus?: (s: StaffRow) => void
  onDelete: (s: StaffRow) => void
  onHardDelete?: (s: StaffRow) => void
  sortBy?: StaffSortKey
  sortOrder?: SortOrder
  onSort?: (key: StaffSortKey) => void
}) {
  const [selectedStaff, setSelectedStaff] = useState<StaffRow | null>(null)
  const [activityLogs, setActivityLogs] = useState<StaffActivityLogRecord[]>([])
  const [loadingLogs, setLoadingLogs] = useState<boolean>(false)

  useEffect(() => {
    if (!selectedStaff?.id) {
      setActivityLogs([])
      return
    }
    let active = true
    setLoadingLogs(true)
    getStaffActivityLogs(selectedStaff.id)
      .then((res) => {
        if (active && res.ok) {
          setActivityLogs(res.data || [])
        }
      })
      .finally(() => {
        if (active) setLoadingLogs(false)
      })
    return () => {
      active = false
    }
  }, [selectedStaff?.id])

  const outletMap = useMemo(() => {
    const map = new Map<string, string>()
    outlets?.forEach((o) => map.set(o.id, o.name))
    return map
  }, [outlets])

  const activeBinaanOutletMap = useMemo(() => {
    const map = new Map<string, string>()
    outlets?.forEach((o) => {
      if (o.id === KANTOR_PUSAT_ID) return
      if (!bisaDitugaskan(o)) return
      const upper = o.name.toUpperCase()
      if (upper.includes('KANTOR PUSAT') || upper.includes('GUDANG') || upper === 'SS BACKUP') return
      map.set(o.id, o.name)
    })
    return map
  }, [outlets])

  const getAmOutletNames = (s: StaffRow) => {
    return (s.outlet_ids || [])
      .map((id) => activeBinaanOutletMap.get(id))
      .filter((n): n is string => Boolean(n))
  }

  const getStaffOutletNames = (s: StaffRow) => {
    const list: string[] = []
    if (s.outlets?.name && s.role !== 'regional_manager' && s.role !== 'area_manager') {
      list.push(s.outlets.name)
    }
    if (s.outlet_ids && s.outlet_ids.length > 0) {
      for (const id of s.outlet_ids) {
        const name = outletMap.get(id)
        if (name && !list.includes(name)) {
          list.push(name)
        }
      }
    }
    return list
  }

  const renderOutletCell = (s: StaffRow) => {
    if (isRendyOrDeveloperStaff(s)) {
      return (
        <div>
          <span className="font-bold text-xs text-suka-ink">KANTOR PUSAT</span>
        </div>
      )
    }

    if (s.role === 'regional_manager') {
      return (
        <div>
          <span className="font-bold text-xs text-suka-ink">KANTOR PUSAT</span>
          <div className="text-[10px] font-semibold text-emerald-700">
            Supervisi Seluruh Outlet
          </div>
        </div>
      )
    }

    if (s.role === 'area_manager') {
      const amOutlets = getAmOutletNames(s)

      return (
        <div className="space-y-1">
          <span className="font-bold text-xs text-suka-ink block">KANTOR PUSAT</span>
          {amOutlets.length > 0 ? (
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold text-amber-800 block">
                Binaan ({amOutlets.length} outlet):
              </span>
              <div className="flex flex-col gap-0.5">
                {amOutlets.map((name, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[11px] font-medium text-stone-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                    <span>{name}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <span className="text-[10px] text-suka-gray-500 italic block">Belum ada outlet binaan</span>
          )}
        </div>
      )
    }

    if (s.role === 'crew' && s.sub_role === 'crew_backup') {
      const names = getStaffOutletNames(s)
      const isAll = (outlets.length > 0 && names.length >= outlets.length - 2) || names.length >= 6

      if (isAll) {
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-900 border border-purple-200 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 shrink-0" />
            All outlet (Floating)
          </span>
        )
      }

      return (
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1 text-[10px] font-extrabold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
            <span>Floating ({names.length} outlet)</span>
          </div>
          <div className="flex flex-col gap-0.5">
            {names.map((name, i) => (
              <div key={i} className="flex items-center gap-1.5 text-xs font-semibold text-suka-ink">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-500 shrink-0" />
                <span>{name}</span>
              </div>
            ))}
          </div>
        </div>
      )
    }

    if (s.role === 'leader' && s.outlet_ids && s.outlet_ids.length > 1) {
      const names = getStaffOutletNames(s)
      const isAllOutlets = (outlets.length > 0 && names.length >= outlets.length - 2) || names.length >= 6

      if (isAllOutlets) {
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
            All outlet
          </span>
        )
      }

      return (
        <div className="space-y-1">
          <div className="flex flex-col gap-0.5">
            {names.map((name, i) => (
              <div key={i} className="flex items-center gap-1.5 text-xs font-semibold text-suka-ink">
                <span className="w-1.5 h-1.5 rounded-full bg-suka-orange shrink-0" />
                <span>{name}</span>
              </div>
            ))}
          </div>
        </div>
      )
    }

    return <span>{s.outlets?.name ?? '-'}</span>
  }

  const formatContract = (c?: string | null) => {
    const map: Record<string, string> = {
      permanent: 'Karyawan Tetap',
      contract: 'Karyawan Kontrak (PKWT)',
      intern: 'Magang / Internship',
      daily: 'Harian / Freelance',
    }
    return c ? map[c] || c : '-'
  }

  const renderSortIcon = (columnKey: StaffSortKey) => {
    if (sortBy !== columnKey) {
      return <ArrowUpDown size={13} className="text-stone-400 group-hover:text-suka-orange transition-colors" />
    }
    return sortOrder === 'asc' ? (
      <ArrowUp size={13} className="text-suka-orange font-black" />
    ) : (
      <ArrowDown size={13} className="text-suka-orange font-black" />
    )
  }

  return (
    <div className="relative">
      <div className="overflow-hidden rounded-2xl border border-suka-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-suka-gray-200 bg-[#FDF9F3] text-suka-brown font-bold text-xs uppercase tracking-wider">
              <tr>
                <th
                  onClick={() => onSort?.('name')}
                  className="px-4 py-3.5 cursor-pointer select-none group hover:bg-stone-100/60 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Nama &amp; Username</span>
                    {renderSortIcon('name')}
                  </div>
                </th>
                <th
                  onClick={() => onSort?.('role')}
                  className="px-4 py-3.5 cursor-pointer select-none group hover:bg-stone-100/60 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Role / Jabatan</span>
                    {renderSortIcon('role')}
                  </div>
                </th>
                <th
                  onClick={() => onSort?.('flag_status')}
                  className="px-4 py-3.5 cursor-pointer select-none group hover:bg-stone-100/60 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Flag Status</span>
                    {renderSortIcon('flag_status')}
                  </div>
                </th>
                <th
                  onClick={() => onSort?.('outlet')}
                  className="px-4 py-3.5 cursor-pointer select-none group hover:bg-stone-100/60 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <span>Outlet Penugasan</span>
                    {renderSortIcon('outlet')}
                  </div>
                </th>
                <th className="px-4 py-3.5 whitespace-nowrap">PT Penanggung</th>
                <th className="px-4 py-3.5 text-right whitespace-nowrap min-w-[190px] hidden sm:table-cell">
                  <span title="Estimasi THP dari komponen gaji dan potongan di profil">THP</span>
                </th>
                <th
                  onClick={() => onSort?.('status')}
                  className="px-4 py-3.5 cursor-pointer select-none group hover:bg-stone-100/60 transition-colors text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>Status</span>
                    {renderSortIcon('status')}
                  </div>
                </th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-suka-gray-100">
              {rows.map((s) => (
                <tr key={s.id} className="hover:bg-amber-50/30 transition-colors">
                  <td className="px-4 py-3 font-semibold text-suka-ink">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.name} size={36} />
                      <div>
                        <button
                          type="button"
                          onClick={() => setSelectedStaff(s)}
                          className="text-left font-bold text-suka-ink hover:text-suka-orange transition-colors cursor-pointer block"
                        >
                          {s.name}
                        </button>
                        <div className="text-xs text-suka-gray-500 font-mono">@{s.username ?? '-'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    <div className="flex flex-col gap-1 items-start">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-xs text-suka-brown uppercase">
                          {s.role.replace('_', ' ')}
                        </span>
                        {categoryBadge(s.account_category)}
                      </div>
                      {onToggleBonus && (
                        <button
                          type="button"
                          onClick={() => onToggleBonus(s)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold transition-all cursor-pointer border ${
                            s.is_bonus_eligible === false
                              ? 'bg-stone-100 text-stone-600 border-stone-300 hover:bg-stone-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          }`}
                          title={
                            s.is_bonus_eligible === false
                              ? 'Akun Non-Bonus (Klik untuk aktifkan)'
                              : 'Bonus Aktif (Klik untuk jadikan Non-Bonus)'
                          }
                        >
                          <Sparkles
                            size={10}
                            className={s.is_bonus_eligible === false ? 'text-stone-400' : 'text-emerald-600'}
                          />
                          <span>{s.is_bonus_eligible === false ? 'Non-Bonus' : 'Bonus Aktif'}</span>
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {flagStatusBadge(s)}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-suka-ink">
                    {renderOutletCell(s)}
                  </td>
                  <td className="px-4 py-3 text-xs text-suka-ink">
                    {(() => {
                      const allAlloc = normalizePayrollAllocations(s.financials?.payroll_allocations || DEFAULT_PAYROLL_ALLOCATION)
                      const mainAlloc = getMainPayrollAllocations(allAlloc)
                      const mealCo = getComponentAllocationCompany(allAlloc, 'meal')
                      const kasbonCo = getComponentAllocationCompany(allAlloc, 'kasbon')
                      const bonusCo = getComponentAllocationCompany(allAlloc, 'bonus')
                      return (
                        <div className="space-y-1">
                          {mainAlloc.map((allocation) => (
                            <div key={allocation.company_name} className="whitespace-nowrap">
                              <span className="font-semibold">{allocation.company_name}</span>
                              <span className="ml-1 text-suka-gray-500">{allocation.percentage}%</span>
                            </div>
                          ))}
                          {mealCo && (
                            <div className="whitespace-nowrap text-[11px] text-amber-800">
                              Makan: <span className="font-semibold">{mealCo}</span>
                            </div>
                          )}
                          {bonusCo && (
                            <div className="whitespace-nowrap text-[11px] text-amber-800">
                              Reward/Bonus: <span className="font-semibold">{bonusCo}</span>
                            </div>
                          )}
                          {kasbonCo && (
                            <div className="whitespace-nowrap text-[11px] text-amber-800">
                              Kasbon: <span className="font-semibold">{kasbonCo}</span>
                            </div>
                          )}
                        </div>
                      )
                    })()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[10px] text-stone-600 hidden sm:table-cell" title="Estimasi dari komponen profil; bonus/lembur periode berjalan belum termasuk">
                    {(() => {
                      const breakdown = getStaffPayBreakdown(s)
                      return (
                        <div className="space-y-0.5 whitespace-nowrap">
                          <div className="flex justify-between gap-3"><span>Gapok</span><span>{formatRupiah(breakdown.basicSalary)}</span></div>
                          <div className="flex justify-between gap-3"><span>Tunjangan</span><span>{formatRupiah(breakdown.allowances)}</span></div>
                          {breakdown.bonus > 0 && <div className="flex justify-between gap-3"><span>Bonus</span><span>{formatRupiah(breakdown.bonus)}</span></div>}
                          <div className="flex justify-between gap-3"><span>Potongan</span><span>-{formatRupiah(breakdown.deductions)}</span></div>
                          <div className="flex justify-between gap-3 border-t border-stone-200 pt-0.5 font-black text-stone-800"><span>THP</span><span>{formatRupiah(breakdown.thp)}</span></div>
                        </div>
                      )
                    })()}
                  </td>
                  <td className="px-4 py-3 text-center">{statusBadge(s.status)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end items-center gap-1">
                      <button
                        onClick={() => setSelectedStaff(s)}
                        className="rounded-lg p-2 text-suka-gray-500 hover:bg-suka-cream hover:text-suka-brown transition-colors cursor-pointer"
                        title="Detail Profil Lengkap"
                      >
                        <Eye size={16} />
                      </button>
                      {onMutateOutlet && (
                        <button
                          type="button"
                          onClick={() => onMutateOutlet(s)}
                          className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                          title={
                            s.role === 'area_manager'
                              ? 'Rotasi / Pergeseran Outlet Binaan AM'
                              : 'Mutasi / Pindah Cabang Outlet'
                          }
                        >
                          <ArrowLeftRight size={16} />
                        </button>
                      )}
                      <button
                        onClick={() => onEdit(s)}
                        className="rounded-lg p-2 text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                        title="Edit Profil"
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => onResetPassword(s)}
                        className="rounded-lg p-2 text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer"
                        title="Reset Password"
                      >
                        <KeyRound size={16} />
                      </button>
                      <StatusToggle status={s.status} onToggle={(next) => onToggleStatus(s, next)} />
                      <button
                        onClick={() => onDelete(s)}
                        className="rounded-lg p-2 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        title="Hapus Staf (Smart: arsip jika ada riwayat)"
                      >
                        <Trash2 size={16} />
                      </button>
                      {onHardDelete && (
                        <button
                          onClick={() => onHardDelete(s)}
                          className="rounded-lg p-2 text-rose-900 hover:bg-rose-100 transition-colors cursor-pointer"
                          title="Hard Delete Permanen (Paksa hapus data — TIDAK DAPAT DIBATALKAN)"
                        >
                          <ShieldX size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-suka-gray-500 font-medium">
                    Tidak ada data karyawan yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drawer Detail View */}
      {selectedStaff && (
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => setSelectedStaff(null)}
          />

          <div className="relative w-full max-w-lg bg-white shadow-2xl flex flex-col h-full z-10 animate-in slide-in-from-right border-l border-suka-gray-200">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-suka-brown text-white">
              <div className="flex items-center gap-3">
                <Avatar name={selectedStaff.name} size={40} />
                <div>
                  <h3 className="font-bold text-base leading-tight">{selectedStaff.name}</h3>
                  <div className="text-xs text-suka-cream/80 font-medium">
                    NIP: {selectedStaff.nip || '-'} • @{selectedStaff.username || '-'}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedStaff(null)}
                className="rounded-lg p-1.5 hover:bg-white/10 text-white transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Section 1: Pekerjaan */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-suka-brown font-bold text-sm border-b border-suka-gray-100 pb-1.5">
                  <FileText size={16} className="text-suka-orange" />
                  <span>Informasi Pekerjaan</span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-suka-gray-500 block">Status Akun</span>
                    <div className="mt-0.5">{statusBadge(selectedStaff.status)}</div>
                  </div>
                  <div>
                    <span className="text-suka-gray-500 block">Flag Status / Tahapan</span>
                    <div className="mt-0.5">{flagStatusBadge(selectedStaff)}</div>
                  </div>
                  <div>
                    <span className="text-suka-gray-500 block">Jabatan / Role</span>
                    <span className="font-bold uppercase text-suka-brown mt-0.5 block">
                      {selectedStaff.role.replace('_', ' ')}
                    </span>
                  </div>
                  <div className={selectedStaff.role === 'crew' && selectedStaff.sub_role === 'crew_backup' ? 'col-span-2' : ''}>
                    <span className="text-suka-gray-500 block">
                      {selectedStaff.role === 'crew' && selectedStaff.sub_role === 'crew_backup'
                        ? 'Outlet Penugasan (Floating)'
                        : selectedStaff.role === 'area_manager'
                        ? 'Outlet Supervisi (Binaan)'
                        : 'Outlet Penugasan'}
                    </span>
                    {selectedStaff.role === 'crew' && selectedStaff.sub_role === 'crew_backup' ? (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {getStaffOutletNames(selectedStaff).map((name, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-900 border border-purple-200 text-xs font-bold"
                          >
                            <Building2 size={12} className="text-purple-600 shrink-0" />
                            {name}
                          </span>
                        ))}
                      </div>
                    ) : selectedStaff.role === 'area_manager' ? (
                      <div className="mt-1 space-y-1">
                        <span className="font-semibold text-suka-ink block">KANTOR PUSAT</span>
                        {(() => {
                          const amOutlets = getAmOutletNames(selectedStaff)
                          if (amOutlets.length === 0) return null
                          return (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {amOutlets.map((name, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-medium"
                                >
                                  <Building2 size={10} className="text-amber-600 shrink-0" />
                                  {name}
                                </span>
                              ))}
                            </div>
                          )
                        })()}
                      </div>
                    ) : selectedStaff.role === 'regional_manager' ? (
                      <div className="mt-0.5">
                        <span className="font-bold text-suka-ink block">KANTOR PUSAT</span>
                        <span className="text-[10px] text-emerald-700 font-semibold block">Supervisi Seluruh Outlet</span>
                      </div>
                    ) : isRendyOrDeveloperStaff(selectedStaff) ? (
                      <div className="mt-0.5">
                        <span className="font-bold text-suka-ink block">KANTOR PUSAT</span>
                      </div>
                    ) : selectedStaff.role === 'leader' && selectedStaff.outlet_ids && selectedStaff.outlet_ids.length > 1 ? (
                      (() => {
                        const names = getStaffOutletNames(selectedStaff)
                        const isAllOutlets = (outlets.length > 0 && names.length >= outlets.length - 2) || names.length >= 6
                        if (isAllOutlets) {
                          return (
                            <span className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                              All outlet
                            </span>
                          )
                        }
                        return (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {names.map((name, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 text-orange-900 border border-orange-200 text-xs font-bold"
                              >
                                <Building2 size={12} className="text-suka-orange shrink-0" />
                                {name}
                              </span>
                            ))}
                          </div>
                        )
                      })()
                    ) : (
                      <span className="font-semibold text-suka-ink mt-0.5 block">
                        {selectedStaff.outlets?.name ?? '-'}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-suka-gray-500 block">Jenis Kontrak</span>
                    <span className="font-medium text-suka-ink mt-0.5 block">
                      {formatContract(selectedStaff.contract_type)}
                    </span>
                  </div>
                  <div>
                    <span className="text-suka-gray-500 block">Kategori Akun</span>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span className="font-semibold text-suka-ink">
                        {ACCOUNT_CATEGORY_LABELS[selectedStaff.account_category || 'employee'] || selectedStaff.account_category}
                      </span>
                      {categoryBadge(selectedStaff.account_category)}
                    </div>
                  </div>
                  <div>
                    <span className="text-suka-gray-500 block">Sisa Cuti Tahunan</span>
                    <span className="font-bold text-suka-brown mt-0.5 block">
                      {selectedStaff.leave_quota ?? 12} Hari
                    </span>
                  </div>
                  <div>
                    <span className="text-suka-gray-500 block">Tanggal Masuk</span>
                    <span className="font-medium text-suka-ink mt-0.5 block">
                      {selectedStaff.join_date ?? '-'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 2: Data Pribadi */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-suka-brown font-bold text-sm border-b border-suka-gray-100 pb-1.5">
                  <User size={16} className="text-suka-orange" />
                  <span>Data Pribadi &amp; Kontak</span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="col-span-2">
                    <span className="text-suka-gray-500 block">NIK KTP</span>
                    <span className="font-mono font-bold text-suka-ink mt-0.5 block">
                      {selectedStaff.nik || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-suka-gray-500 block">No. WhatsApp</span>
                    <span className="font-semibold text-suka-ink mt-0.5 block">
                      {selectedStaff.phone || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-suka-gray-500 block">Email Pribadi</span>
                    <span className="font-medium text-suka-ink mt-0.5 block break-all">
                      {selectedStaff.email || '-'}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-suka-gray-500 block">Alamat KTP</span>
                    <span className="font-medium text-suka-ink mt-0.5 block bg-stone-50 p-2 rounded-lg border border-stone-200 whitespace-pre-line">
                      {selectedStaff.address_ktp || '-'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 3: Kontak Darurat */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-suka-brown font-bold text-sm border-b border-suka-gray-100 pb-1.5">
                  <PhoneCall size={16} className="text-suka-orange" />
                  <span>Kontak Darurat</span>
                </div>
                {selectedStaff.emergency_name ? (
                  <div className="bg-red-50/60 p-3 rounded-xl border border-red-100 text-xs space-y-1">
                    <div className="font-bold text-red-900">{selectedStaff.emergency_name}</div>
                    <div className="text-red-700">Hubungan: {selectedStaff.emergency_relationship || '-'}</div>
                    <div className="font-mono font-bold text-red-900">
                      Telp: {selectedStaff.emergency_phone || '-'}
                    </div>
                  </div>
                ) : (
                  <span className="text-xs text-suka-gray-500 italic">Belum diisi.</span>
                )}
              </div>

              {/* Section 4: Keuangan */}
              <div className="space-y-3 pb-4">
                <div className="flex items-center gap-2 text-suka-brown font-bold text-sm border-b border-suka-gray-100 pb-1.5">
                  <Wallet size={16} className="text-suka-orange" />
                  <span>Kompensasi &amp; Rekening Bank</span>
                </div>
                {selectedStaff.financials ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <div className="bg-[#FDF9F3] p-2 rounded-xl border border-suka-brown/10 text-center">
                        <span className="text-[9px] uppercase font-bold text-suka-gray-500 block">Gaji Pokok</span>
                        <span className="text-xs font-bold text-suka-brown mt-0.5 block">
                          {formatRupiah(selectedStaff.financials.basic_salary)}
                        </span>
                      </div>
                      <div className="bg-[#FDF9F3] p-2 rounded-xl border border-suka-brown/10 text-center">
                        <span className="text-[9px] uppercase font-bold text-suka-gray-500 block">Tunj. Makan</span>
                        <span className="text-xs font-bold text-emerald-800 mt-0.5 block">
                          {formatRupiah(selectedStaff.financials.allowance_meal ?? selectedStaff.financials.allowance_presence ?? 0)}
                        </span>
                      </div>
                      <div className="bg-[#FDF9F3] p-2 rounded-xl border border-suka-brown/10 text-center">
                        <span className="text-[9px] uppercase font-bold text-suka-gray-500 block">Tunj. Transport</span>
                        <span className="text-xs font-bold text-emerald-800 mt-0.5 block">
                          {formatRupiah(selectedStaff.financials.allowance_transport ?? 0)}
                        </span>
                      </div>
                      <div className="bg-[#FDF9F3] p-2 rounded-xl border border-suka-brown/10 text-center">
                        <span className="text-[9px] uppercase font-bold text-suka-gray-500 block">Tunj. Komunikasi</span>
                        <span className="text-xs font-bold text-emerald-800 mt-0.5 block">
                          {formatRupiah(selectedStaff.financials.allowance_communication ?? 0)}
                        </span>
                      </div>
                      <div className="bg-[#FDF9F3] p-2 rounded-xl border border-suka-brown/10 text-center">
                        <span className="text-[9px] uppercase font-bold text-suka-gray-500 block">Sales Bonus</span>
                        <span className="text-xs font-bold text-amber-800 mt-0.5 block">
                          {formatRupiah(selectedStaff.financials.sales_bonus ?? 0)}
                        </span>
                      </div>
                      {Number(selectedStaff.financials.allowance_position) > 0 && (
                        <div className="bg-[#FDF9F3] p-2 rounded-xl border border-suka-brown/10 text-center">
                          <span className="text-[9px] uppercase font-bold text-suka-gray-500 block">Tunj. Jabatan</span>
                          <span className="text-xs font-bold text-suka-brown mt-0.5 block">
                            {formatRupiah(selectedStaff.financials.allowance_position)}
                          </span>
                        </div>
                      )}
                      <div className="bg-red-50/70 p-2 rounded-xl border border-red-200 text-center">
                        <span className="text-[9px] uppercase font-bold text-red-700 block">Pot. Kasbon</span>
                        <span className="text-xs font-bold text-red-600 mt-0.5 block">
                          -{formatRupiah(selectedStaff.financials.deduction_kasbon ?? 0)}
                        </span>
                      </div>
                      <div className="bg-red-50/70 p-2 rounded-xl border border-red-200 text-center">
                        <span className="text-[9px] uppercase font-bold text-red-700 block">Pot. BPJS</span>
                        <span className="text-xs font-bold text-red-600 mt-0.5 block">
                          -{formatRupiah(selectedStaff.financials.deduction_bpjs ?? 0)}
                        </span>
                      </div>
                    </div>
                    <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 text-xs space-y-1">
                      <div>
                        Bank: <strong className="text-suka-ink">{selectedStaff.financials.bank_name || '-'}</strong>
                      </div>
                      <div>
                        No. Rek: <strong className="font-mono text-suka-orange">{selectedStaff.financials.bank_account_number || '-'}</strong>
                      </div>
                      <div>
                        A.n: <strong className="text-suka-ink">{selectedStaff.financials.bank_account_name || '-'}</strong>
                      </div>
                    </div>
                  </div>
                ) : (
                  <span className="text-xs text-suka-gray-500 italic">Data gaji belum diatur.</span>
                )}
              </div>
              {/* Section 5: Riwayat & Log Aktivitas Karyawan */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between text-suka-brown font-bold text-sm border-b border-suka-gray-100 pb-1.5">
                  <div className="flex items-center gap-2">
                    <History size={16} className="text-suka-orange" />
                    <span>Riwayat &amp; Log Aktivitas Karyawan</span>
                  </div>
                  <span className="text-[10px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full font-mono">
                    {activityLogs.length} Aktivitas
                  </span>
                </div>

                {loadingLogs ? (
                  <div className="text-xs text-stone-400 py-3 text-center italic">Memuat riwayat aktivitas...</div>
                ) : activityLogs.length === 0 ? (
                  <div className="text-xs text-stone-400 bg-stone-50 p-3 rounded-xl border border-stone-200">
                    Belum ada riwayat aktivitas tercatat untuk karyawan ini.
                  </div>
                ) : (
                  <div className="relative pl-4 space-y-3 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
                    {activityLogs.map((log) => {
                      const isCreated = log.action_type === 'CREATED'
                      const isMutated = log.action_type === 'MUTATED_OUTLET'
                      const isDeactivated = log.action_type === 'DEACTIVATED'

                      const dotColor = isCreated
                        ? 'bg-emerald-500'
                        : isMutated
                        ? 'bg-indigo-500'
                        : isDeactivated
                        ? 'bg-rose-500'
                        : 'bg-amber-500'

                      return (
                        <div key={log.id} className="relative group text-xs">
                          <span
                            className={`absolute -left-4 top-1.5 w-3 h-3 rounded-full border-2 border-white shadow-xs ${dotColor}`}
                          />
                          <div className="bg-stone-50 group-hover:bg-amber-50/40 transition-colors p-3 rounded-xl border border-stone-200 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold text-suka-ink text-xs flex items-center gap-1.5">
                                {isCreated && <UserPlus size={13} className="text-emerald-600 shrink-0" />}
                                {isMutated && <ArrowLeftRight size={13} className="text-indigo-600 shrink-0" />}
                                {isDeactivated && <PowerOff size={13} className="text-rose-600 shrink-0" />}
                                {!isCreated && !isMutated && !isDeactivated && <Clock size={13} className="text-amber-600 shrink-0" />}
                                {log.title}
                              </span>
                              <span className="text-[10px] text-stone-400 font-mono whitespace-nowrap">
                                {new Date(log.created_at).toLocaleDateString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </span>
                            </div>
                            <p className="text-stone-700 text-[11px] leading-relaxed">
                              {log.description}
                            </p>
                            {log.actor_name && (
                              <div className="text-[10px] text-stone-400 pt-0.5">
                                Oleh: <span className="font-semibold text-stone-600">{log.actor_name}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-suka-gray-200 bg-stone-50 flex justify-end gap-2">
              <Button
                onClick={() => setSelectedStaff(null)}
                variant="ghost"
                className="rounded-xl font-bold"
              >
                Tutup
              </Button>
              {onMutateOutlet && (
                <Button
                  type="button"
                  onClick={() => {
                    const st = selectedStaff
                    setSelectedStaff(null)
                    onMutateOutlet(st)
                  }}
                  variant="outline"
                  className="rounded-xl font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                >
                  Mutasi Cabang
                </Button>
              )}
              <Button
                onClick={() => {
                  onEdit(selectedStaff)
                  setSelectedStaff(null)
                }}
                className="rounded-xl font-bold bg-suka-orange hover:bg-suka-orange/90 text-white"
              >
                Edit Profil
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

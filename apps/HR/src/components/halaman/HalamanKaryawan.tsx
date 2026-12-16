'use client'

import { useState, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { bisaDitugaskan } from '@/lib/outletPenugasan'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { UserPlus, Download, Upload, History, Users, Briefcase } from 'lucide-react'
import { Button, Spinner } from '@suka/design-system'
import { PageHeader } from '@/components/ui/PageHeader'
import { useStaff } from '@/hooks/useStaff'
import { useStaffMutations } from '@/hooks/useStaffMutations'
import { useOutlets } from '@/hooks/useOutlets'
import { StaffFilters } from '@/components/modules/StaffFilters'
import { StaffTable } from '@/components/modules/StaffTable'
import { ResetPasswordDialog } from '@/components/modules/ResetPasswordDialog'
import { filterStaff } from '@/lib/filterStaff'
import { isRendyOrDeveloperStaff, KANTOR_PUSAT_ID } from '@/lib/staffFilters'
import { exportCsv } from '@/lib/exportCsv'
import { useRole } from '@/components/layout/RoleContext'
import { useEntitas } from '@/hooks/useEntitas'
import { saringPerPt, ENTITAS_SPB_KODE } from '@/lib/entitas'
import type { StaffRow, StaffFilterValues, StaffFormValues, StaffStatus, StaffSortKey } from '@/lib/types'

// Modal & tab besar (StaffForm 1,2rb baris, impor massal membawa xlsx+papaparse, dst.) hanya
// dirender saat dibuka — muat terpisah supaya tidak membebani bundle awal halaman karyawan.
const StaffAuditLogView = dynamic(() => import('@/components/modules/StaffAuditLogView').then((m) => m.StaffAuditLogView))
const DeactivateStaffModal = dynamic(() => import('@/components/modules/DeactivateStaffModal').then((m) => m.DeactivateStaffModal))
const MutateOutletModal = dynamic(() => import('@/components/modules/MutateOutletModal').then((m) => m.MutateOutletModal))
const AMOutletRotationModal = dynamic(() => import('@/components/modules/AMOutletRotationModal').then((m) => m.AMOutletRotationModal))
const StaffForm = dynamic(() => import('@/components/modules/StaffForm').then((m) => m.StaffForm))
const BulkImportStaffModal = dynamic(() => import('@/components/modules/BulkImportStaffModal').then((m) => m.BulkImportStaffModal))

/**
 * Database karyawan satu PT pemberi kerja. `/staff` = PT Suka Profit Berkah (SPB);
 * `/pt/akbar/karyawan`, `/pt/barmen/karyawan` = PT lain (keputusan owner 11 Des 2026).
 */
export function HalamanKaryawan({ ptKode }: { ptKode: string }) {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<StaffFilterValues>({
    search: '',
    outletId: '',
    role: '',
    subRole: '',
    onboardingStage: '',
    status: '',
    category: 'all',
    sortBy: 'name',
    sortOrder: 'asc',
  })

  const [activeTab, setActiveTab] = useState<'database' | 'audit_logs'>('database')
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const { bolehLihatGaji } = useRole()
  const [editingStaff, setEditingStaff] = useState<StaffRow | null>(null)
  const [resetPwStaff, setResetPwStaff] = useState<StaffRow | null>(null)
  const [deactivatingStaff, setDeactivatingStaff] = useState<StaffRow | null>(null)
  const [mutatingStaff, setMutatingStaff] = useState<StaffRow | null>(null)
  const [amRotationOpen, setAmRotationOpen] = useState(false)
  const [selectedAmForRotation, setSelectedAmForRotation] = useState<string | null>(null)

  const { data: semuaStaff = [], isLoading: memuatStaff } = useStaff()
  const { data: daftarEntitas, isLoading: memuatEntitas } = useEntitas()
  const isLoading = memuatStaff || memuatEntitas
  const ptAktif = daftarEntitas.find((e) => e.kode === ptKode)
  const namaPt = ptKode === ENTITAS_SPB_KODE ? 'Suka Shawarma' : (ptAktif?.nama ?? ptKode)
  // Karyawan PT ini saja; form & modal yang mengecek duplikat tetap memakai semuaStaff.
  const staffList = useMemo(
    () => saringPerPt(semuaStaff, ptKode, daftarEntitas),
    [semuaStaff, ptKode, daftarEntitas]
  )
  const { data: outlets = [] } = useOutlets()
  const { create, update, remove, setStatus, toggleBonusEligibility, resetPassword, hardDelete } = useStaffMutations()

  const filteredStaff = useMemo(
    () => filterStaff(staffList, filter),
    [staffList, filter]
  )

  const handleSort = (key: StaffSortKey) => {
    setFilter((prev) => {
      if (prev.sortBy === key) {
        return {
          ...prev,
          sortOrder: prev.sortOrder === 'asc' ? 'desc' : 'asc',
        }
      }
      return {
        ...prev,
        sortBy: key,
        sortOrder: key === 'salary' || key === 'date' ? 'desc' : 'asc',
      }
    })
  }

  const handleCreate = (values: StaffFormValues) => {
    create.mutate(values, {
      onSuccess: () => {
        toast.success('Karyawan baru berhasil ditambahkan!')
        setFormOpen(false)
      },
      onError: (err: any) => toast.error(err.message || 'Gagal menambahkan staf'),
    })
  }

  const handleUpdate = (values: StaffFormValues) => {
    if (!editingStaff) return
    update.mutate(
      { staff_id: editingStaff.id, ...values },
      {
        onSuccess: () => {
          toast.success('Data profil karyawan berhasil diperbarui!')
          setEditingStaff(null)
          setFormOpen(false)
        },
        onError: (err: any) => toast.error(err.message || 'Gagal memperbarui staf'),
      }
    )
  }

  const handleDelete = (s: StaffRow) => {
    const confirmMsg = `Hapus karyawan "${s.name}"?\n\nCatatan: Jika karyawan memiliki riwayat operasional (shift kasir / absensi), data akan otomatis diarsipkan (status Nonaktif) dan akses login dicabut demi menjaga integritas data keuangan.`
    if (!window.confirm(confirmMsg)) return
    remove.mutate(s.id, {
      onSuccess: (res: any) => {
        if (res?.archived) {
          toast.success(res.message || `Karyawan ${s.name} berhasil diarsipkan (Nonaktif) & akses login dicabut`)
        } else {
          toast.success(res?.message || `Karyawan ${s.name} berhasil dihapus permanen`)
        }
      },
      onError: (err: any) => toast.error(err.message || 'Gagal menghapus staf'),
    })
  }

  const handleHardDelete = (s: StaffRow) => {
    const confirmMsg = `⚠️ HARD DELETE PERMANEN\n\nAnda akan menghapus karyawan "${s.name}" secara paksa beserta SELURUH data terkait.\n\nTindakan ini TIDAK DAPAT DIBATALKAN dan dapat memengaruhi integritas data historis (shift, absensi, dll).\n\nKetik "HAPUS" untuk konfirmasi:`
    const typed = window.prompt(confirmMsg)
    if (typed?.trim().toUpperCase() !== 'HAPUS') {
      if (typed !== null) toast.error('Konfirmasi tidak sesuai. Hard delete dibatalkan.')
      return
    }
    hardDelete.mutate(s.id, {
      onSuccess: (res: any) => toast.success(res?.message || `Karyawan ${s.name} berhasil dihapus permanen`),
      onError: (err: any) => toast.error(err.message || 'Gagal melakukan hard delete staf'),
    })
  }

  const handleToggleStatus = (s: StaffRow, next: StaffStatus) => {
    if (next === 'inactive') {
      setDeactivatingStaff(s)
      return
    }
    setStatus.mutate(
      { staff_id: s.id, status: next },
      {
        onSuccess: () => toast.success(`Status ${s.name} diubah menjadi ${next}`),
        onError: (err: any) => toast.error(err.message || 'Gagal mengubah status'),
      }
    )
  }

  const handleToggleBonus = (s: StaffRow) => {
    const nextBonus = s.is_bonus_eligible === false ? true : false
    toggleBonusEligibility.mutate(
      { staff_id: s.id, is_bonus_eligible: nextBonus },
      {
        onSuccess: () =>
          toast.success(
            nextBonus
              ? `Bonus diaktifkan untuk ${s.name}`
              : `Bonus dinonaktifkan (akun tester) untuk ${s.name}`
          ),
        onError: (err: any) => toast.error(err.message || 'Gagal mengubah status bonus'),
      }
    )
  }

  const handleResetPassword = (newPw: string) => {
    if (!resetPwStaff) return
    resetPassword.mutate(
      { staff_id: resetPwStaff.id, new_password: newPw },
      {
        onSuccess: () => {
          toast.success(`Password untuk ${resetPwStaff.name} berhasil direset`)
          setResetPwStaff(null)
        },
        onError: (err: any) => toast.error(err.message || 'Gagal mereset password'),
      }
    )
  }

  const handleExportCsv = () => {
    if (!filteredStaff.length) {
      toast.error('Tidak ada data untuk diexport')
      return
    }

    const flat = filteredStaff.map((s) => ({
      nip: s.nip || '-',
      nama: s.name,
      username: s.username || '-',
      role: s.role,
      outlet: isRendyOrDeveloperStaff(s) ? 'KANTOR PUSAT' : (s.outlets?.name || 'Pusat'),
      status: s.status,
      tipe_kontrak: s.contract_type || '-',
      no_hp: s.phone || '-',
      email: s.email || '-',
      nik: s.nik || '-',
      gaji_pokok: s.financials?.basic_salary || 0,
      tunjangan_makan: s.financials?.allowance_meal ?? s.financials?.allowance_presence ?? 0,
      tunjangan_transportasi: s.financials?.allowance_transport || 0,
      tunjangan_telekomunikasi: s.financials?.allowance_communication || 0,
      sales_bonus: s.financials?.sales_bonus || 0,
      tunjangan_jabatan: s.financials?.allowance_position || 0,
      potongan_kasbon: s.financials?.deduction_kasbon || 0,
      potongan_bpjs: s.financials?.deduction_bpjs || 0,
      bank: s.financials?.bank_name || '-',
      no_rekening: s.financials?.bank_account_number || '-',
      atas_nama: s.financials?.bank_account_name || '-',
    }))

    // Tanpa izin gaji, staff_financials terkunci RLS → kolom gaji & rekening akan
    // terisi 0/"-" palsu. Kolom itu dibuang saja dari berkas.
    const KOLOM_GAJI = new Set([
      'gaji_pokok', 'tunjangan_makan', 'tunjangan_transportasi', 'tunjangan_telekomunikasi',
      'sales_bonus', 'tunjangan_jabatan', 'potongan_kasbon', 'potongan_bpjs',
      'bank', 'no_rekening', 'atas_nama',
    ])
    type Kolom = { key: keyof (typeof flat)[number]; label: string }
    const semuaKolom: Kolom[] = [
        { key: 'nip', label: 'NIP' },
        { key: 'nama', label: 'Nama Lengkap' },
        { key: 'username', label: 'Username' },
        { key: 'role', label: 'Role' },
        { key: 'outlet', label: 'Outlet Home' },
        { key: 'status', label: 'Status' },
        { key: 'tipe_kontrak', label: 'Kontrak' },
        { key: 'no_hp', label: 'No HP' },
        { key: 'email', label: 'Email' },
        { key: 'nik', label: 'NIK KTP' },
        { key: 'gaji_pokok', label: 'Gaji Pokok' },
        { key: 'tunjangan_makan', label: 'Tunjangan Makan' },
        { key: 'tunjangan_transportasi', label: 'Tunjangan Transport' },
        { key: 'tunjangan_telekomunikasi', label: 'Tunjangan Komunikasi' },
        { key: 'sales_bonus', label: 'Sales Bonus' },
        { key: 'tunjangan_jabatan', label: 'Tunjangan Jabatan' },
        { key: 'potongan_kasbon', label: 'Potongan Kasbon' },
        { key: 'potongan_bpjs', label: 'Potongan BPJS' },
        { key: 'bank', label: 'Bank' },
        { key: 'no_rekening', label: 'No Rekening' },
        { key: 'atas_nama', label: 'Nama Pemilik' },
    ]
    const kolom = semuaKolom.filter((k) => bolehLihatGaji || !KOLOM_GAJI.has(k.key))

    exportCsv(
      flat,
      kolom,
      `Database_Staf_${ptKode}_${new Date().toISOString().split('T')[0]}`
    )
    toast.success('Data karyawan berhasil diexport ke CSV')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Database Karyawan ${namaPt}`}
        description={`Kelola berkas identitas, jabatan, outlet, dan hak akses karyawan ${ptAktif?.nama ?? namaPt}.`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSelectedAmForRotation(null)
              setAmRotationOpen(true)
            }}
            className="rounded-xl border border-indigo-200 bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100 gap-1.5 font-bold"
          >
            <Briefcase size={15} className="text-indigo-600" /> Rotasi Binaan AM
          </Button>
          {bolehLihatGaji && <Button
            type="button"
            variant="ghost"
            onClick={() => setImportOpen(true)}
            className="rounded-xl border border-suka-orange/30 text-suka-brown hover:bg-suka-orange/10 gap-1.5 font-bold"
          >
            <Upload size={15} className="text-suka-orange" /> Import CSV / Excel
          </Button>}
          <Button
            type="button"
            variant="ghost"
            onClick={handleExportCsv}
            className="rounded-xl border border-suka-gray-200 gap-1.5 font-bold"
          >
            <Download size={15} /> Export CSV
          </Button>
          <Button
            type="button"
            onClick={() => {
              setEditingStaff(null)
              setFormOpen(true)
            }}
            className="rounded-xl font-bold bg-suka-orange hover:bg-suka-orange/90 text-white gap-1.5 shadow-sm"
          >
            <UserPlus size={16} /> Tambah Karyawan
          </Button>
        </div>
      </PageHeader>

      {/* Main Tabs Switcher */}
      <div className="flex items-center gap-2 border-b border-suka-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('database')}
          className={`flex items-center gap-2 px-5 py-2.5 font-extrabold text-sm rounded-xl transition-all cursor-pointer ${
            activeTab === 'database'
              ? 'bg-suka-brown text-white shadow-md'
              : 'bg-white text-suka-brown border border-suka-gray-200 hover:bg-suka-cream'
          }`}
        >
          <Users size={16} className={activeTab === 'database' ? 'text-suka-orange' : 'text-suka-gray-400'} />
          <span>Daftar Karyawan</span>
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-mono font-bold ${
              activeTab === 'database'
                ? 'bg-white/20 text-white'
                : 'bg-stone-100 text-stone-600'
            }`}
          >
            {staffList.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('audit_logs')}
          className={`flex items-center gap-2 px-5 py-2.5 font-extrabold text-sm rounded-xl transition-all cursor-pointer ${
            activeTab === 'audit_logs'
              ? 'bg-suka-brown text-white shadow-md'
              : 'bg-white text-suka-brown border border-suka-gray-200 hover:bg-suka-cream'
          }`}
        >
          <History size={16} className={activeTab === 'audit_logs' ? 'text-suka-orange' : 'text-suka-gray-400'} />
          <span>Log &amp; Riwayat Keseluruhan</span>
        </button>
      </div>

      {activeTab === 'audit_logs' ? (
        <StaffAuditLogView outlets={outlets} />
      ) : (
        <>
          {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-suka-gray-200 shadow-sm flex flex-wrap justify-between items-center gap-3">
        <StaffFilters value={filter} onChange={setFilter} outlets={outlets} />
        <span className="text-xs text-suka-gray-500 font-medium">
          Menampilkan <strong>{filteredStaff.length}</strong> dari {staffList.length} karyawan
        </span>
      </div>

      {/* Staff Table */}
      {isLoading ? (
        <div className="flex justify-center p-12">
          <Spinner />
        </div>
      ) : (
        <StaffTable
          rows={filteredStaff}
          outlets={outlets}
          sortBy={filter.sortBy}
          sortOrder={filter.sortOrder}
          onSort={handleSort}
          onMutateOutlet={(s) => {
            if (s.role === 'area_manager') {
              setSelectedAmForRotation(s.id)
              setAmRotationOpen(true)
            } else {
              setMutatingStaff(s)
            }
          }}
          onEdit={(s) => {
            setEditingStaff(s)
            setFormOpen(true)
          }}
          onResetPassword={(s) => setResetPwStaff(s)}
          onToggleStatus={handleToggleStatus}
          onToggleBonus={handleToggleBonus}
          onDelete={handleDelete}
          onHardDelete={handleHardDelete}
        />
      )}
        </>
      )}

      {/* Form Modal for Create & Edit */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-3xl p-6 shadow-2xl border border-suka-gray-200 animate-in zoom-in-95 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-3 border-b border-suka-gray-100 mb-4">
              <div>
                <h3 className="font-extrabold text-suka-brown text-lg">
                  {editingStaff ? `Edit Profil: ${editingStaff.name}` : 'Tambah Karyawan Baru'}
                </h3>
                <p className="text-xs text-suka-gray-500 font-medium">
                  Isi formulir 4 langkah: data utama, kontak pribadi, darurat, dan kompensasi gaji.
                </p>
              </div>
              <button
                onClick={() => setFormOpen(false)}
                className="text-suka-gray-400 hover:text-suka-ink font-bold text-sm cursor-pointer"
              >
                &times;
              </button>
            </div>

            <StaffForm
              outlets={outlets}
              onSubmit={editingStaff ? handleUpdate : handleCreate}
              submitting={create.isPending || update.isPending}
              staffList={semuaStaff}
              editingStaffId={editingStaff?.id}
              initial={
                editingStaff
                  ? {
                      name: editingStaff.name,
                      username: editingStaff.username || '',
                      role: editingStaff.role,
                      sub_role: editingStaff.sub_role || 'crew_regular',
                      onboarding_stage: editingStaff.onboarding_stage || 'regular',
                      training_start_date: editingStaff.training_start_date || '',
                      outlet_id: editingStaff.outlet_id || '',
                      outlet_ids: (editingStaff.outlet_ids || []).filter((id) => id !== KANTOR_PUSAT_ID && outlets.some((o) => o.id === id && bisaDitugaskan(o))),
                      is_bonus_eligible: editingStaff.is_bonus_eligible !== false,
                      nip: editingStaff.nip || '',
                      contract_type: editingStaff.contract_type || 'contract',
                      join_date: editingStaff.join_date || '',
                      resign_date: editingStaff.resign_date || '',
                      leave_quota: editingStaff.leave_quota ?? 12,
                      nik: editingStaff.nik || '',
                      email: editingStaff.email || '',
                      phone: editingStaff.phone || '',
                      address_ktp: editingStaff.address_ktp || '',
                      address_domicile: editingStaff.address_domicile || '',
                      birth_place: editingStaff.birth_place || '',
                      birth_date: editingStaff.birth_date || '',
                      gender: (editingStaff.gender as any) || '',
                      religion: editingStaff.religion || '',
                      emergency_name: editingStaff.emergency_name || '',
                      emergency_relationship: editingStaff.emergency_relationship || '',
                      emergency_phone: editingStaff.emergency_phone || '',
                      basic_salary: editingStaff.financials?.basic_salary || 0,
                      entitas_id: editingStaff.entitas_id || '',
                      boleh_lihat_gaji: editingStaff.boleh_lihat_gaji ?? false,
                      allowance_meal: editingStaff.financials?.allowance_meal ?? editingStaff.financials?.allowance_presence ?? 0,
                      allowance_transport: editingStaff.financials?.allowance_transport || 0,
                      allowance_communication: editingStaff.financials?.allowance_communication || 0,
                      sales_bonus: editingStaff.financials?.sales_bonus || 0,
                      deduction_kasbon: editingStaff.financials?.deduction_kasbon || 0,
                      deduction_bpjs: editingStaff.financials?.deduction_bpjs || 0,
                      allowance_position: editingStaff.financials?.allowance_position || 0,
                      allowance_presence: editingStaff.financials?.allowance_presence || 0,
                      bank_name: editingStaff.financials?.bank_name || '',
                      bank_account_number: editingStaff.financials?.bank_account_number || '',
                      bank_account_name: editingStaff.financials?.bank_account_name || '',
                      npwp: editingStaff.financials?.npwp || '',
                      bpjs_ketenagakerjaan: editingStaff.financials?.bpjs_ketenagakerjaan || '',
                      bpjs_kesehatan: editingStaff.financials?.bpjs_kesehatan || '',
                    }
                  : { entitas_id: ptAktif?.id ?? '' }
              }
            />
          </div>
        </div>
      )}

      {/* Deactivate & Exit Settlement Modal */}
      {deactivatingStaff && (
        <DeactivateStaffModal
          staff={deactivatingStaff}
          onClose={() => setDeactivatingStaff(null)}
          onSuccess={() => {
            const sName = deactivatingStaff.name
            setDeactivatingStaff(null)
            toast.success(`Karyawan ${sName} berhasil dinonaktifkan & settlement tersimpan.`)
          }}
        />
      )}

      {/* Mutasi Cabang Outlet Modal */}
      {mutatingStaff && (
        <MutateOutletModal
          staff={mutatingStaff}
          outlets={outlets}
          onClose={() => setMutatingStaff(null)}
          onSuccess={(msg) => {
            setMutatingStaff(null)
            toast.success(msg)
            queryClient.invalidateQueries({ queryKey: ['staff'] })
          }}
        />
      )}

      {/* Rotasi Outlet Binaan Area Manager Modal */}
      {amRotationOpen && (
        <AMOutletRotationModal
          staffList={semuaStaff}
          outlets={outlets}
          initialSelectedAmId={selectedAmForRotation}
          onClose={() => {
            setAmRotationOpen(false)
            setSelectedAmForRotation(null)
          }}
          onSuccess={(msg) => {
            setAmRotationOpen(false)
            setSelectedAmForRotation(null)
            toast.success(msg)
            queryClient.invalidateQueries({ queryKey: ['staff'] })
            queryClient.invalidateQueries({ queryKey: ['monthly_am_bonus'] })
            queryClient.invalidateQueries({ queryKey: ['monthly_bonus_summary'] })
          }}
        />
      )}

      {/* Reset Password Modal */}
      {resetPwStaff && (
        <ResetPasswordDialog
          staffName={resetPwStaff.name}
          onSubmit={handleResetPassword}
          onClose={() => setResetPwStaff(null)}
          submitting={resetPassword.isPending}
        />
      )}

      {/* Bulk Import Staff Modal */}
      {importOpen && (
        <BulkImportStaffModal
          outlets={outlets}
          onClose={() => setImportOpen(false)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['staff'] })
            setImportOpen(false)
          }}
        />
      )}
    </div>
  )
}

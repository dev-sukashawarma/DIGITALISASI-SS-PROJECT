'use client'

import { useState, useEffect, useMemo } from 'react'
import { useForm, Controller, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button, CurrencyInput } from '@suka/design-system'
import { DollarSign, ShieldAlert, Building2 } from 'lucide-react'
import { Select } from '@/components/ui/Select'
import { OutletMultiSelect } from './OutletMultiSelect'
import type { Outlet, StaffFormValues, Role, StaffRow } from '@/lib/types'
import { generateTempPassword } from '@/lib/generatePassword'
import { formatRupiah } from '@/lib/format'
import { toast } from 'sonner'
import { isRendyOrDeveloperStaff } from '@/lib/staffFilters'
import {
  DEFAULT_PAYROLL_ALLOCATION,
  PAYROLL_COMPANIES,
  buildPayrollAllocations,
  getComponentAllocationCompany,
  getMainPayrollAllocations,
  normalizePayrollAllocations,
  payrollAllocationError,
  splitPayrollBreakdown,
} from '@/lib/payrollAllocation'

export const KANTOR_PUSAT_ID = 'ffffffff-ffff-ffff-ffff-ffffffffffff'

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return ''
  const parts = dateStr.split('-')
  if (parts.length !== 3) return ''
  const year = parseInt(parts[0], 10)
  const month = parseInt(parts[1], 10) - 1
  const day = parseInt(parts[2], 10)
  const d = new Date(year, month, day)
  if (isNaN(d.getTime())) return ''
  d.setDate(d.getDate() + days)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dt = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dt}`
}

const ROLES: Role[] = [
  'admin',
  'admin_hr',
  'admin_finance',
  'area_manager',
  'crew',
  'developer',
  'driver',
  'kitchen',
  'korlap',
  'leader',
  'mitra',
  'owner',
  'purchasing',
  'regional_manager',
  'spv',
  'staff_pusat',
]

const getStaffFormSchema = (isEditing: boolean) =>
  z.object({
    name: z.string().min(1, 'Nama Lengkap wajib diisi'),
    username: isEditing
      ? z.string().optional().or(z.literal(''))
      : z
          .string()
          .min(1, 'Username wajib diisi')
          .regex(/^[a-z0-9_]*$/, 'Username hanya boleh huruf kecil, angka, dan underscore'),
    password: isEditing ? z.string().optional() : z.string().min(1, 'Password Sementara wajib diisi'),
    account_category: z.enum(['employee', 'system_bot', 'kiosk', 'mitra_owner', 'testing']).optional().or(z.literal('')),
    role: z.enum([
      'admin',
      'admin_hr',
      'admin_finance',
      'area_manager',
      'crew',
      'developer',
      'driver',
      'kiosk',
      'kitchen',
      'korlap',
      'leader',
      'mitra',
      'owner',
      'purchasing',
      'regional_manager',
      'spv',
      'staff_pusat',
    ] as [string, ...string[]]),
    sub_role: z.enum(['crew_regular', 'crew_backup', 'crew_trainee']).nullable().optional().or(z.literal('')),
    onboarding_stage: z.enum(['training_7_days', 'ojt', 'graduated', 'regular', 'failed']).nullable().optional().or(z.literal('')),
    training_start_date: z.string().nullable().optional(),
    outlet_id: z.string().optional().or(z.literal('')),
    outlet_ids: z.array(z.string()).optional(),
    is_bonus_eligible: z.boolean().optional(),
    nip: z.string().nullable().optional(),
    contract_type: z.string().nullable().optional(),
    join_date: z.string().nullable().optional(),
    resign_date: z.string().nullable().optional(),
    leave_quota: z.coerce.number().nullable().optional(),
    nik: z.string().nullable().optional(),
    email: z.string().email('Format email tidak valid').nullable().optional().or(z.literal('')),
    phone: z.string().nullable().optional(),
    address_ktp: z.string().nullable().optional(),
    address_domicile: z.string().nullable().optional(),
    birth_place: z.string().nullable().optional(),
    birth_date: z.string().nullable().optional(),
    gender: z.enum(['male', 'female']).nullable().optional().or(z.literal('')),
    religion: z.string().nullable().optional(),

    emergency_name: z.string().nullable().optional(),
    emergency_relationship: z.string().nullable().optional(),
    emergency_phone: z.string().nullable().optional(),

    basic_salary: z.coerce.number().nullable().optional(),
    payroll_allocations: z.array(z.object({ company_name: z.string(), percentage: z.coerce.number() })).min(1),
    meal_allocation_company: z.string().optional(),
    kasbon_allocation_company: z.string().optional(),
    bonus_allocation_company: z.string().optional(),
    allowance_meal: z.coerce.number().nullable().optional(),
    allowance_transport: z.coerce.number().nullable().optional(),
    allowance_communication: z.coerce.number().nullable().optional(),
    sales_bonus: z.coerce.number().nullable().optional(),
    deduction_kasbon: z.coerce.number().nullable().optional(),
    deduction_bpjs: z.coerce.number().nullable().optional(),
    allowance_position: z.coerce.number().nullable().optional(),
    allowance_presence: z.coerce.number().nullable().optional(),
    bank_name: z.string().nullable().optional(),
    bank_account_number: z.string().nullable().optional(),
    bank_account_name: z.string().nullable().optional(),
    npwp: z.string().nullable().optional(),
    bpjs_ketenagakerjaan: z.string().nullable().optional(),
    bpjs_kesehatan: z.string().nullable().optional(),
  })

type FormData = z.infer<ReturnType<typeof getStaffFormSchema>>

const stepFields: Record<string, (keyof FormData)[]> = {
  utama: [
    'name',
    'username',
    'password',
    'role',
    'sub_role',
    'onboarding_stage',
    'training_start_date',
    'outlet_id',
    'outlet_ids',
    'is_bonus_eligible',
    'nip',
    'contract_type',
    'join_date',
    'resign_date',
    'leave_quota',
  ],
  pribadi: ['nik', 'email', 'phone', 'address_ktp', 'address_domicile', 'birth_place', 'birth_date', 'gender', 'religion'],
  darurat: ['emergency_name', 'emergency_relationship', 'emergency_phone'],
  keuangan: [
    'basic_salary',
    'payroll_allocations',
    'allowance_meal',
    'allowance_transport',
    'allowance_communication',
    'sales_bonus',
    'deduction_kasbon',
    'deduction_bpjs',
    'allowance_position',
    'allowance_presence',
    'bank_name',
    'bank_account_number',
    'bank_account_name',
    'npwp',
    'bpjs_ketenagakerjaan',
    'bpjs_kesehatan',
  ],
}

export function StaffForm({
  outlets,
  onSubmit,
  submitting,
  initial,
  staffList = [],
  editingStaffId,
}: {
  outlets: Outlet[]
  onSubmit: (values: StaffFormValues) => void
  submitting: boolean
  initial?: Partial<StaffFormValues>
  staffList?: StaffRow[]
  editingStaffId?: string
}) {
  const isEditing = !!initial?.name
  const schema = getStaffFormSchema(isEditing)

  const {
    register,
    handleSubmit: formHandleSubmit,
    trigger,
    control,
    watch,
    setValue,
    setError,
    formState: { errors, dirtyFields },
  } = useForm<any>({
    resolver: zodResolver(schema as any) as any,
    defaultValues: {
      name: initial?.name ?? '',
      username: initial?.username ?? '',
      password: initial?.password ?? (isEditing ? '' : generateTempPassword()),
      role: initial?.role ?? 'crew',
      sub_role: (initial as any)?.sub_role ?? 'crew_regular',
      onboarding_stage: (initial as any)?.onboarding_stage ?? 'regular',
      training_start_date: (initial as any)?.training_start_date ?? '',
      outlet_id:
        initial?.role === 'regional_manager' || initial?.role === 'area_manager'
          ? KANTOR_PUSAT_ID
          : (initial?.outlet_id || initial?.outlet_ids?.[0] || (outlets[0]?.id ?? '')),
      outlet_ids: initial?.outlet_ids ?? [],
      is_bonus_eligible: initial?.is_bonus_eligible ?? true,
      nip: initial?.nip ?? '',
      contract_type: initial?.contract_type ?? 'contract',
      join_date: initial?.join_date ?? '',
      resign_date: initial?.resign_date ?? '',
      leave_quota: initial?.leave_quota ?? 12,
      nik: initial?.nik ?? '',
      email: initial?.email ?? '',
      phone: initial?.phone ?? '',
      address_ktp: initial?.address_ktp ?? '',
      address_domicile: initial?.address_domicile ?? '',
      birth_place: initial?.birth_place ?? '',
      birth_date: initial?.birth_date ?? '',
      gender: (initial?.gender ?? '') as any,
      religion: initial?.religion ?? '',
      emergency_name: initial?.emergency_name ?? '',
      emergency_relationship: initial?.emergency_relationship ?? '',
      emergency_phone: initial?.emergency_phone ?? '',
      basic_salary: initial?.basic_salary ?? 0,
      payroll_allocations: getMainPayrollAllocations(
        normalizePayrollAllocations((initial as any)?.payroll_allocations ?? DEFAULT_PAYROLL_ALLOCATION)
      ),
      meal_allocation_company: getComponentAllocationCompany(
        normalizePayrollAllocations((initial as any)?.payroll_allocations ?? DEFAULT_PAYROLL_ALLOCATION),
        'meal'
      ),
      kasbon_allocation_company: getComponentAllocationCompany(
        normalizePayrollAllocations((initial as any)?.payroll_allocations ?? DEFAULT_PAYROLL_ALLOCATION),
        'kasbon'
      ),
      bonus_allocation_company: getComponentAllocationCompany(
        normalizePayrollAllocations((initial as any)?.payroll_allocations ?? DEFAULT_PAYROLL_ALLOCATION),
        'bonus'
      ),
      allowance_meal: initial?.allowance_meal ?? (initial?.allowance_presence ?? 0),
      allowance_transport: initial?.allowance_transport ?? 0,
      allowance_communication: initial?.allowance_communication ?? 0,
      sales_bonus: initial?.sales_bonus ?? 0,
      deduction_kasbon: initial?.deduction_kasbon ?? 0,
      deduction_bpjs: initial?.deduction_bpjs ?? 0,
      allowance_position: initial?.allowance_position ?? 0,
      allowance_presence: initial?.allowance_presence ?? 0,
      bank_name: initial?.bank_name ?? '',
      bank_account_number: initial?.bank_account_number ?? '',
      bank_account_name: initial?.bank_account_name ?? '',
      npwp: initial?.npwp ?? '',
      bpjs_ketenagakerjaan: initial?.bpjs_ketenagakerjaan ?? '',
      bpjs_kesehatan: initial?.bpjs_kesehatan ?? '',
    },
    mode: 'onChange',
  })
  const { fields: allocationFields, append: appendAllocation, remove: removeAllocation } = useFieldArray({ control, name: 'payroll_allocations' })
  const payrollAllocations = watch('payroll_allocations') || []
  const allocationTotal = payrollAllocations.reduce((sum: number, item: any) => sum + (Number(item?.percentage) || 0), 0)

  const watchRole = watch('role')
  const watchSubRole = watch('sub_role')
  const watchOnboardingStage = watch('onboarding_stage')
  const watchJoinDate = watch('join_date')
  const watchNik = watch('nik')
  const watchNip = watch('nip')

  useEffect(() => {
    if (
      watchRole === 'regional_manager' ||
      watchRole === 'area_manager' ||
      watchRole === 'developer' ||
      isRendyOrDeveloperStaff(initial as any)
    ) {
      const pusat =
        outlets.find((o) => o.id === KANTOR_PUSAT_ID) ||
        outlets.find((o) => o.name.toUpperCase().includes('PUSAT'))
      if (pusat) {
        setValue('outlet_id', pusat.id)
      } else {
        setValue('outlet_id', KANTOR_PUSAT_ID)
      }
    }
  }, [watchRole, outlets, setValue, initial])

  // Otomatisasi pembatasan tahap kepegawaian untuk Crew Trainee (hanya Tahap 1 & Tahap 2)
  useEffect(() => {
    if (watchRole === 'crew' && watchSubRole === 'crew_trainee') {
      if (watchOnboardingStage !== 'training_7_days' && watchOnboardingStage !== 'ojt') {
        setValue('onboarding_stage', 'training_7_days')
      }
    }
  }, [watchRole, watchSubRole, watchOnboardingStage, setValue])

  // Otomatisasi perhitungan tanggal selesai 7 hari dan sinkronisasi tanggal mulai training untuk Crew Trainee
  useEffect(() => {
    if (watchRole === 'crew' && watchSubRole === 'crew_trainee') {
      if (watchJoinDate) {
        setValue('training_start_date', watchJoinDate)
        if (watchOnboardingStage === 'training_7_days') {
          // 7 hari kalender inklusif: hari ke-1 s/d hari ke-7 (+6 hari)
          const autoResignDate = addDays(watchJoinDate, 6)
          setValue('resign_date', autoResignDate)
        }
      }
    }
  }, [watchRole, watchSubRole, watchOnboardingStage, watchJoinDate, setValue])

  // Real-time duplicate check against existing staff database
  const duplicateNikOwner = (() => {
    if (!watchNik || typeof watchNik !== 'string') return null
    const clean = watchNik.trim()
    if (!clean) return null
    const conflict = staffList.find(
      (s) => s.id !== editingStaffId && s.nik && s.nik.trim() === clean
    )
    if (!conflict) return null
    const outletName = (conflict as any).outlets?.name || 'Pusat'
    return `${conflict.name} (${outletName})`
  })()

  const duplicateNipOwner = (() => {
    if (!watchNip || typeof watchNip !== 'string') return null
    const clean = watchNip.trim().toLowerCase()
    if (!clean) return null
    const conflict = staffList.find(
      (s) => s.id !== editingStaffId && s.nip && s.nip.trim().toLowerCase() === clean
    )
    if (!conflict) return null
    const outletName = (conflict as any).outlets?.name || 'Pusat'
    return `${conflict.name} (${outletName})`
  })()

  const watchBasic = Number(watch('basic_salary')) || 0
  const watchMeal = Number(watch('allowance_meal')) || 0
  const watchTransport = Number(watch('allowance_transport')) || 0
  const watchComms = Number(watch('allowance_communication')) || 0
  const watchBonus = Number(watch('sales_bonus')) || 0
  const watchPos = Number(watch('allowance_position')) || 0
  const watchKasbon = Number(watch('deduction_kasbon')) || 0
  const watchBpjs = Number(watch('deduction_bpjs')) || 0

  const watchMealCompany = watch('meal_allocation_company') || ''
  const watchKasbonCompany = watch('kasbon_allocation_company') || ''
  const watchBonusCompany = watch('bonus_allocation_company') || ''
  const formEarnings = watchBasic + watchMeal + watchTransport + watchComms + watchBonus + watchPos
  const formDeductions = watchKasbon + watchBpjs
  const formTHP = Math.max(0, formEarnings - formDeductions)
  const effectiveAllocations = buildPayrollAllocations(payrollAllocations as any, {
    mealCompany: watchMealCompany,
    kasbonCompany: watchKasbonCompany,
    bonusCompany: watchBonusCompany,
  })
  const allocationPreview = Math.abs(allocationTotal - 100) < 0.0001
    ? splitPayrollBreakdown(
        {
          basicSalary: watchBasic,
          salesBonus: watchBonus,
          takeHomePay: formTHP,
          mealAllowance: watchMeal,
          cashAdvanceDeduction: watchKasbon,
        },
        effectiveAllocations,
      )
    : payrollAllocations
        .filter((item: any) => item?.company_name?.trim() && Number(item?.percentage) > 0)
        .map((item: any) => ({
          company_name: item.company_name,
          percentage: Number(item.percentage),
          label: `${Number(item.percentage)}%`,
          amount: Math.round((formTHP * Number(item.percentage)) / 100),
        }))

  const roleSelectOptions = useMemo(
    () =>
      ROLES.map((r) => ({
        label: r.replace(/_/g, ' ').toUpperCase(),
        value: r,
      })),
    []
  )

  const subRoleSelectOptions = useMemo(
    () => [
      { label: 'Crew Reguler (Penugasan Tetap)', value: 'crew_regular' },
      { label: 'Crew Backup (Floating / Cadangan)', value: 'crew_backup' },
      { label: 'Trainee', value: 'crew_trainee' },
    ],
    []
  )

  const outletSelectOptions = useMemo(
    () =>
      outlets
        .filter(
          (o) =>
            o.id !== '00000000-0000-0000-0000-000000000000' &&
            o.name.toUpperCase() !== 'SS BACKUP' &&
            !o.name.toLowerCase().includes('tes')
        )
        .map((o) => ({
          label: o.status === 'pending' ? `${o.name} (Persiapan)` : o.name,
          value: o.id,
        })),
    [outlets]
  )

  const onboardingStageSelectOptions = useMemo(() => {
    if (watchSubRole === 'crew_trainee') {
      return [
        { label: 'Tahap 1: Training (7 Hari — Uang Makan Rp 15rb/hari)', value: 'training_7_days' },
        { label: 'Tahap 2: On Job Training (OJT)', value: 'ojt' },
      ]
    }
    return [
      { label: 'Karyawan Reguler (Langsung Aktif)', value: 'regular' },
      { label: 'Tahap 1: Training (7 Hari — Uang Makan Rp 15rb/hari)', value: 'training_7_days' },
      { label: 'Tahap 2: On Job Training (OJT)', value: 'ojt' },
      { label: 'Lulus PKWT', value: 'graduated' },
      { label: 'Tidak Lolos (Gugur)', value: 'failed' },
    ]
  }, [watchSubRole])

  const contractTypeSelectOptions = useMemo(
    () => [
      { label: 'Tetap (Permanent)', value: 'permanent' },
      { label: 'Kontrak (PKWT)', value: 'contract' },
      { label: 'Magang (Internship)', value: 'intern' },
      { label: 'Harian / Freelance', value: 'daily' },
    ],
    []
  )

  const genderSelectOptions = useMemo(
    () => [
      { label: 'Pilih Jenis Kelamin', value: '' },
      { label: 'Laki-laki', value: 'male' },
      { label: 'Perempuan', value: 'female' },
    ],
    []
  )

  const [activeTab, setActiveTab] = useState<'utama' | 'pribadi' | 'darurat' | 'keuangan'>('utama')

  const inputCls =
    'w-full rounded-xl border border-suka-gray-200 px-3 py-2.5 outline-none focus:border-suka-orange focus:ring-1 focus:ring-suka-orange transition-all bg-white text-suka-ink text-sm'
  const labelCls = 'mb-1 block text-xs font-bold text-suka-brown'

  const tabs = [
    { id: 'utama', label: '1. Informasi Utama' },
    { id: 'pribadi', label: '2. Data Pribadi' },
    { id: 'darurat', label: '3. Kontak Darurat' },
    { id: 'keuangan', label: '4. Keuangan & Payroll' },
  ] as const

  const currentIndex = tabs.findIndex((t) => t.id === activeTab)
  const isLastStep = currentIndex === tabs.length - 1
  const isFirstStep = currentIndex === 0

  async function validateStep(stepId: string): Promise<boolean> {
    if (stepId === 'utama') {
      if (duplicateNipOwner) {
        setError('nip', { type: 'manual', message: `NIP sudah terdaftar atas nama ${duplicateNipOwner}` })
        toast.error(`NIP sudah terdaftar atas nama ${duplicateNipOwner}`)
        return false
      }
    }
    if (stepId === 'pribadi') {
      if (duplicateNikOwner) {
        setError('nik', { type: 'manual', message: `NIK sudah terdaftar atas nama ${duplicateNikOwner}` })
        toast.error(`NIK sudah terdaftar atas nama ${duplicateNikOwner}`)
        return false
      }
      const rawNik = (watch('nik') || '').trim()
      if (rawNik && rawNik.length !== 16) {
        setError('nik', { type: 'manual', message: 'NIK harus terdiri dari 16 digit angka' })
        toast.error('NIK KTP harus terdiri dari 16 digit angka')
        return false
      }
    }
    const fields = stepFields[stepId]
    const valid = await trigger(fields as any)
    if (!valid) {
      const currentErrors = (control as any)._formState?.errors || {}
      const failedField = fields?.find((f) => currentErrors[f])
      if (failedField && currentErrors[failedField]?.message) {
        toast.error(String(currentErrors[failedField]?.message))
      } else {
        toast.error('Mohon periksa data yang belum valid pada formulir.')
      }
    }
    return valid
  }

  async function validateThrough(targetIndex: number): Promise<boolean> {
    for (let i = 0; i <= targetIndex; i++) {
      const stepId = tabs[i].id
      const isValid = await validateStep(stepId)
      if (!isValid) {
        setActiveTab(stepId as any)
        return false
      }
    }
    return true
  }

  async function handleNext() {
    const isValid = await validateStep(activeTab)
    if (isValid) {
      if (!isLastStep) setActiveTab(tabs[currentIndex + 1].id as any)
    }
  }

  function handlePrev() {
    if (!isFirstStep) setActiveTab(tabs[currentIndex - 1].id as any)
  }

  const onSubmitForm = async (rawData: any) => {
    const data = rawData as FormData

    const builtAllocations = buildPayrollAllocations(data.payroll_allocations || [], {
      mealCompany: data.meal_allocation_company,
      kasbonCompany: data.kasbon_allocation_company,
      bonusCompany: data.bonus_allocation_company,
    })
    const allocationError = payrollAllocationError(builtAllocations)
    if (allocationError) {
      setActiveTab('keuangan')
      toast.error(allocationError)
      return
    }

    if (duplicateNipOwner) {
      setActiveTab('utama')
      setError('nip', { type: 'manual', message: `NIP sudah terdaftar atas nama ${duplicateNipOwner}` })
      return
    }

    if (duplicateNikOwner) {
      setActiveTab('pribadi')
      setError('nik', { type: 'manual', message: `NIK sudah terdaftar atas nama ${duplicateNikOwner}` })
      return
    }

    const rawNik = (data.nik || '').trim()
    if (rawNik && rawNik.length !== 16) {
      setActiveTab('pribadi')
      setError('nik', { type: 'manual', message: 'NIK harus terdiri dari 16 digit angka' })
      return
    }

    if (!(await validateThrough(tabs.length - 1))) return

    const cleanNik = rawNik ? rawNik : null
    const cleanNip = (data.nip || '').trim() ? (data.nip || '').trim() : null
    const cleanPersonalEmail = (data.email || '').trim() ? (data.email || '').trim() : null
    const cleanPhone = (data.phone || '').trim() ? (data.phone || '').trim() : null

    const isPusatRole = data.role === 'regional_manager' || data.role === 'area_manager'
    let finalOutletId = isPusatRole
      ? (outlets.find((o) => o.id === KANTOR_PUSAT_ID)?.id || KANTOR_PUSAT_ID)
      : data.outlet_id

    if (data.role === 'crew' && data.sub_role === 'crew_backup') {
      finalOutletId = (data.outlet_ids && data.outlet_ids.length > 0)
        ? data.outlet_ids[0]
        : (outlets.find((o) => o.id === KANTOR_PUSAT_ID)?.id || KANTOR_PUSAT_ID)
    }

    const isMultiOutletRole =
      data.role === 'leader' ||
      data.role === 'area_manager' ||
      (data.role === 'crew' && data.sub_role === 'crew_backup')

    const isTrainee = data.role === 'crew' && data.sub_role === 'crew_trainee'
    let calculatedResignDate = data.resign_date || null
    if (isTrainee && data.onboarding_stage === 'training_7_days' && data.join_date) {
      calculatedResignDate = addDays(data.join_date, 6)
    }

    const payload: StaffFormValues = {
      name: data.name.trim(),
      username: data.username ? data.username.trim() : '',
      role: data.role as Role,
      sub_role: data.role === 'crew' ? (data.sub_role || 'crew_regular') : undefined,
      onboarding_stage: data.role === 'crew' ? (data.onboarding_stage || 'regular') : 'regular',
      training_start_date: isTrainee ? (data.join_date || data.training_start_date || null) : (data.training_start_date || null),
      outlet_id: finalOutletId || (outlets[0]?.id || KANTOR_PUSAT_ID),
      outlet_ids: isMultiOutletRole ? (data.outlet_ids ?? []) : [],
      is_bonus_eligible: data.is_bonus_eligible !== undefined ? data.is_bonus_eligible : true,
      nik: cleanNik,
      email: cleanPersonalEmail,
      phone: cleanPhone,
      address_ktp: data.address_ktp || null,
      address_domicile: data.address_domicile || null,
      birth_place: data.birth_place || null,
      birth_date: data.birth_date || null,
      gender: data.gender || null,
      religion: data.religion || null,
      emergency_name: data.emergency_name || null,
      emergency_relationship: data.emergency_relationship || null,
      emergency_phone: data.emergency_phone || null,
      nip: cleanNip,
      contract_type: isTrainee ? null : ((data.contract_type as any) || null),
      join_date: data.join_date || null,
      resign_date: calculatedResignDate,
      leave_quota: isTrainee ? 0 : (data.leave_quota || 0),
      basic_salary: isEditing && !dirtyFields.basic_salary ? undefined : (data.basic_salary ?? 0),
      payroll_allocations: builtAllocations,
      allowance_meal: data.allowance_meal || 0,
      allowance_transport: data.allowance_transport || 0,
      allowance_communication: data.allowance_communication || 0,
      sales_bonus: data.sales_bonus || 0,
      deduction_kasbon: data.deduction_kasbon || 0,
      deduction_bpjs: data.deduction_bpjs || 0,
      allowance_position: data.allowance_position || 0,
      allowance_presence: data.allowance_meal || data.allowance_presence || 0,
      bank_name: data.bank_name || undefined,
      bank_account_number: data.bank_account_number || undefined,
      bank_account_name: data.bank_account_name || undefined,
      npwp: (data.npwp || '').trim() || null,
      bpjs_ketenagakerjaan: (data.bpjs_ketenagakerjaan || '').trim() || null,
      bpjs_kesehatan: (data.bpjs_kesehatan || '').trim() || null,
    }

    if (!isEditing && data.password) {
      payload.password = data.password
    }

    onSubmit(payload)
  }

  return (
    <form onSubmit={formHandleSubmit(onSubmitForm)} className="space-y-6">
      {/* Stepper Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-suka-gray-200 pb-3">
        {tabs.map((tab, idx) => (
          <button
            key={tab.id}
            type="button"
            onClick={async () => {
              if (idx < currentIndex) setActiveTab(tab.id as any)
              else if (idx > currentIndex) {
                if (await validateThrough(idx - 1)) setActiveTab(tab.id as any)
              }
            }}
            className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-suka-brown text-white shadow-md'
                : idx < currentIndex
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-suka-cream text-suka-brown hover:bg-suka-orange hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="bg-[#FDF9F3] rounded-2xl p-4 sm:p-6 border border-suka-brown/10">
        {activeTab === 'utama' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sf-name" className={labelCls}>
                Nama Lengkap <span className="text-red-500">*</span>
              </label>
              <input id="sf-name" className={inputCls} placeholder="Nama Karyawan" {...register('name')} />
              {errors.name && <span className="text-xs text-red-500 mt-1 block">{errors.name.message?.toString()}</span>}
            </div>

            <div>
              <label htmlFor="sf-nip" className={labelCls}>NIP (Nomor Induk Pegawai)</label>
              <input
                id="sf-nip"
                className={`${inputCls} ${duplicateNipOwner || errors.nip ? 'border-red-500 focus:border-red-500 focus:ring-red-500 bg-red-50/20' : ''}`}
                placeholder="NIP-XXXXX"
                {...register('nip')}
              />
              {(errors.nip?.message || duplicateNipOwner) && (
                <span className="text-xs text-red-500 mt-1 block font-medium">
                  ⚠️ {errors.nip?.message?.toString() || `NIP sudah terdaftar atas nama ${duplicateNipOwner}`}
                </span>
              )}
            </div>

            <div>
              <label htmlFor="sf-username" className={labelCls}>
                Username <span className="text-red-500">*</span>
              </label>
              <input
                id="sf-username"
                className={inputCls}
                disabled={isEditing}
                placeholder="username_karyawan"
                {...register('username', {
                  onChange: (e) => {
                    e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
                  },
                })}
              />
              {errors.username && <span className="text-xs text-red-500 mt-1 block">{errors.username.message?.toString()}</span>}
            </div>

            {!isEditing && (
              <div>
                <label htmlFor="sf-password" className={labelCls}>
                  Password Sementara <span className="text-red-500">*</span>
                </label>
                <input id="sf-password" type="text" className={inputCls} {...register('password')} />
                {errors.password && <span className="text-xs text-red-500 mt-1 block">{errors.password.message?.toString()}</span>}
              </div>
            )}

            <div>
              <label htmlFor="sf-role" className={labelCls}>
                Role / Jabatan <span className="text-red-500">*</span>
              </label>
              <Select
                id="sf-role"
                options={roleSelectOptions}
                value={watchRole}
                onChange={(val) => setValue('role', val as any, { shouldValidate: true })}
                placeholder="Pilih Role / Jabatan"
                className="w-full"
              />
            </div>

            {watchRole === 'crew' && (
              <div>
                <label htmlFor="sf-sub-role" className={labelCls}>
                  Sub-Role Crew <span className="text-red-500">*</span>
                </label>
                <Select
                  id="sf-sub-role"
                  options={subRoleSelectOptions}
                  value={watchSubRole}
                  onChange={(val) => setValue('sub_role', val as any, { shouldValidate: true })}
                  placeholder="Pilih Sub-Role Crew"
                  className="w-full"
                />
              </div>
            )}

            {!(watchRole === 'crew' && watchSubRole === 'crew_backup') && (
              <div>
                <label htmlFor="sf-outlet" className={labelCls}>
                  Outlet Penugasan <span className="text-red-500">*</span>
                </label>
                {watchRole === 'regional_manager' ||
                watchRole === 'area_manager' ||
                watchRole === 'developer' ||
                isRendyOrDeveloperStaff(initial as any) ? (
                  <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-sm font-bold shadow-xs">
                    <Building2 size={16} className="text-amber-700 shrink-0" />
                    <span>KANTOR PUSAT (Otomatis)</span>
                  </div>
                ) : (
                  <Select
                    id="sf-outlet"
                    options={outletSelectOptions}
                    value={watch('outlet_id')}
                    onChange={(val) => setValue('outlet_id', val, { shouldValidate: true })}
                    placeholder="Pilih Outlet Penugasan"
                    className="w-full"
                  />
                )}
              </div>
            )}

            {watchRole === 'crew' && (
              <>
                <div>
                  <label htmlFor="sf-onboarding-stage" className={labelCls}>Tahap Kepegawaian</label>
                  <Select
                    id="sf-onboarding-stage"
                    options={onboardingStageSelectOptions}
                    value={watchOnboardingStage}
                    onChange={(val) => setValue('onboarding_stage', val as any, { shouldValidate: true })}
                    placeholder="Pilih Tahap Kepegawaian"
                    className="w-full"
                  />
                </div>

                {watchSubRole !== 'crew_trainee' &&
                  (watchOnboardingStage === 'training_7_days' || watchOnboardingStage === 'ojt') && (
                    <div>
                      <label htmlFor="sf-training-date" className={labelCls}>Tanggal Mulai Training</label>
                      <input id="sf-training-date" type="date" className={inputCls} {...register('training_start_date')} />
                      <span className="text-[11px] text-suka-gray-500 mt-1 block">
                        Patokan Hari ke-1 s/d Hari ke-15+ untuk evaluasi kelayakan Area Manager.
                      </span>
                    </div>
                )}
              </>
            )}

            {!(watchRole === 'crew' && watchSubRole === 'crew_trainee') && (
              <>
                <div>
                  <label htmlFor="sf-contract" className={labelCls}>Jenis Kontrak</label>
                  <Select
                    id="sf-contract"
                    options={contractTypeSelectOptions}
                    value={watch('contract_type')}
                    onChange={(val) => setValue('contract_type', val as any, { shouldValidate: true })}
                    placeholder="Pilih Jenis Kontrak"
                    className="w-full"
                  />
                </div>

                <div>
                  <label htmlFor="sf-leave" className={labelCls}>Kuota Cuti Tahunan (Hari)</label>
                  <input id="sf-leave" type="number" min={0} className={inputCls} {...register('leave_quota')} />
                </div>
              </>
            )}

            <div>
              <label htmlFor="sf-join" className={labelCls}>
                {watchRole === 'crew' && watchSubRole === 'crew_trainee'
                  ? (watchOnboardingStage === 'training_7_days'
                      ? 'Tanggal Mulai Training (Tahap 1)'
                      : 'Tanggal Mulai OJT (Tahap 2)')
                  : 'Tanggal Mulai Bekerja'}
              </label>
              <input id="sf-join" type="date" className={inputCls} {...register('join_date')} />
            </div>

            <div>
              <label htmlFor="sf-resign" className={labelCls}>
                {watchRole === 'crew' && watchSubRole === 'crew_trainee'
                  ? (watchOnboardingStage === 'training_7_days'
                      ? 'Tanggal Selesai Training (Otomatis 7 Hari)'
                      : 'Tanggal Selesai OJT')
                  : 'Tanggal Selesai / Habis Kontrak'}
              </label>
              {watchRole === 'crew' && watchSubRole === 'crew_trainee' && watchOnboardingStage === 'training_7_days' ? (
                <div>
                  <input
                    id="sf-resign"
                    type="date"
                    readOnly
                    tabIndex={-1}
                    className={`${inputCls} bg-stone-100 text-stone-700 border-dashed cursor-not-allowed font-semibold`}
                    {...register('resign_date')}
                  />
                  <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2 py-0.5 mt-1 inline-flex items-center gap-1 font-semibold">
                    ⚡ Otomatis 7 hari kalender dari tanggal mulai bekerja
                  </span>
                </div>
              ) : (
                <input id="sf-resign" type="date" className={inputCls} {...register('resign_date')} />
              )}
            </div>

            {(watchRole === 'leader' ||
              watchRole === 'area_manager' ||
              (watchRole === 'crew' && watchSubRole === 'crew_backup')) && (
              <div className="col-span-1 md:col-span-2 mt-2">
                <label className={labelCls}>
                  {watchRole === 'crew'
                    ? 'Outlet Penugasan Floating (Crew Backup)'
                    : 'Outlet Binaan / Supervisi'}
                </label>
                <p className="text-[11px] text-suka-gray-500 mb-1.5">
                  {watchRole === 'crew'
                    ? 'Pilih outlet-outlet tempat crew backup ini dapat dijadwalkan shift dan melakukan absensi.'
                    : 'Pilih outlet-outlet yang berada di bawah pengawasan supervisi staf ini.'}
                </p>
                <Controller
                  name="outlet_ids"
                  control={control}
                  render={({ field }) => (
                    <OutletMultiSelect outlets={outlets} selected={field.value} onChange={field.onChange} />
                  )}
                />
              </div>
            )}

            {watchRole === 'regional_manager' && (
              <div className="col-span-1 md:col-span-2 p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs font-semibold text-amber-900 flex items-center gap-2.5">
                <Building2 size={18} className="text-amber-700 shrink-0" />
                <span>
                  Regional Manager berpusat di Kantor Pusat dan secara otomatis memiliki hak supervisi &amp; akses monitoring ke seluruh outlet.
                </span>
              </div>
            )}
          </div>
        )}

        {activeTab === 'pribadi' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sf-nik" className={labelCls}>NIK KTP (16 Digit)</label>
              <input
                id="sf-nik"
                className={`${inputCls} ${duplicateNikOwner || errors.nik ? 'border-red-500 focus:border-red-500 focus:ring-red-500 bg-red-50/20' : ''}`}
                maxLength={16}
                placeholder="320xxxxxxxxxxxxx (16 digit)"
                {...register('nik', {
                  onChange: (e) => {
                    e.target.value = e.target.value.replace(/\D/g, '')
                  },
                })}
              />
              {(errors.nik?.message || duplicateNikOwner) && (
                <span className="text-xs text-red-500 mt-1 block font-medium">
                  ⚠️ {errors.nik?.message?.toString() || `NIK sudah terdaftar atas nama ${duplicateNikOwner}`}
                </span>
              )}
            </div>

            <div>
              <label htmlFor="sf-email" className={labelCls}>Email Pribadi</label>
              <input id="sf-email" type="email" className={inputCls} placeholder="nama@email.com" {...register('email')} />
              {errors.email && (
                <span className="text-xs text-red-500 mt-1 block font-medium">
                  {errors.email.message?.toString()}
                </span>
              )}
            </div>

            <div>
              <label htmlFor="sf-phone" className={labelCls}>No. WhatsApp / Telepon</label>
              <input id="sf-phone" className={inputCls} placeholder="08xxxxxxxxxx" {...register('phone')} />
              {errors.phone && (
                <span className="text-xs text-red-500 mt-1 block font-medium">
                  {errors.phone.message?.toString()}
                </span>
              )}
            </div>

            <div>
              <label htmlFor="sf-gender" className={labelCls}>Jenis Kelamin</label>
              <Select
                id="sf-gender"
                options={genderSelectOptions}
                value={watch('gender')}
                onChange={(val) => setValue('gender', val as any, { shouldValidate: true })}
                placeholder="Pilih Jenis Kelamin"
                className="w-full"
                error={!!errors.gender}
              />
              {errors.gender && (
                <span className="text-xs text-red-500 mt-1 block font-medium">
                  {errors.gender.message?.toString()}
                </span>
              )}
            </div>

            <div>
              <label htmlFor="sf-birthplace" className={labelCls}>Tempat Lahir</label>
              <input id="sf-birthplace" className={inputCls} placeholder="Kota Lahir" {...register('birth_place')} />
            </div>

            <div>
              <label htmlFor="sf-birthdate" className={labelCls}>Tanggal Lahir</label>
              <input id="sf-birthdate" type="date" className={inputCls} {...register('birth_date')} />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="sf-address-ktp" className={labelCls}>Alamat KTP</label>
              <textarea id="sf-address-ktp" rows={2} className={inputCls} placeholder="Alamat lengkap sesuai KTP" {...register('address_ktp')} />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="sf-address-domicile" className={labelCls}>Alamat Domisili Saat Ini</label>
              <textarea id="sf-address-domicile" rows={2} className={inputCls} placeholder="Alamat tempat tinggal saat ini" {...register('address_domicile')} />
            </div>
          </div>
        )}

        {activeTab === 'darurat' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 bg-amber-50 rounded-xl p-3 text-xs text-amber-900 border border-amber-200">
              ⚠️ Kontak darurat wajib dihubungi saat terjadi hal kritis atau darurat medis pada karyawan di outlet.
            </div>

            <div>
              <label htmlFor="sf-emg-name" className={labelCls}>Nama Lengkap Kontak Darurat</label>
              <input id="sf-emg-name" className={inputCls} placeholder="Nama Orang Terdekat" {...register('emergency_name')} />
            </div>

            <div>
              <label htmlFor="sf-emg-rel" className={labelCls}>Hubungan</label>
              <input id="sf-emg-rel" className={inputCls} placeholder="Orang Tua / Pasangan / Saudara" {...register('emergency_relationship')} />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="sf-emg-phone" className={labelCls}>Nomor Telepon Darurat</label>
              <input id="sf-emg-phone" className={inputCls} placeholder="08xxxxxxxxxx" {...register('emergency_phone')} />
            </div>
          </div>
        )}

        {activeTab === 'keuangan' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 bg-suka-orange/10 rounded-xl p-3 text-xs text-suka-brown border border-suka-orange/20 font-medium">
              🔒 Komponen Gaji &amp; Nomor Rekening Transfer Bank Staf.
            </div>

            {/* 1. Komponen Penerimaan (Earnings) */}
            <div className="md:col-span-2 flex items-center gap-1.5 text-xs font-black uppercase text-emerald-800 tracking-wider bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
              <DollarSign size={14} className="text-emerald-600" />
              <span>1. Komponen Penerimaan (Earnings)</span>
            </div>

            <div>
              <Controller
                name="basic_salary"
                control={control}
                render={({ field }) => (
                  <CurrencyInput
                    id="sf-basic-salary"
                    label={watchOnboardingStage === 'ojt' ? 'Gaji Pokok Acuan OJT (Rp)' : 'Gaji Pokok (Rp)'}
                    className={inputCls}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                  />
                )}
              />
              {watchOnboardingStage === 'ojt' && (
                <span className="text-[11px] text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-md px-2 py-1 mt-1.5 inline-flex items-center gap-1 font-semibold">
                  ℹ️ Tahap OJT: Gaji Pokok dihitung otomatis prorata (Rp 2.000.000 / 26 x jumlah hadir absensi) saat generate payroll.
                </span>
              )}
            </div>

            <div>
              <Controller
                name="allowance_meal"
                control={control}
                render={({ field }) => (
                  <CurrencyInput
                    id="sf-allowance-meal"
                    label="Tunjangan Makan (Rp)"
                    className={inputCls}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            <div>
              <Controller
                name="allowance_transport"
                control={control}
                render={({ field }) => (
                  <CurrencyInput
                    id="sf-allowance-trans"
                    label="Tunjangan Transportasi (Rp)"
                    className={inputCls}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            <div>
              <Controller
                name="allowance_communication"
                control={control}
                render={({ field }) => (
                  <CurrencyInput
                    id="sf-allowance-comms"
                    label="Tunjangan Telekomunikasi (Rp)"
                    className={inputCls}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            <div>
              <Controller
                name="sales_bonus"
                control={control}
                render={({ field }) => (
                  <CurrencyInput
                    id="sf-sales-bonus"
                    label="Sales Bonus (Rp)"
                    className={inputCls}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            <div>
              <Controller
                name="allowance_position"
                control={control}
                render={({ field }) => (
                  <CurrencyInput
                    id="sf-allowance-pos"
                    label="Tunjangan Jabatan (Rp) [Opsional]"
                    className={inputCls}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            {/* 2. Komponen Potongan Rutin (Deductions) */}
            <div className="md:col-span-2 flex items-center gap-1.5 text-xs font-black uppercase text-red-800 tracking-wider bg-red-50 px-3 py-1.5 rounded-xl border border-red-200 mt-2">
              <ShieldAlert size={14} className="text-red-600" />
              <span>2. Komponen Potongan Rutin (Deductions)</span>
            </div>

            <div>
              <Controller
                name="deduction_kasbon"
                control={control}
                render={({ field }) => (
                  <CurrencyInput
                    id="sf-ded-kasbon"
                    label="Potongan Kasbon (Rp)"
                    className={inputCls}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            <div>
              <Controller
                name="deduction_bpjs"
                control={control}
                render={({ field }) => (
                  <CurrencyInput
                    id="sf-ded-bpjs"
                    label="Potongan BPJS (Rp)"
                    className={inputCls}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            <div className="md:col-span-2 rounded-2xl border border-suka-gray-200 p-4 bg-white">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                <div>
                  <h4 className="text-xs font-black text-suka-brown uppercase tracking-wider">Pembagian Beban Gaji per PT</h4>
                  <p className="text-xs text-suka-gray-500 mt-1">Atur persentase beban THP karyawan untuk setiap badan usaha. Total harus 100%.</p>
                </div>
                <span className={`text-sm font-black ${Math.abs(allocationTotal - 100) < 0.0001 ? 'text-emerald-700' : 'text-rose-600'}`}>
                  Total {allocationTotal}%
                </span>
              </div>
              <div className="space-y-2">
                {allocationFields.map((field, index) => (
                  <div key={field.id} className="grid grid-cols-1 sm:grid-cols-[1fr_130px_auto] gap-2 items-end">
                    <div>
                      {index === 0 && <label className={labelCls}>Nama PT</label>}
                      <select className={inputCls} {...register(`payroll_allocations.${index}.company_name`)}>
                        <option value="">Pilih PT</option>
                        {PAYROLL_COMPANIES.map((company) => (
                          <option
                            key={company}
                            value={company}
                            disabled={payrollAllocations.some((item: any, selectedIndex: number) => selectedIndex !== index && item?.company_name === company)}
                          >
                            {company}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      {index === 0 && <label className={labelCls}>Persentase (%)</label>}
                      <input type="number" min="0.01" max="100" step="0.01" className={inputCls} {...register(`payroll_allocations.${index}.percentage`, { valueAsNumber: true })} />
                    </div>
                    <button type="button" onClick={() => removeAllocation(index)} disabled={allocationFields.length === 1} className="h-10 px-3 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold disabled:opacity-40">
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => appendAllocation({ company_name: '', percentage: 0 })} disabled={allocationFields.length >= PAYROLL_COMPANIES.length} className="mt-3 px-3 py-2 rounded-xl border border-suka-orange/30 text-suka-orange text-xs font-bold hover:bg-orange-50 disabled:opacity-40 disabled:cursor-not-allowed">
                + Tambah PT
              </button>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-suka-gray-100">
                <div>
                  <label className={labelCls}>PT Penanggung Uang Makan (Opsional)</label>
                  <select className={inputCls} {...register('meal_allocation_company')}>
                    <option value="">Ikuti alokasi utama di atas</option>
                    {PAYROLL_COMPANIES.map((company) => (
                      <option key={company} value={company}>{company}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>PT Penanggung Potongan Kasbon (Opsional)</label>
                  <select className={inputCls} {...register('kasbon_allocation_company')}>
                    <option value="">Ikuti alokasi utama di atas</option>
                    {PAYROLL_COMPANIES.map((company) => (
                      <option key={company} value={company}>{company}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>PT Penanggung Bonus / Reward (Opsional)</label>
                  <select className={inputCls} {...register('bonus_allocation_company')}>
                    <option value="">Ikuti alokasi utama di atas</option>
                    {PAYROLL_COMPANIES.map((company) => (
                      <option key={company} value={company}>{company}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-3 rounded-xl border border-orange-100 bg-orange-50/60 p-3">
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-bold text-suka-brown">Pratinjau pembagian dari estimasi THP</span>
                  <span className="font-semibold text-suka-gray-600">Total alokasi {allocationTotal}%</span>
                </div>
                {allocationPreview.length > 0 ? (
                  <div className="mt-2 space-y-1.5">
                    {allocationPreview.map((item: any) => (
                      <div key={item.company_name} className="flex justify-between gap-3 text-sm">
                        <span className="text-suka-gray-700">{item.company_name} ({item.label})</span>
                        <span className="font-bold tabular-nums text-suka-brown">{formatRupiah(item.amount)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-suka-gray-500">Pilih PT dan isi persentasenya untuk melihat estimasi nominal.</p>
                )}
                <p className="mt-2 text-[11px] leading-relaxed text-suka-gray-500">
                  Estimasi memakai THP dari komponen di atas. Pastikan total persentase 100%; nominal payroll aktual bisa berubah karena bonus, lembur, atau potongan periode berjalan.
                </p>
              </div>
            </div>

            {/* 3. Live Take Home Pay Summary */}
            <div className="md:col-span-2 p-3.5 rounded-2xl bg-[#FDF9F3] border-2 border-suka-orange/40 flex flex-wrap justify-between items-center gap-2 shadow-xs">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-suka-gray-500 block">
                  Estimasi Gaji Bersih / Take Home Pay (THP)
                </span>
                <div className="flex items-center gap-3 text-xs mt-0.5">
                  <span className="text-emerald-700 font-bold">Penerimaan: {formatRupiah(formEarnings)}</span>
                  <span className="text-red-600 font-bold">Potongan: -{formatRupiah(formDeductions)}</span>
                </div>
              </div>
              <span className="text-lg font-black text-suka-orange font-mono">
                {formatRupiah(formTHP)}
              </span>
            </div>

            {/* 4. Rekening Bank & Pajak */}
            <div className="md:col-span-2 border-t border-suka-gray-200 my-1 pt-2">
              <h4 className="text-xs font-bold text-suka-brown uppercase tracking-wider mb-2">Informasi Rekening Bank &amp; Pajak</h4>
            </div>

            <div>
              <label htmlFor="sf-npwp" className={labelCls}>NPWP</label>
              <input id="sf-npwp" className={inputCls} placeholder="Nomor NPWP" {...register('npwp')} />
            </div>

            <div>
              <label htmlFor="sf-bpjs-ket" className={labelCls}>BPJS Ketenagakerjaan</label>
              <input id="sf-bpjs-ket" className={inputCls} placeholder="No. BPJS Ketenagakerjaan" {...register('bpjs_ketenagakerjaan')} />
            </div>

            <div>
              <label htmlFor="sf-bpjs-kes" className={labelCls}>BPJS Kesehatan</label>
              <input id="sf-bpjs-kes" className={inputCls} placeholder="No. BPJS Kesehatan" {...register('bpjs_kesehatan')} />
            </div>

            <div>
              <label htmlFor="sf-bank-name" className={labelCls}>Nama Bank</label>
              <input id="sf-bank-name" className={inputCls} placeholder="BCA / Mandiri / BNI / BRI" {...register('bank_name')} />
            </div>

            <div>
              <label htmlFor="sf-bank-acc-num" className={labelCls}>Nomor Rekening</label>
              <input id="sf-bank-acc-num" className={inputCls} placeholder="Nomor Rekening" {...register('bank_account_number')} />
            </div>

            <div>
              <label htmlFor="sf-bank-acc-name" className={labelCls}>Nama Pemilik Rekening</label>
              <input id="sf-bank-acc-name" className={inputCls} placeholder="Nama Sesuai Buku Tabungan" {...register('bank_account_name')} />
            </div>
          </div>
        )}
      </div>

      {/* Buttons */}
      <div className="flex justify-between items-center pt-3 border-t border-suka-brown/10">
        <Button
          type="button"
          variant="secondary"
          disabled={isFirstStep}
          onClick={handlePrev}
          className="rounded-xl px-5 py-2 font-bold"
        >
          Sebelumnya
        </Button>

        {!isLastStep ? (
          <Button
            type="button"
            onClick={handleNext}
            className="rounded-xl px-5 py-2 font-bold bg-suka-orange hover:bg-suka-orange/90 text-white"
          >
            Selanjutnya
          </Button>
        ) : (
          <Button
            type="submit"
            disabled={submitting}
            className="rounded-xl px-6 py-2.5 font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {submitting ? 'Menyimpan...' : 'Simpan Profil Karyawan'}
          </Button>
        )}
      </div>
    </form>
  )
}

import type { Role, StaffStatus, AccountCategory, CrewSubRole, OnboardingStage } from '@suka/auth'

export type { Role, StaffStatus, AccountCategory, CrewSubRole, OnboardingStage }

export const ACCOUNT_CATEGORY_LABELS: Record<AccountCategory, string> = {
  employee: 'Karyawan',
  system_bot: 'Bot / AI',
  kiosk: 'Kiosk / Perangkat',
  mitra_owner: 'Mitra Owner',
  testing: 'Akun Testing',
}

export const CREW_SUB_ROLE_LABELS: Record<CrewSubRole, string> = {
  crew_regular: 'Crew Reguler',
  crew_backup: 'Crew Backup',
  crew_trainee: 'Trainee',
}

export const ONBOARDING_STAGE_LABELS: Record<OnboardingStage, string> = {
  training_7_days: 'Training (7 Hari)',
  ojt: 'On Job Training (OJT)',
  graduated: 'Lulus PKWT',
  regular: 'Karyawan Reguler',
  failed: 'Tidak Lolos (Gugur)',
}

export interface Outlet {
  id: string
  slug: string
  name: string
  address: string | null
  lat: number
  lng: number
  type: string
  is_active: boolean
  status?: string | null
  region?: string | null
}

export interface StaffRow {
  id: string
  name: string
  role: Role
  sub_role?: CrewSubRole | null
  onboarding_stage?: OnboardingStage | null
  training_start_date?: string | null
  status: StaffStatus
  account_category?: AccountCategory
  username: string | null
  outlet_id: string | null
  outlets: { name: string } | null
  outlet_ids: string[]
  is_bonus_eligible?: boolean
  nik?: string | null
  email?: string | null
  phone?: string | null
  address_ktp?: string | null
  address_domicile?: string | null
  birth_place?: string | null
  birth_date?: string | null
  gender?: 'male' | 'female' | null
  religion?: string | null
  emergency_name?: string | null
  emergency_relationship?: string | null
  emergency_phone?: string | null
  nip?: string | null
  contract_type?: 'permanent' | 'contract' | 'intern' | 'daily' | null
  join_date?: string | null
  resign_date?: string | null
  leave_quota?: number | null
  /** PT pemberi kerja (`outlet_staff.entitas_id`). */
  entitas_id?: string | null
  /** Izin melihat data gaji (khusus admin_hr). */
  boleh_lihat_gaji?: boolean | null
  financials?: {
    basic_salary: number
    payroll_allocations?: PayrollAllocation[] | null
    allowance_meal?: number
    allowance_transport?: number
    allowance_communication?: number
    sales_bonus?: number
    deduction_kasbon?: number
    deduction_bpjs?: number
    allowance_position?: number
    allowance_presence?: number
    bank_name: string
    bank_account_number: string
    bank_account_name: string
    npwp?: string | null
    bpjs_ketenagakerjaan?: string | null
    bpjs_kesehatan?: string | null
  } | null
}

export interface StaffFormValues {
  name: string
  username: string
  password?: string
  role: Role
  sub_role?: CrewSubRole
  onboarding_stage?: OnboardingStage
  training_start_date?: string | null
  account_category?: AccountCategory
  outlet_id: string
  outlet_ids: string[]
  is_bonus_eligible?: boolean
  nik?: string | null
  email?: string | null
  phone?: string | null
  address_ktp?: string | null
  address_domicile?: string | null
  birth_place?: string | null
  birth_date?: string | null
  gender?: 'male' | 'female' | null
  religion?: string | null
  emergency_name?: string | null
  emergency_relationship?: string | null
  emergency_phone?: string | null
  nip?: string | null
  contract_type?: 'permanent' | 'contract' | 'intern' | 'daily' | null
  join_date?: string | null
  resign_date?: string | null
  leave_quota?: number | null
  /** PT pemberi kerja (`outlet_staff.entitas_id`). */
  entitas_id?: string | null
  /** Izin melihat data gaji (khusus admin_hr). */
  boleh_lihat_gaji?: boolean
  basic_salary?: number
  payroll_allocations?: PayrollAllocation[]
  allowance_meal?: number
  allowance_transport?: number
  allowance_communication?: number
  sales_bonus?: number
  deduction_kasbon?: number
  deduction_bpjs?: number
  allowance_position?: number
  allowance_presence?: number
  bank_name?: string
  bank_account_number?: string
  bank_account_name?: string
  npwp?: string | null
  bpjs_ketenagakerjaan?: string | null
  bpjs_kesehatan?: string | null
}

export type PayrollAllocationComponent = 'all' | 'meal' | 'kasbon' | 'bonus'

export interface PayrollAllocation {
  company_name: string
  percentage: number
  /**
   * Opsional:
   * - undefined / 'all': alokasi utama (gaji pokok, lembur, & komponen umum)
   * - 'meal': override PT penanggung uang makan
   * - 'kasbon': override PT penanggung potongan kasbon
   * - 'bonus': override PT penanggung bonus / reward absensi (`sales_bonus`)
   */
  component?: PayrollAllocationComponent
}

export type StaffSortKey = 'name' | 'username' | 'role' | 'outlet' | 'status' | 'salary' | 'date' | 'flag_status'
export type SortOrder = 'asc' | 'desc'

export interface StaffFilterValues {
  search: string
  outletId: string
  role: string
  subRole?: string
  onboardingStage?: string
  status: string
  category?: string
  /** Filter PT pemberi kerja (`entitas.id`); kosong = semua PT. */
  entitasId?: string
  sortBy?: StaffSortKey
  sortOrder?: SortOrder
}

// ── Onboarding & Evaluation ──────────────────────────────────
export interface CrewOnboardingEvaluation {
  id: string
  staff_id: string
  evaluator_id: string | null
  outlet_id: string | null
  evaluation_date: string
  day_count_at_eval: number
  decision: 'pass_pkwt' | 'extend_ojt' | 'failed'
  scores: {
    technical?: number
    sop?: number
    hygiene?: number
    attendance?: number
    attitude?: number
    [key: string]: any
  }
  notes: string | null
  status: 'draft' | 'submitted' | 'verified_hr'
  created_at?: string
  updated_at?: string
  outlet_staff?: { name: string; role: string; sub_role?: string; outlets?: { name: string } | null }
  evaluator?: { name: string; role: string }
  outlets?: { name: string }
}

// ── Attendance ──────────────────────────────────────────────
export type AttendanceStatus = 'hadir' | 'terlambat' | 'izin' | 'sakit' | 'alfa' | 'cuti' | 'libur'

export interface AttendanceLog {
  id: string
  staff_id: string
  outlet_id: string
  date: string
  clock_in: string | null
  clock_out: string | null
  status: AttendanceStatus
  /** Status mentah clock-in pertama (tepat/telat/telat_toleransi/alpha). 'telat_toleransi' = hadir tapi telat dalam toleransi. */
  status_in?: string | null
  /** absen = dari clock-in; cuti = izin/sakit/cuti disetujui; alfa = tidak hadir */
  sumber?: 'absen' | 'cuti' | 'alfa'
  late_minutes: number
  /** Status mentah absen pulang (RPC hr_absensi_harian). Hanya 'lebih_awal' yang diberi label. */
  out_status?: string | null
  out_minutes?: number | null
  notes: string | null
  photo_url?: string | null
  clock_out_photo_url?: string | null
  lat?: number | null
  lng?: number | null
  is_mock_location?: boolean | null
  created_at?: string
  updated_at?: string
  outlet_staff?: { name: string; role: string; username?: string | null }
  outlets?: { name: string }
}

export interface AttendanceFilterValues {
  dateFrom: string
  dateTo: string
  outletId: string
  status: string
}

// ── Leave ───────────────────────────────────────────────────
export type LeaveStatus = 'pending' | 'approved' | 'rejected'

export interface LeaveRequest {
  id: string
  staff_id: string
  leave_type: string
  start_date: string
  end_date: string
  days: number
  reason: string | null
  status: LeaveStatus
  approved_by: string | null
  approved_at: string | null
  rejection_note: string | null
  attachment_url?: string | null
  created_at: string
  outlet_staff?: {
    name: string
    role: string
    leave_quota: number | null
    outlet_id?: string | null
    outlets?: { name: string } | null
  }
}

// ── Payroll ─────────────────────────────────────────────────
export type PayrollStatus = 'draft' | 'finalized'

export interface PayrollRecord {
  id: string
  staff_id: string
  period_month: number
  period_year: number
  basic_salary: number
  allowance_meal?: number
  allowance_transport?: number
  allowance_communication?: number
  sales_bonus?: number
  deduction_kasbon?: number
  deduction_bpjs?: number
  allowance_position: number
  allowance_presence: number
  bonus: number
  bonus_note: string | null
  deductions: number
  deduction_note: string | null
  total_salary: number
  payroll_allocations?: PayrollAllocation[] | null
  /** Snapshot PT pemberi kerja saat slip dibuat. */
  entitas_id?: string | null
  /** Relasi `entitas` (bila di-join di query). */
  entitas?: { kode: string; nama: string } | null
  status: PayrollStatus
  /** Status pencairan oleh finance: unpaid → pending (diajukan) → paid. */
  payment_status?: string | null
  paid_at?: string | null
  /** Komponen gaji − potongan, dibekukan DB saat gaji final (boleh negatif). */
  gaji_neto?: number | null
  /** Finalisasi kedua: bonus (penjualan + reward + lembur) dikunci terpisah dari gaji. */
  bonus_status?: 'draft' | 'final' | null
  bonus_final_at?: string | null
  /** Status cair per termin: gaji tgl 1, bonus tgl 3. */
  gaji_payment_status?: string | null
  bonus_payment_status?: string | null
  gaji_paid_at?: string | null
  bonus_paid_at?: string | null
  created_at?: string
  updated_at?: string
  outlet_staff?: {
    name: string
    role: string
    sub_role?: CrewSubRole | null
    onboarding_stage?: OnboardingStage | null
    outlet_id: string
    phone?: string | null
    outlets: { name: string } | null
    financials?: {
      bank_name: string
      bank_account_number: string
      bank_account_name: string
    } | null
  }
}

// ── Cash Advance ────────────────────────────────────────────
export type CashAdvanceStatus = 'active' | 'paid_off' | 'pending' | 'rejected' | 'menunggu_cair'

export interface CashAdvance {
  id: string
  staff_id: string
  amount: number
  amount_requested?: number | null
  remaining: number
  reason: string | null
  status: CashAdvanceStatus
  status_hr?: 'pending' | 'approved' | 'rejected'
  status_spv?: string | null
  installment_months?: number | null
  approved_by: string | null
  approved_at?: string | null
  rejection_note?: string | null
  approval_note?: string | null
  /** Diisi RPC finance_cairkan_kasbon; NULL pada kasbon aktif = dicairkan sebelum alur finance. */
  dicairkan_at?: string | null
  dicairkan_oleh?: string | null
  dicairkan_dari?: string | null
  metode_cair?: 'transfer' | 'tunai' | null
  bukti_cair?: string | null
  cash_transaction_id?: string | null
  ditolak_finance_at?: string | null
  ditolak_finance_oleh?: string | null
  created_at: string
  outlet_staff?: { name: string }
  cash_advance_payments?: CashAdvancePayment[]
}

export interface CashAdvancePayment {
  id: string
  cash_advance_id: string
  amount: number
  payment_date: string
  note: string | null
  created_at?: string
}

// ── Contract Monitoring ─────────────────────────────────────
export interface StaffContract {
  id: string
  staff_id: string
  contract_number?: string | null
  contract_type: 'PKWT' | 'Probation' | 'Tetap' | 'Internship' | 'Harian' | string
  start_date: string
  end_date: string | null
  status: 'active' | 'expiring_soon' | 'expired' | 'renewed'
  notes?: string | null
  document_url?: string | null
  created_at?: string
  outlet_staff?: { name: string; role: string; outlets?: { name: string } | null; phone?: string | null }
}

// ── Shift Roster ────────────────────────────────────
export type ShiftType = 'Pagi' | 'Siang' | 'Sore' | 'Malam' | 'Middle' | 'Full' | 'Off'

export interface ShiftRosterItem {
  id: string
  staff_id: string
  outlet_id: string
  date: string // YYYY-MM-DD
  shift: ShiftType
  notes?: string | null
  outlet_staff?: { name: string; role: string }
}

// ── Discipline & Warning ────────────────────────────────────
export type WarningLevel = 'Teguran' | 'Teguran Lisan' | 'SP1' | 'SP2' | 'SP3' | 'Skorsing'

export interface DisciplineRecord {
  id: string
  staff_id: string
  warning_level: WarningLevel
  incident_date?: string
  issue_date?: string
  expiry_date?: string | null
  expires_at?: string
  reason: string
  action_plan?: string
  issued_by?: string
  issued_at?: string
  created_by?: string | null
  document_url?: string | null
  status: 'active' | 'resolved' | 'expired'
  outlet_staff?: { name: string; role: string; outlets?: { name: string } | null }
}

// ── Performance & KPI ───────────────────────────────────────
export interface PerformanceRecord {
  staff_id: string
  staff_name: string
  role: string
  outlet_name: string
  period: string // YYYY-MM
  attendance_rate: number // %
  punctuality_rate: number // %
  total_working_days: number
  total_late_minutes: number
  crew_bonus: number
  kpi_score: number
  grade: 'A' | 'B' | 'C' | 'D'
}

// ── Emergency Crew Backup (BKO Sementara) ─────────────────────
export type EmergencyAssignmentStatus = 'active' | 'completed' | 'cancelled'

export interface EmergencyCrewAssignment {
  id: string
  staff_id: string
  origin_outlet_id: string
  target_outlet_id: string
  assignment_date: string // YYYY-MM-DD
  reason: string | null
  status: EmergencyAssignmentStatus
  assigned_by: string | null
  created_at: string
  updated_at: string
  staff?: {
    id: string
    name: string
    role: string
    sub_role?: string | null
    avatar_url?: string | null
    phone?: string | null
  }
  origin_outlet?: {
    id: string
    name: string
    type?: string
  }
  target_outlet?: {
    id: string
    name: string
    type?: string
  }
  assigned_by_staff?: {
    id: string
    name: string
  }
  today_attendance?: {
    has_attended: boolean
    first_in?: string | null
    last_out?: string | null
  }
}

export interface CreateEmergencyAssignmentInput {
  staff_id: string
  target_outlet_id: string
  assignment_date: string
  reason?: string
}

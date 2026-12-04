import type { Domain } from '@/lib/hermes/domain'

/**
 * Scope domain untuk MCP Connector (ChatGPT / Claude).
 * Mencakup domain aktif di admin-dashboard + 'marcom' (bridge ke apps/marcom).
 * Nilai di sini WAJIB juga ada di CHECK mcp_oauth_code/mcp_oauth_session
 * (migration 20261204160000).
 */
export const MCP_SCOPES = [
  'penjualan',
  'stok',
  'absensi',
  'finance',
  'sistem',
  'review',
  'mitra',
  'app_retail',
  'marcom',
  'hr_rinci',
] as const

export type McpScope = (typeof MCP_SCOPES)[number]

/** Scope yang dicentang secara default pada layar OAuth consent (tanpa hr_rinci). */
export const MCP_DEFAULT_SCOPES: readonly McpScope[] = [
  'penjualan',
  'stok',
  'absensi',
  'finance',
  'sistem',
  'review',
  'mitra',
  'app_retail',
  'marcom',
]

/** Role outlet_staff yang diizinkan menyambungkan ChatGPT / Claude. */
export const ALLOWED_CONNECTOR_ROLES = ['owner', 'admin', 'developer'] as const
export type AllowedConnectorRole = (typeof ALLOWED_CONNECTOR_ROLES)[number]

/** Role yang diizinkan membuka data sensitif hr_rinci (gaji & kasbon personal). */
export const HR_RINCI_ALLOWED_ROLES = ['owner', 'developer'] as const

export interface InfoScopeMcp {
  id: McpScope
  label: string
  deskripsi: string
  sensitif?: boolean
}

export const INFO_SCOPE_MCP: readonly InfoScopeMcp[] = [
  {
    id: 'penjualan',
    label: 'Penjualan',
    deskripsi: 'Omzet harian/bulanan, tren outlet, perbandingan kanal & menu terlaris.',
  },
  {
    id: 'stok',
    label: 'Stok & Distribusi',
    deskripsi: 'Saldo bahan baku outlet, alert reorder, opname, dan surat jalan distribusi.',
  },
  {
    id: 'absensi',
    label: 'Absensi',
    deskripsi: 'Kehadiran kru outlet & kantor pusat, keterlambatan, dan status buka/tutup toko.',
  },
  {
    id: 'finance',
    label: 'Finance',
    deskripsi: 'OPEX, kas kecil, selisih kasir, setoran, dan ringkasan laba-rugi.',
  },
  {
    id: 'sistem',
    label: 'Sistem',
    deskripsi: 'Kesehatan aplikasi, sinkronisasi order, dan status telemetri sistem.',
  },
  {
    id: 'review',
    label: 'Google Reviews',
    deskripsi: 'Rating outlet, ringkasan ulasan pelanggan, dan tren sentimen.',
  },
  {
    id: 'mitra',
    label: 'Mitra',
    deskripsi: 'Laba rugi outlet mitra, bagi hasil, management fee, serta pengembalian modal (ROI/BEP).',
  },
  {
    id: 'app_retail',
    label: 'App Retail',
    deskripsi: 'Aplikasi pelanggan: pesanan & antrean refund, status outlet & menu habis, serta pemakaian voucher (tanpa data pelanggan).',
  },
  {
    id: 'marcom',
    label: 'Marketing & Communication',
    deskripsi: 'Data kampanye, konten, dan metrik operasional dari app Marcom (via bridge).',
  },
  {
    id: 'hr_rinci',
    label: 'HR Rinci (Gaji & Kasbon Personal)',
    deskripsi: 'Slip gaji, nominal payroll, dan rincian kasbon per karyawan. Khusus Owner & Developer.',
    sensitif: true,
  },
]

export function adalahScopeMcp(x: string): x is McpScope {
  return (MCP_SCOPES as readonly string[]).includes(x)
}

export function peranDiizinkanConnector(role: string | null | undefined): role is AllowedConnectorRole {
  return !!role && (ALLOWED_CONNECTOR_ROLES as readonly string[]).includes(role)
}

export function bolehHrRinci(role: string | null | undefined): boolean {
  return !!role && (HR_RINCI_ALLOWED_ROLES as readonly string[]).includes(role)
}

/** Daftar scope maksimal yang boleh dimiliki oleh suatu role. */
export function scopeMaksimalUntukRole(role: string | null | undefined): McpScope[] {
  if (!peranDiizinkanConnector(role)) return []
  return bolehHrRinci(role) ? [...MCP_SCOPES] : [...MCP_DEFAULT_SCOPES]
}

/**
 * Saring daftar scope yang diminta terhadap hak maksimal role.
 * Membuang duplikat, scope asing, serta `hr_rinci` bila role bukan owner/developer.
 */
export function saringScopeUntukRole(requested: readonly string[], role: string | null | undefined): McpScope[] {
  const maks = new Set(scopeMaksimalUntukRole(role))
  const hasil: McpScope[] = []
  for (const s of requested) {
    if (adalahScopeMcp(s) && maks.has(s) && !hasil.includes(s)) {
      hasil.push(s)
    }
  }
  return hasil
}

export function uraiScopeString(raw: string | null | undefined): McpScope[] {
  if (!raw) return []
  const bagian = raw.trim().split(/[\s,]+/).filter(Boolean)
  const hasil: McpScope[] = []
  for (const b of bagian) {
    if (adalahScopeMcp(b) && !hasil.includes(b)) hasil.push(b)
  }
  return hasil
}

export function formatScopeString(scopes: readonly McpScope[]): string {
  return scopes.join(' ')
}

/** Ambil subset scope yang merupakan domain internal admin-dashboard (non-marcom). */
export function scopeDomainHermes(scopes: readonly McpScope[]): Domain[] {
  return scopes.filter((s): s is Exclude<McpScope, 'marcom'> => s !== 'marcom')
}

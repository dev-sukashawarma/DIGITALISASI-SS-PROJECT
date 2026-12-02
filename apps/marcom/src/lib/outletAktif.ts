export type MarcomOutletStatus = 'active' | 'pending' | 'inactive'

/**
 * Menormalisasi status outlet dari baris POS Supabase (`outlets`).
 * - `deleted_at != null` -> `'inactive'`
 * - `status` ('active' | 'pending' | 'inactive') dipakai bila ada
 * - fallback ke `is_active === false ? 'inactive' : 'active'`
 */
export function statusOutletPos(o: {
  is_active?: unknown
  status?: unknown
  deleted_at?: unknown
}): MarcomOutletStatus {
  if (o.deleted_at != null && o.deleted_at !== '') return 'inactive'
  if (typeof o.status === 'string') {
    const s = o.status.trim().toLowerCase()
    if (s === 'pending') return 'pending'
    if (s === 'inactive') return 'inactive'
    if (s === 'active') return 'active'
  }
  return o.is_active === false ? 'inactive' : 'active'
}

/**
 * Menormalisasi status outlet di database Marcom.
 * Mendukung baris lama yang hanya memiliki `isActive`.
 */
export function statusOutletMarcom(o: {
  status?: unknown
  isActive?: unknown
  is_active?: unknown
}): MarcomOutletStatus {
  if (typeof o.status === 'string') {
    const s = o.status.trim().toLowerCase()
    if (s === 'pending') return 'pending'
    if (s === 'inactive') return 'inactive'
    if (s === 'active') return 'active'
  }
  const activeFlag = o.isActive !== undefined ? o.isActive : o.is_active
  return activeFlag === false ? 'inactive' : 'active'
}

/**
 * Apakah outlet dapat diberi aksi di Marcom (input budget, OPEX/RAB, endorse, ads, kalender, promo).
 * Outlet berstatus `active` maupun `pending` (Persiapan sebelum Go-Live) sama-sama bisa diinput,
 * namun status tampilannya tetap mengikuti status outlet sebenarnya (`Aktif` vs `Pending`).
 */
export function bisaDipakaiMarcom(o: {
  status?: unknown
  isActive?: unknown
  is_active?: unknown
  deleted_at?: unknown
}): boolean {
  if (o.deleted_at != null && o.deleted_at !== '') return false
  const st = statusOutletMarcom(o)
  return st === 'active' || st === 'pending'
}

/**
 * Alias kompatibilitas: outlet berstatus Persiapan (`status = 'pending'`)
 * maupun `active` tetap dapat digunakan di alur kerja Marcom sebelum Go-Live.
 */
export function aktifDiMarcom(o: {
  is_active?: unknown
  isActive?: unknown
  status?: unknown
  deleted_at?: unknown
}): boolean {
  return bisaDipakaiMarcom(o)
}

export function labelStatusOutlet(status?: string | null, isActive?: boolean): string {
  const resolved = statusOutletMarcom({ status, isActive })
  if (resolved === 'pending') return 'Pending'
  if (resolved === 'inactive') return 'Nonaktif'
  return 'Aktif'
}

import type { StaffRow, StaffFilterValues } from './types'
import { isTestOrDevStaff, isRendyOrDeveloperStaff, KANTOR_PUSAT_ID } from './staffFilters'

export function filterStaff(rows: StaffRow[], f: StaffFilterValues): StaffRow[] {
  const q = f.search.trim().toLowerCase()

  // 1. Filter
  const filtered = rows.filter((r) => {
    // Always hide bot ai, kiosk, mitra owner, and testing dummy accounts from HR dashboard
    if (isTestOrDevStaff(r)) return false
    if (q && !r.name.toLowerCase().includes(q) && !(r.username ?? '').toLowerCase().includes(q)) return false
    if (f.outletId) {
      if (isRendyOrDeveloperStaff(r)) {
        const isKantorPusatFilter =
          f.outletId === KANTOR_PUSAT_ID ||
          (r.outlet_id === KANTOR_PUSAT_ID && r.outlet_id === f.outletId)
        if (!isKantorPusatFilter) return false
      } else if (r.role === 'regional_manager') {
        if (f.outletId !== KANTOR_PUSAT_ID) return false
      } else if (r.role === 'area_manager') {
        const matchPusat = f.outletId === KANTOR_PUSAT_ID
        const matchBinaan = Array.isArray(r.outlet_ids) && r.outlet_ids.includes(f.outletId)
        if (!matchPusat && !matchBinaan) return false
      } else if (
        r.outlet_id !== f.outletId &&
        !(
          (r.role === 'leader' || (r.role === 'crew' && r.sub_role === 'crew_backup')) &&
          Array.isArray(r.outlet_ids) &&
          r.outlet_ids.includes(f.outletId)
        )
      ) {
        return false
      }
    }
    if (f.entitasId && r.entitas_id !== f.entitasId) return false
    if (f.role && r.role !== f.role) return false
    if (f.subRole && r.sub_role !== f.subRole) return false
    if (f.onboardingStage && r.onboarding_stage !== f.onboardingStage) return false
    if (f.status && r.status !== f.status) return false
    return true
  })

  // 2. Sort
  const sortBy = f.sortBy || 'name'
  const sortOrder = f.sortOrder || 'asc'
  const mult = sortOrder === 'desc' ? -1 : 1

  return filtered.sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return a.name.localeCompare(b.name, 'id') * mult
      case 'username':
        return (a.username || '').localeCompare(b.username || '', 'id') * mult
      case 'role':
        return a.role.localeCompare(b.role, 'id') * mult
      case 'outlet': {
        const isPusatA = isRendyOrDeveloperStaff(a) || a.role === 'regional_manager' || a.role === 'area_manager'
        const isPusatB = isRendyOrDeveloperStaff(b) || b.role === 'regional_manager' || b.role === 'area_manager'
        const outletA = isPusatA ? 'KANTOR PUSAT' : (a.outlets?.name || '')
        const outletB = isPusatB ? 'KANTOR PUSAT' : (b.outlets?.name || '')
        return outletA.localeCompare(outletB, 'id') * mult
      }
      case 'status':
        return a.status.localeCompare(b.status, 'id') * mult
      case 'salary': {
        const salA = a.financials?.basic_salary || 0
        const salB = b.financials?.basic_salary || 0
        return (salA - salB) * mult
      }
      case 'date': {
        const dateA = a.join_date || ''
        const dateB = b.join_date || ''
        return dateA.localeCompare(dateB) * mult
      }
      case 'flag_status': {
        const stageA = a.onboarding_stage || 'regular'
        const stageB = b.onboarding_stage || 'regular'
        return stageA.localeCompare(stageB, 'id') * mult
      }
      default:
        return 0
    }
  })
}

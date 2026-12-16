import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { parseStaffHeader, STAFF_HEADER } from '@suka/auth'
import { getSidakData } from '@/lib/inventaris-sidak-server'
import InventarisSidakClient from './InventarisSidakClient'

export default async function InventarisSidakPage() {
  const staff = parseStaffHeader((await headers()).get(STAFF_HEADER))
  if (!staff) return null
  // Sama dengan route POST /api/inventaris-sidak & nav: halaman ini membaca data lewat
  // service role, jadi peran lain (spv/korlap) tak boleh lolos hanya dengan mengetik URL.
  if (!['regional_manager', 'area_manager', 'developer'].includes(staff.role)) redirect('/')
  const data = await getSidakData(staff)
  return <InventarisSidakClient initialData={data} staffId={staff.id} staffName={staff.name} role={staff.role} />
}

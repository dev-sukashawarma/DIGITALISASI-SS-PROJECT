import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient, getVerifiedUserId } from '@suka/auth'
import { PerangkatTabletView } from './PerangkatTabletView'

export const dynamic = 'force-dynamic'

/**
 * Sistem → Perangkat Tablet: versi & kondisi tablet POS native per outlet.
 * Khusus role developer. Penjagaan berlapis: menu disaring di Sidebar, halaman
 * ini me-redirect, dan setiap RPC pos_perangkat_* menolak selain developer.
 */
export default async function PerangkatTabletPage() {
  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    setAll: () => {},
  })

  const userId = await getVerifiedUserId(supabase)
  if (!userId) redirect('/login')

  const { data: staff } = await supabase
    .from('outlet_staff')
    .select('role, status')
    .eq('id', userId)
    .maybeSingle()

  if (!staff || staff.status !== 'active' || staff.role?.toLowerCase() !== 'developer') {
    redirect('/dashboard')
  }

  return <PerangkatTabletView />
}

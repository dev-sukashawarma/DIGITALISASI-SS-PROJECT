import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@suka/auth'
import OutletAppView from './OutletAppView'
import { requireRole } from '@/lib/authz'
import { createServiceClient } from '@/lib/supabase/server'
import { muatOutletAppDasar, muatPengamanOutletApp } from '@/lib/appRetail/muatData'

export const dynamic = 'force-dynamic'

export default async function AppRetailOutletPage() {
  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    setAll: () => {},
  })

  // Kueri layar ini ada di lib/appRetail/muatData.ts (dipakai juga alat Hermes
  // app_retail_outlet). Outlet tes SENGAJA tidak disaring — lihat komentar di sana.
  const dasar = await muatOutletAppDasar(supabase)

  // Data pengaman operasional (tutup sementara/menu habis/jam) hanya bisa
  // dibaca owner/admin -- pakai service client, bukan client RLS di atas.
  await requireRole(['owner', 'admin'])
  const svc = createServiceClient()
  const pengaman = await muatPengamanOutletApp(svc, dasar.outlets)

  return (
    <OutletAppView
      outlets={dasar.outlets}
      jumlahMenuTayang={dasar.jumlahMenuTayang}
      tutupAktif={pengaman.tutupAktif}
      menuAplikasi={pengaman.menuAplikasi}
      daftarHabis={pengaman.daftarHabis}
      menitPesanTerakhir={pengaman.menitPesanTerakhir}
    />
  )
}

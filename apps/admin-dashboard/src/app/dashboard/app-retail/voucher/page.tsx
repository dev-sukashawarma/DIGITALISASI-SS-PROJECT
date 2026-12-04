import { requireRole } from '@/lib/authz'
import { createServiceClient } from '@/lib/supabase/server'
import { muatDataVoucherApp } from '@/lib/appRetail/muatData'
import VoucherView from './VoucherView'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await requireRole(['owner', 'admin'])
  const db = createServiceClient()
  // Kueri dibagi dengan alat Hermes app_retail_voucher (lib/appRetail/muatData.ts).
  const d = await muatDataVoucherApp(db)
  return (
    <VoucherView
      vouchers={d.vouchers}
      ringkasan={d.ringkasan}
      menu={d.menu}
      kategori={d.kategori}
      outlet={d.outlet}
      galat={d.galat}
    />
  )
}

import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { fetchPosOutlets } from '@/lib/supabase-pos'
import { statusOutletMarcom } from '@/lib/outletAktif'
import { rencanakanSinkronOutlet } from '@/lib/outletPosSync'
import { terapkanRencanaSinkronOutlet } from '@/lib/outletPosSyncServer'
import OutletList, { SerializedOutlet } from './OutletList'

export const dynamic = 'force-dynamic'

export default async function OutletsPage() {
  const [user, outlets, posOutlets] = await Promise.all([
    getCurrentUser(),
    prisma.outlet.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            endorsements: true,
            ads: true,
          },
        },
      },
    }),
    fetchPosOutlets(),
  ])

  // Nama/tipe/status/outlet baru diedit di admin (tabel outlets POS) — selaraskan salinan MARCOM
  // setiap halaman dibuka. Biasanya nol baris berubah, jadi tak ada query tulis.
  const plan = rencanakanSinkronOutlet(posOutlets, outlets, 'otomatis')
  let daftarOutlet = outlets
  if (plan.updates.length > 0 || plan.creates.length > 0) {
    try {
      await terapkanRencanaSinkronOutlet(plan)
      if (plan.creates.length > 0) {
        daftarOutlet = await prisma.outlet.findMany({
          orderBy: { name: 'asc' },
          include: {
            _count: {
              select: {
                endorsements: true,
                ads: true,
              },
            },
          },
        })
      }
    } catch (err) {
      console.error('Auto-sync outlet dari POS gagal:', err)
    }
  }
  const perubahan = new Map(plan.updates.map((u) => [u.id, u.data]))
  const outletsTerkini = daftarOutlet
    .map((o) => ({ ...o, ...perubahan.get(o.id) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))

  const serializedOutlets: SerializedOutlet[] = outletsTerkini.map((outlet: any) => {
    const status = statusOutletMarcom(outlet)
    return {
      id: outlet.id.toString(),
      name: outlet.name,
      type: outlet.type || 'INTERNAL',
      posOutletId: outlet.posOutletId || null,
      posName: outlet.posName || null,
      posType: outlet.posType || null,
      region: outlet.region || null,
      address: outlet.address || null,
      phone: outlet.phone || null,
      status,
      isActive: status === 'active',
      createdAt: outlet.createdAt.toISOString(),
      _count: {
        endorsements: outlet._count.endorsements,
        ads: outlet._count.ads,
      },
    }
  })

  return (
    <OutletList
      initialOutlets={serializedOutlets}
      posOutlets={posOutlets.filter((o) => !o.isDeleted)}
      userRole={user?.role || 'MARCOM'}
    />
  )
}

import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { statusOutletMarcom } from '@/lib/outletAktif'
import { isHiddenOutlet } from '@/lib/outletPosSync'
import { pastikanOutletPosTersinkron } from '@/lib/outletPosSyncServer'
import AdsList, { SerializedAd } from './AdsList'

export const dynamic = 'force-dynamic'

export default async function AdsPage() {
  await pastikanOutletPosTersinkron()
  const user = await getCurrentUser()

  const [ads, outlets] = await Promise.all([
    prisma.ad.findMany({
      orderBy: { scheduleDate: 'desc' },
      include: {
        outlet: true,
      },
    }),
    prisma.outlet.findMany({
      where: {
        NOT: {
          OR: [
            { posType: { in: ['test', 'system'] } },
            { name: { contains: 'tes', mode: 'insensitive' } },
          ],
        },
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, type: true, posType: true, status: true, isActive: true },
    }),
  ])

  const serializedAds: SerializedAd[] = ads.map((item: any) => ({
    id: item.id.toString(),
    outletId: item.outletId ? item.outletId.toString() : null,
    category: item.category || 'MITRA',
    platform: item.platform || 'TIKTOK',
    accountName: item.accountName || null,
    scheduleDate: item.scheduleDate.toISOString().split('T')[0],
    budget: Number(item.budget || 0),
    spent: Number(item.spent || 0),
    adUrl: item.adUrl || null,
    initialViews: item.initialViews,
    finalViews: item.finalViews,
    status: item.status || 'OFF',
    createdAt: item.createdAt.toISOString(),
    outlet: item.outlet
      ? {
          id: item.outlet.id.toString(),
          name: item.outlet.name,
        }
      : null,
  }))

  const serializedOutlets = outlets
    .filter((o) => !isHiddenOutlet(o.name, o.posType))
    .map((o: any) => {
      const status = statusOutletMarcom(o)
      return {
        id: o.id.toString(),
        name: o.name,
        type: o.type || 'INTERNAL',
        status,
        isActive: status === 'active',
      }
    })

  return (
    <AdsList
      initialAds={serializedAds}
      outlets={serializedOutlets}
      userRole={user?.role || 'MARCOM'}
    />
  )
}

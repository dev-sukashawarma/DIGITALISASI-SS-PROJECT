import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { statusOutletMarcom } from '@/lib/outletAktif'
import { isHiddenOutlet } from '@/lib/outletPosSync'
import { pastikanOutletPosTersinkron } from '@/lib/outletPosSyncServer'
import CalendarView, {
  CalendarEndorsement,
  CalendarAd,
  CalendarPromoEvent,
} from './CalendarView'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Kalender Marcom',
  description: 'Jadwal kolaborasi KOL, iklan digital mitra, dan agenda promo event cabang Suka Shawarma.',
}

export default async function CalendarPage() {
  await pastikanOutletPosTersinkron()
  const user = await getCurrentUser()

  const [endorsements, ads, promoEvents, outlets, kols] = await Promise.all([
    prisma.endorsement.findMany({
      orderBy: { scheduleDate: 'asc' },
      include: {
        kol: { select: { id: true, name: true } },
        outlet: { select: { id: true, name: true } },
      },
    }),
    prisma.ad.findMany({
      orderBy: { scheduleDate: 'asc' },
      include: {
        outlet: { select: { id: true, name: true } },
      },
    }),
    prisma.promoEvent.findMany({
      orderBy: { startDate: 'asc' },
      include: {
        outlet: { select: { id: true, name: true } },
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
      select: { id: true, name: true, posType: true, status: true, isActive: true },
    }),
    prisma.kol.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ])

  const serializedEndorsements: CalendarEndorsement[] = endorsements.map((item: any) => ({
    id: item.id.toString(),
    kolId: item.kolId ? item.kolId.toString() : '',
    outletId: item.outletId ? item.outletId.toString() : '',
    scheduleDate: item.scheduleDate ? item.scheduleDate.toISOString().split('T')[0] : '',
    rateCard: Number(item.rateCard) || 0,
    postUrl: item.postUrl || null,
    initialViews: item.initialViews ?? null,
    finalViews: item.finalViews ?? null,
    visitStatus: item.visitStatus || 'PENDING',
    postStatus: item.postStatus || 'OFF',
    kolName: item.kol?.name || 'Unknown KOL',
    outletName: item.outlet?.name || 'Unknown Outlet',
  }))

  const serializedAds: CalendarAd[] = ads.map((item: any) => ({
    id: item.id.toString(),
    outletId: item.outletId ? item.outletId.toString() : null,
    scheduleDate: item.scheduleDate ? item.scheduleDate.toISOString().split('T')[0] : '',
    budget: Number(item.budget) || 0,
    adUrl: item.adUrl || null,
    initialViews: item.initialViews ?? null,
    finalViews: item.finalViews ?? null,
    status: item.status || 'OFF',
    outletName: item.outlet?.name || item.accountName || 'Official (Pusat)',
  }))

  const serializedPromoEvents: CalendarPromoEvent[] = promoEvents.map((item: any) => ({
    id: item.id.toString(),
    title: item.title || '',
    description: item.description || null,
    outletId: item.outletId ? item.outletId.toString() : null,
    outletName: item.outlet?.name || 'Official',
    startDate: item.startDate ? item.startDate.toISOString().split('T')[0] : '',
    endDate: item.endDate ? item.endDate.toISOString().split('T')[0] : '',
    type: item.type || 'PROMO',
  }))

  const serializedOutlets = outlets
    .filter((o) => !isHiddenOutlet(o.name, o.posType))
    .map((o: any) => {
      const status = statusOutletMarcom(o)
      return {
        id: o.id.toString(),
        name: o.name,
        status,
        isActive: status === 'active',
      }
    })

  const serializedKols = kols.map((k: any) => ({
    id: k.id.toString(),
    name: k.name,
  }))

  return (
    <CalendarView
      initialEndorsements={serializedEndorsements}
      initialAds={serializedAds}
      initialPromoEvents={serializedPromoEvents}
      outlets={serializedOutlets}
      kols={serializedKols}
      userRole={user?.role || 'MARCOM'}
    />
  )
}

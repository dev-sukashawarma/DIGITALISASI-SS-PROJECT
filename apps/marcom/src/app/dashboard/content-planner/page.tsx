import { Suspense } from 'react'
import { prisma, withDbRetry } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { getContentTypes } from '@/app/actions/content'
import { statusOutletMarcom } from '@/lib/outletAktif'
import { isHiddenOutlet } from '@/lib/outletPosSync'
import { pastikanOutletPosTersinkron } from '@/lib/outletPosSyncServer'
import ContentPlannerView, { SerializedInternalContent } from './ContentPlannerView'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Konten Planner & Insight Video',
  description: 'Pelacakan hasil video organik buatan tim kreatif internal Suka Shawarma dan analisis performa pilar konten.',
}

export default async function ContentPlannerPage() {
  await pastikanOutletPosTersinkron()
  const user = await getCurrentUser()

  const [contents, outlets, contentTypes] = await withDbRetry(
    () =>
      Promise.all([
        prisma.internalContent.findMany({
          orderBy: { postDate: 'desc' },
          include: {
            outlet: { select: { id: true, name: true } },
          },
        }),
        prisma.outlet.findMany({
          where: {
            OR: [{ status: { in: ['active', 'pending'] } }, { isActive: true }],
          },
          orderBy: { name: 'asc' },
          select: { id: true, name: true, posType: true, status: true, isActive: true },
        }),
        getContentTypes(),
      ]),
    { retries: 2, delayMs: 300, label: 'ContentPlannerPage Queries' }
  )

  const serializedContents: SerializedInternalContent[] = contents.map((item: any) => ({
    id: item.id.toString(),
    title: item.title,
    platform: item.platform,
    pillar: item.pillar,
    contentType: item.contentType || null,
    format: item.format || 'VIDEO',
    goal: item.goal || null,
    status: item.status || 'POSTED',
    isAds: item.isAds ?? false,
    adsBudget: item.adsBudget ? Number(item.adsBudget) : 0,
    viewsBeforeAds: item.viewsBeforeAds ?? null,
    viewsAfterAds: item.viewsAfterAds ?? null,
    adsStartDate: item.adsStartDate ? item.adsStartDate.toISOString().split('T')[0] : null,
    adsEndDate: item.adsEndDate ? item.adsEndDate.toISOString().split('T')[0] : null,
    creator: item.creator,
    outletId: item.outletId ? item.outletId.toString() : null,
    outletName: item.outlet?.name || 'Official',
    takeLocation: item.takeLocation || null,
    postUrl: item.postUrl,
    postDate: item.postDate.toISOString().split('T')[0],
    postTime: item.postTime || null,
    reach: item.reach || 0,
    views: item.views,
    likes: item.likes,
    comments: item.comments,
    shares: item.shares,
    saves: item.saves,
    followersBaseline: item.followersBaseline || null,
    groupId: item.groupId || null,
    createdAt: item.createdAt.toISOString(),
  }))

  const serializedOutlets = outlets
    .filter((o: any) => !isHiddenOutlet(o.name, o.posType))
    .map((o: any) => ({
      id: o.id.toString(),
      name: o.name,
      status: statusOutletMarcom(o),
    }))

  return (
    <Suspense fallback={<div className="p-8 text-center text-stone-400">Memuat Content Planner...</div>}>
      <ContentPlannerView
        initialContents={serializedContents}
        outlets={serializedOutlets}
        userRole={user?.role || 'MARCOM'}
        initialContentTypes={contentTypes.map((c) => c.name)}
      />
    </Suspense>
  )
}

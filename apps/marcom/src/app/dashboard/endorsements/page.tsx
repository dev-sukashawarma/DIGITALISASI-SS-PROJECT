import { Suspense } from 'react'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { fetchPosMenuItems } from '@/lib/supabase-pos'
import { statusOutletMarcom } from '@/lib/outletAktif'
import { pastikanOutletPosTersinkron } from '@/lib/outletPosSyncServer'
import { syncClaimedEndorsements } from '@/app/actions/endorsements'
import { getLastVideoSyncTime } from '@/app/actions/sync'
import EndorsementList, { SerializedEndorsement } from './EndorsementList'

export const dynamic = 'force-dynamic'

export default async function EndorsementsPage() {
  await pastikanOutletPosTersinkron()
  const user = await getCurrentUser()

  // Sinkronisasi otomatis klaim POS yang berstatus CLAIMED
  await syncClaimedEndorsements()

  const [endorsements, outlets, kols, posMenuItems, lastSyncedAt] = await Promise.all([
    prisma.endorsement.findMany({
      orderBy: { scheduleDate: 'desc' },
      include: {
        kol: {
          select: {
            id: true,
            name: true,
            tiktokUrl: true,
            instagramUrl: true,
            youtubeUrl: true,
            facebookUrl: true,
            threadsUrl: true,
            phoneNumber: true,
            bankAccount: true,
          },
        },
        outlet: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        posts: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            endorsementId: true,
            platform: true,
            customPlatformName: true,
            postUrl: true,
            status: true,
            views: true,
            likes: true,
            comments: true,
            shares: true,
            saves: true,
            postedAt: true,
          },
        },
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
      select: {
        id: true,
        name: true,
        type: true,
        posOutletId: true,
        posName: true,
        posType: true,
        region: true,
        status: true,
        isActive: true,
      },
    }),
    prisma.kol.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true, phoneNumber: true, bankAccount: true },
    }),
    fetchPosMenuItems(),
    getLastVideoSyncTime(),
  ])

  const serializedEndorsements: SerializedEndorsement[] = endorsements.map((item: any) => {
    const rateCard = Number(item.rateCard || 0)
    const hppMenu = Number(item.hppMenu || 0)
    const shippingCost = Number(item.shippingCost || 0)
    const totalCost = rateCard + hppMenu + shippingCost

    return {
      id: item.id.toString(),
      kolId: item.kolId.toString(),
      outletId: item.outletId.toString(),
      scheduleDate: item.scheduleDate.toISOString().split('T')[0],
      rateCard,
      menuGiven: item.menuGiven || null,
      menuItems: item.menuItems || null,
      hppMenu,
      shippingCost,
      totalCost,
      posOrderId: item.posOrderId || null,
      posOrderNumber: item.posOrderNumber || null,
      type: item.type || 'VISIT',
      shippingAddress: item.shippingAddress || null,
      recipientName: item.recipientName || null,
      courierResi: item.courierResi || null,
      isShipped: item.isShipped ?? false,
      shippingDate: item.shippingDate ? item.shippingDate.toISOString().split('T')[0] : null,
      postUrl: item.postUrl,
      initialViews: item.initialViews,
      finalViews: item.finalViews,
      likes: item.likes ?? 0,
      comments: item.comments ?? 0,
      shares: item.shares ?? 0,
      saves: item.saves ?? 0,
      visitStatus: item.visitStatus,
      postStatus: item.postStatus,
      draftStatus: item.draftStatus || 'PENDING',
      paymentStatus: item.paymentStatus || 'UNPAID',
      paymentDate: item.paymentDate ? item.paymentDate.toISOString().split('T')[0] : null,
      paymentNotes: item.paymentNotes || null,
      paymentReceiptUrl: item.paymentReceiptUrl || null,
      bankAccountCustom: item.bankAccountCustom || null,
      createdAt: item.createdAt.toISOString(),
      lastSyncedAt: item.lastSyncedAt ? item.lastSyncedAt.toISOString() : null,
      posts: (item.posts || []).map((p: any) => ({
        id: p.id.toString(),
        endorsementId: p.endorsementId.toString(),
        platform: p.platform,
        customPlatformName: p.customPlatformName,
        postUrl: p.postUrl,
        status: p.status,
        views: p.views || 0,
        likes: p.likes || 0,
        comments: p.comments || 0,
        shares: p.shares || 0,
        saves: p.saves || 0,
        postedAt: p.postedAt ? p.postedAt.toISOString().split('T')[0] : null,
      })),
      kol: {
        id: item.kol.id.toString(),
        name: item.kol.name,
        tiktokUrl: item.kol.tiktokUrl,
        instagramUrl: item.kol.instagramUrl,
        youtubeUrl: item.kol.youtubeUrl,
        facebookUrl: item.kol.facebookUrl,
        threadsUrl: item.kol.threadsUrl,
        phoneNumber: item.kol.phoneNumber,
        bankAccount: item.kol.bankAccount,
      },
      outlet: {
        id: item.outlet.id.toString(),
        name: item.outlet.name,
        type: item.outlet.type || 'INTERNAL',
      },
    }
  })

  const serializedOutlets = outlets.map((o: any) => {
    const status = statusOutletMarcom(o)
    return {
      id: o.id.toString(),
      name: o.name,
      type: o.type || 'INTERNAL',
      posOutletId: o.posOutletId || null,
      posName: o.posName || null,
      posType: o.posType || null,
      region: o.region || null,
      status,
      isActive: status === 'active',
    }
  })

  const serializedKols = kols.map((k: any) => ({
    id: k.id.toString(),
    name: k.name,
    phoneNumber: k.phoneNumber || null,
    bankAccount: k.bankAccount || null,
  }))

  return (
    <Suspense fallback={<div className="p-8 text-center text-stone-500 font-medium">Memuat data endorsement...</div>}>
      <EndorsementList
        initialEndorsements={serializedEndorsements}
        outlets={serializedOutlets}
        kols={serializedKols}
        userRole={user?.role || 'MARCOM'}
        posMenuItems={posMenuItems}
        initialLastSyncedAt={lastSyncedAt}
      />
    </Suspense>
  )
}

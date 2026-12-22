'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { scrapeVideoMetrics, mergeScrapedMetrics, normalizePostUrl, ScrapedMetrics } from '@/lib/scraper'
import { syncAllHistoricalMarcomToOpex } from '@/lib/sync-finance-opex'

export type AutoFetchResult = {
  success: boolean
  data?: ScrapedMetrics
  error?: string
}

export type SyncScope = 'CONTENT' | 'ENDORSEMENT' | 'ALL'

export type SyncQueueItem = {
  type: 'CONTENT' | 'ENDORSEMENT'
  id: string
  title: string
  platform?: string
}

export type SyncQueueResult = {
  success: boolean
  items: SyncQueueItem[]
  totalCount: number
  error?: string
}

export type SyncDetailItem = {
  type: 'CONTENT' | 'ENDORSEMENT'
  id: string
  title: string
  platform?: string
  status: 'synced' | 'failed' | 'skipped'
  views?: number
  error?: string
  warning?: string
  unavailable?: boolean
}

export type SyncReport = {
  success: boolean
  totalProcessed: number
  updatedCount: number
  failedCount: number
  lastSyncedAt?: string
  details: SyncDetailItem[]
  message?: string
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Get the last recorded video sync timestamp from settings or DB
 */
export async function getLastVideoSyncTime(): Promise<string | null> {
  try {
    const res = await prisma.$queryRawUnsafe<Array<{ value: string; updated_at: Date }>>(
      `SELECT "value", "updated_at" FROM "marcom_settings" WHERE "key" = 'last_video_sync_at' LIMIT 1`
    )
    if (res && res.length > 0) {
      return res[0].value || (res[0].updated_at ? res[0].updated_at.toISOString() : null)
    }
  } catch {
    // If table doesn't exist yet, return null
  }
  return null
}

/**
 * Record the last video sync timestamp
 */
export async function recordLastVideoSyncTime(timestamp: string = new Date().toISOString()): Promise<void> {
  try {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "marcom_settings" ("key", "value", "updated_at")
       VALUES ('last_video_sync_at', $1, NOW())
       ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED.value, "updated_at" = NOW()`,
      timestamp
    )
  } catch (err) {
    console.error('Failed to record last video sync time:', err)
  }
}

async function stampLastSyncedAt(type: 'CONTENT' | 'ENDORSEMENT', id: bigint, when: Date = new Date()): Promise<void> {
  try {
    if (type === 'CONTENT') {
      await prisma.internalContent.update({
        where: { id },
        data: { lastSyncedAt: when },
      })
    } else {
      await prisma.endorsement.update({
        where: { id },
        data: { lastSyncedAt: when },
      })
    }
  } catch (err) {
    console.error(`Failed to stamp lastSyncedAt for ${type} ${id.toString()}:`, err)
  }
}

function revalidateSyncPaths() {
  revalidatePath('/dashboard/content-planner')
  revalidatePath('/dashboard/content-planner/metrik-data')
  revalidatePath('/dashboard/endorsements')
  revalidatePath('/dashboard')
}

type InternalContentSyncRow = {
  id: bigint
  title: string
  postUrl: string | null
  views: number
  likes: number
  comments: number
  shares: number
  saves: number
  reach: number
}

async function syncInternalContentRecord(
  content: InternalContentSyncRow
): Promise<{ detail: SyncDetailItem; metrics?: ScrapedMetrics; syncedAt?: string }> {
  if (!content.postUrl?.trim()) {
    return {
      detail: {
        type: 'CONTENT',
        id: content.id.toString(),
        title: content.title,
        status: 'skipped',
        error: 'Video belum memiliki Link URL postingan',
      },
    }
  }

  const metrics = await scrapeVideoMetrics(content.postUrl)
  if (!metrics.success) {
    if (metrics.unavailable) {
      await stampLastSyncedAt('CONTENT', content.id)
    }
    return {
      detail: {
        type: 'CONTENT',
        id: content.id.toString(),
        title: content.title,
        platform: metrics.platform,
        status: 'failed',
        error: metrics.error || 'Gagal mengambil metrik video',
        unavailable: metrics.unavailable,
      },
      metrics,
    }
  }

  const { values: merged, keptHigherFields } = mergeScrapedMetrics(
    {
      views: content.views,
      likes: content.likes,
      comments: content.comments,
      shares: content.shares,
      saves: content.saves,
    },
    metrics
  )

  const now = new Date()
  const nextReach =
    typeof metrics.reach === 'number' && metrics.reach > 0
      ? Math.max(content.reach || 0, metrics.reach)
      : merged.views > 0 && content.reach === 0
        ? Math.round(merged.views * 0.9)
        : content.reach

  await prisma.internalContent.update({
    where: { id: content.id },
    data: {
      views: merged.views,
      likes: merged.likes,
      comments: merged.comments,
      shares: merged.shares,
      saves: merged.saves,
      reach: nextReach,
      lastSyncedAt: now,
    },
  })

  const warning =
    metrics.warning ||
    (keptHigherFields.length > 0
      ? `Nilai lebih tinggi dipertahankan untuk: ${keptHigherFields.join(', ')}`
      : undefined)

  return {
    detail: {
      type: 'CONTENT',
      id: content.id.toString(),
      title: content.title,
      platform: metrics.platform,
      status: 'synced',
      views: merged.views,
      warning,
    },
    metrics: {
      ...metrics,
      views: merged.views,
      likes: merged.likes,
      comments: merged.comments,
      shares: merged.shares,
      saves: merged.saves,
      warning,
    },
    syncedAt: now.toISOString(),
  }
}

type EndorsementSyncRow = {
  id: bigint
  postUrl: string | null
  finalViews: number | null
  likes: number | null
  comments: number | null
  shares: number | null
  saves: number | null
  kol: { name: string }
  outlet: { name: string }
  posts: Array<{
    id: bigint
    postUrl: string | null
    views: number
    likes: number
    comments: number
    shares: number
    saves: number
  }>
}

async function syncEndorsementRecord(
  endorsement: EndorsementSyncRow
): Promise<{ detail: SyncDetailItem; metrics?: ScrapedMetrics; syncedAt?: string }> {
  const title = `${endorsement.kol.name} (${endorsement.outlet.name})`
  const now = new Date()

  if (endorsement.posts && endorsement.posts.length > 0) {
    let totalViews = 0
    let totalLikes = 0
    let totalComments = 0
    let totalShares = 0
    let totalSaves = 0
    let anyScraped = false
    let attemptedPosts = 0
    let unavailablePosts = 0
    let firstError: string | undefined
    let lastPlatform: ScrapedMetrics['platform'] = 'UNKNOWN'
    const triedUrls = new Set<string>()

    for (let i = 0; i < endorsement.posts.length; i++) {
      const p = endorsement.posts[i]
      const cleanPostUrl = p.postUrl?.trim()
      if (!cleanPostUrl) {
        totalViews += p.views || 0
        totalLikes += p.likes || 0
        totalComments += p.comments || 0
        totalShares += p.shares || 0
        totalSaves += p.saves || 0
        continue
      }

      if (attemptedPosts > 0) {
        await sleep(800)
      }
      attemptedPosts++
      triedUrls.add(normalizePostUrl(cleanPostUrl))

      try {
        const metrics = await scrapeVideoMetrics(cleanPostUrl)
        if (metrics.success) {
          anyScraped = true
          lastPlatform = metrics.platform
          const { values: merged } = mergeScrapedMetrics(
            {
              views: p.views || 0,
              likes: p.likes || 0,
              comments: p.comments || 0,
              shares: p.shares || 0,
              saves: p.saves || 0,
            },
            metrics
          )

          totalViews += merged.views
          totalLikes += merged.likes
          totalComments += merged.comments
          totalShares += merged.shares
          totalSaves += merged.saves

          await prisma.endorsementPost.update({
            where: { id: p.id },
            data: {
              views: merged.views,
              likes: merged.likes,
              comments: merged.comments,
              shares: merged.shares,
              saves: merged.saves,
              status: 'POSTED',
            },
          })
        } else {
          if (metrics.unavailable) unavailablePosts++
          if (!firstError && metrics.error) firstError = metrics.error
          totalViews += p.views || 0
          totalLikes += p.likes || 0
          totalComments += p.comments || 0
          totalShares += p.shares || 0
          totalSaves += p.saves || 0
        }
      } catch (pErr: any) {
        if (!firstError && pErr?.message) firstError = pErr.message
        totalViews += p.views || 0
        totalLikes += p.likes || 0
        totalComments += p.comments || 0
        totalShares += p.shares || 0
        totalSaves += p.saves || 0
      }
    }

    // Fallback to parent postUrl only if it wasn't already attempted in endorsement.posts
    const cleanParentUrl = endorsement.postUrl?.trim()
    const shouldTryParentUrl =
      !anyScraped && cleanParentUrl && !triedUrls.has(normalizePostUrl(cleanParentUrl))

    if (shouldTryParentUrl && cleanParentUrl) {
      if (attemptedPosts > 0) await sleep(800)
      attemptedPosts++
      const fallbackMetrics = await scrapeVideoMetrics(cleanParentUrl)
      if (fallbackMetrics.success) {
        const { values: merged } = mergeScrapedMetrics(
          {
            views: endorsement.finalViews || 0,
            likes: endorsement.likes || 0,
            comments: endorsement.comments || 0,
            shares: endorsement.shares || 0,
            saves: endorsement.saves || 0,
          },
          fallbackMetrics
        )

        await prisma.endorsement.update({
          where: { id: endorsement.id },
          data: {
            finalViews: merged.views,
            likes: merged.likes,
            comments: merged.comments,
            shares: merged.shares,
            saves: merged.saves,
            postStatus: 'ON',
            lastSyncedAt: now,
          },
        })

        return {
          detail: {
            type: 'ENDORSEMENT',
            id: endorsement.id.toString(),
            title,
            platform: fallbackMetrics.platform,
            status: 'synced',
            views: merged.views,
            warning: fallbackMetrics.warning,
          },
          metrics: { ...fallbackMetrics, ...merged },
          syncedAt: now.toISOString(),
        }
      }
      if (fallbackMetrics.unavailable) unavailablePosts++
      if (!firstError && fallbackMetrics.error) firstError = fallbackMetrics.error
    }

    if (!anyScraped) {
      const allUnavailable = attemptedPosts > 0 && unavailablePosts === attemptedPosts
      if (allUnavailable) {
        await stampLastSyncedAt('ENDORSEMENT', endorsement.id, now)
      }
      return {
        detail: {
          type: 'ENDORSEMENT',
          id: endorsement.id.toString(),
          title,
          platform: lastPlatform,
          status: attemptedPosts === 0 ? 'skipped' : 'failed',
          error: firstError || 'Gagal mengambil metrik video dari platform',
          unavailable: allUnavailable,
        },
        metrics: {
          success: false,
          platform: lastPlatform,
          unavailable: allUnavailable,
          error: firstError || 'Gagal mengambil metrik video dari platform',
        },
      }
    }

    await prisma.endorsement.update({
      where: { id: endorsement.id },
      data: {
        finalViews: totalViews,
        likes: totalLikes,
        comments: totalComments,
        shares: totalShares,
        saves: totalSaves,
        postStatus: totalViews > 0 || totalLikes > 0 ? 'ON' : undefined,
        lastSyncedAt: now,
      },
    })

    const summedMetrics: ScrapedMetrics = {
      success: true,
      platform: lastPlatform,
      views: totalViews,
      likes: totalLikes,
      comments: totalComments,
      shares: totalShares,
      saves: totalSaves,
    }

    return {
      detail: {
        type: 'ENDORSEMENT',
        id: endorsement.id.toString(),
        title,
        platform: lastPlatform,
        status: 'synced',
        views: totalViews,
      },
      metrics: summedMetrics,
      syncedAt: now.toISOString(),
    }
  }

  if (!endorsement.postUrl?.trim()) {
    return {
      detail: {
        type: 'ENDORSEMENT',
        id: endorsement.id.toString(),
        title,
        status: 'skipped',
        error: 'Endorsement belum memiliki Link URL postingan',
      },
    }
  }

  const metrics = await scrapeVideoMetrics(endorsement.postUrl)
  if (!metrics.success) {
    if (metrics.unavailable) {
      await stampLastSyncedAt('ENDORSEMENT', endorsement.id, now)
    }
    return {
      detail: {
        type: 'ENDORSEMENT',
        id: endorsement.id.toString(),
        title,
        platform: metrics.platform,
        status: 'failed',
        error: metrics.error || 'Gagal mengambil metrik video',
        unavailable: metrics.unavailable,
      },
      metrics,
    }
  }

  const { values: mergedEndorsement, keptHigherFields } = mergeScrapedMetrics(
    {
      views: endorsement.finalViews || 0,
      likes: endorsement.likes || 0,
      comments: endorsement.comments || 0,
      shares: endorsement.shares || 0,
      saves: endorsement.saves || 0,
    },
    metrics
  )

  await prisma.endorsement.update({
    where: { id: endorsement.id },
    data: {
      finalViews: mergedEndorsement.views,
      likes: mergedEndorsement.likes,
      comments: mergedEndorsement.comments,
      shares: mergedEndorsement.shares,
      saves: mergedEndorsement.saves,
      postStatus: 'ON',
      lastSyncedAt: now,
    },
  })

  const warning =
    metrics.warning ||
    (keptHigherFields.length > 0
      ? `Nilai lebih tinggi dipertahankan untuk: ${keptHigherFields.join(', ')}`
      : undefined)

  return {
    detail: {
      type: 'ENDORSEMENT',
      id: endorsement.id.toString(),
      title,
      platform: metrics.platform,
      status: 'synced',
      views: mergedEndorsement.views,
      warning,
    },
    metrics: {
      ...metrics,
      views: mergedEndorsement.views,
      likes: mergedEndorsement.likes,
      comments: mergedEndorsement.comments,
      shares: mergedEndorsement.shares,
      saves: mergedEndorsement.saves,
      warning,
    },
    syncedAt: now.toISOString(),
  }
}

/**
 * Auto-fetch metrics for a single video URL on-demand (used by modal buttons)
 */
export async function autoFetchVideoMetrics(url: string): Promise<AutoFetchResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { success: false, error: 'Unauthorized: Harap login terlebih dahulu' }
  }

  const cleanUrl = url?.trim()
  if (!cleanUrl) {
    return { success: false, error: 'Harap masukkan link URL video terlebih dahulu' }
  }

  try {
    const result = await scrapeVideoMetrics(cleanUrl)
    if (!result.success) {
      return {
        success: false,
        error: result.error || 'Gagal mengekstrak data dari URL yang diberikan',
      }
    }

    return {
      success: true,
      data: result,
    }
  } catch (err: any) {
    console.error('Error auto-fetching video metrics:', err)
    return {
      success: false,
      error: err?.message || 'Terjadi kesalahan sistem saat menarik metrik',
    }
  }
}

/**
 * Sync metrics for a single internal content item by ID
 */
export async function syncSingleContentVideo(
  id: string
): Promise<{ success: boolean; error?: string; metrics?: ScrapedMetrics; syncedAt?: string }> {
  const user = await getCurrentUser()
  if (!user) {
    return { success: false, error: 'Unauthorized' }
  }

  try {
    const content = await prisma.internalContent.findUnique({
      where: { id: BigInt(id) },
    })

    if (!content) {
      return { success: false, error: 'Video konten tidak ditemukan' }
    }

    const res = await syncInternalContentRecord(content)
    if (res.detail.status !== 'synced') {
      return { success: false, error: res.detail.error || 'Gagal mengambil metrik video' }
    }

    await recordLastVideoSyncTime(res.syncedAt)
    revalidateSyncPaths()
    return { success: true, metrics: res.metrics, syncedAt: res.syncedAt }
  } catch (err: any) {
    console.error(`Error syncing content video ${id}:`, err)
    return { success: false, error: err?.message || 'Gagal menyinkronkan video' }
  }
}

/**
 * Sync metrics for a single endorsement video item by ID
 */
export async function syncSingleEndorsementVideo(
  id: string
): Promise<{ success: boolean; error?: string; metrics?: ScrapedMetrics; syncedAt?: string }> {
  const user = await getCurrentUser()
  if (!user) {
    return { success: false, error: 'Unauthorized' }
  }

  try {
    const endorsement = await prisma.endorsement.findUnique({
      where: { id: BigInt(id) },
      include: { kol: true, outlet: true, posts: true },
    })

    if (!endorsement) {
      return { success: false, error: 'Data endorsement tidak ditemukan' }
    }

    const res = await syncEndorsementRecord(endorsement)
    if (res.detail.status !== 'synced') {
      return { success: false, error: res.detail.error || 'Gagal mengambil metrik video' }
    }

    await recordLastVideoSyncTime(res.syncedAt)
    revalidateSyncPaths()
    return { success: true, metrics: res.metrics, syncedAt: res.syncedAt }
  } catch (err: any) {
    console.error(`Error syncing endorsement video ${id}:`, err)
    return { success: false, error: err?.message || 'Gagal menyinkronkan video' }
  }
}

export type SyncQueueOptions = {
  dateFrom?: string
  dateTo?: string
}

function buildDateRangeFilter(options?: SyncQueueOptions): { gte?: Date; lte?: Date } | undefined {
  const fromRaw = options?.dateFrom?.trim()
  const toRaw = options?.dateTo?.trim()
  const filter: { gte?: Date; lte?: Date } = {}

  if (fromRaw && /^\d{4}-\d{2}-\d{2}$/.test(fromRaw)) {
    const d = new Date(`${fromRaw}T00:00:00.000Z`)
    if (!Number.isNaN(d.getTime())) filter.gte = d
  }
  if (toRaw && /^\d{4}-\d{2}-\d{2}$/.test(toRaw)) {
    const d = new Date(`${toRaw}T23:59:59.999Z`)
    if (!Number.isNaN(d.getTime())) filter.lte = d
  }

  return filter.gte || filter.lte ? filter : undefined
}

/**
 * Returns the full ordered queue of eligible video IDs so the client can sync ALL
 * items in short timeout-safe chunks with a live progress bar.
 * Supports optional date range filtering (`dateFrom`/`dateTo` in YYYY-MM-DD).
 * Priority: never-synced (newest first), then oldest-synced first.
 */
export async function getSyncQueue(
  scope: SyncScope = 'ALL',
  options?: SyncQueueOptions
): Promise<SyncQueueResult> {
  const user = await getCurrentUser()
  if (!user) {
    return { success: false, items: [], totalCount: 0, error: 'Unauthorized: Harap login terlebih dahulu' }
  }

  try {
    const items: SyncQueueItem[] = []
    const dateFilter = buildDateRangeFilter(options)

    if (scope === 'CONTENT' || scope === 'ALL') {
      const contents = await prisma.internalContent.findMany({
        where: {
          postUrl: { not: null },
          NOT: { postUrl: '' },
          ...(dateFilter ? { postDate: dateFilter } : {}),
        },
        orderBy: [
          { lastSyncedAt: { sort: 'asc', nulls: 'first' } },
          { postDate: 'desc' },
          { id: 'desc' },
        ],
        select: { id: true, title: true, platform: true },
      })
      for (const c of contents) {
        items.push({
          type: 'CONTENT',
          id: c.id.toString(),
          title: c.title,
          platform: c.platform,
        })
      }
    }

    if (scope === 'ENDORSEMENT' || scope === 'ALL') {
      const endorsements = await prisma.endorsement.findMany({
        where: {
          OR: [
            { AND: [{ postUrl: { not: null } }, { NOT: { postUrl: '' } }] },
            { posts: { some: { NOT: { postUrl: '' } } } },
          ],
          ...(dateFilter ? { scheduleDate: dateFilter } : {}),
        },
        orderBy: [
          { lastSyncedAt: { sort: 'asc', nulls: 'first' } },
          { scheduleDate: 'desc' },
          { id: 'desc' },
        ],
        select: {
          id: true,
          kol: { select: { name: true } },
          outlet: { select: { name: true } },
        },
      })
      for (const e of endorsements) {
        items.push({
          type: 'ENDORSEMENT',
          id: e.id.toString(),
          title: `${e.kol.name} (${e.outlet.name})`,
        })
      }
    }

    return {
      success: true,
      items,
      totalCount: items.length,
    }
  } catch (err: any) {
    console.error('Error building sync queue:', err)
    return {
      success: false,
      items: [],
      totalCount: 0,
      error: err?.message || 'Gagal menyiapkan antrean sinkronisasi',
    }
  }
}

/**
 * Syncs a small chunk (max 10 items) of videos safely within HTTP proxy timeouts.
 * Used by client-driven progress bar sync on Content Metrics & Endorsements pages.
 */
export async function syncVideoBatchChunk(
  targets: Array<{ type: 'CONTENT' | 'ENDORSEMENT'; id: string }>
): Promise<SyncReport> {
  const user = await getCurrentUser()
  if (!user) {
    return {
      success: false,
      totalProcessed: 0,
      updatedCount: 0,
      failedCount: 0,
      details: [],
      message: 'Unauthorized: Harap login terlebih dahulu',
    }
  }

  const safeTargets = targets.slice(0, 10)
  const details: SyncDetailItem[] = []
  let updatedCount = 0
  let failedCount = 0

  try {
    const contentIds = safeTargets.filter((t) => t.type === 'CONTENT').map((t) => BigInt(t.id))
    const endorsementIds = safeTargets.filter((t) => t.type === 'ENDORSEMENT').map((t) => BigInt(t.id))

    const [contentRows, endorsementRows] = await Promise.all([
      contentIds.length > 0
        ? prisma.internalContent.findMany({ where: { id: { in: contentIds } } })
        : Promise.resolve([]),
      endorsementIds.length > 0
        ? prisma.endorsement.findMany({
            where: { id: { in: endorsementIds } },
            include: { kol: { select: { name: true } }, outlet: { select: { name: true } }, posts: true },
          })
        : Promise.resolve([]),
    ])

    const contentMap = new Map(contentRows.map((r) => [r.id.toString(), r]))
    const endorsementMap = new Map(endorsementRows.map((r) => [r.id.toString(), r]))

    for (let i = 0; i < safeTargets.length; i++) {
      const target = safeTargets[i]
      if (i > 0) await sleep(600)

      try {
        if (target.type === 'CONTENT') {
          const row = contentMap.get(target.id)
          if (!row) {
            details.push({ type: 'CONTENT', id: target.id, title: `#${target.id}`, status: 'skipped', error: 'Data tidak ditemukan' })
            continue
          }
          const res = await syncInternalContentRecord(row)
          details.push(res.detail)
          if (res.detail.status === 'synced') updatedCount++
          else if (res.detail.status === 'failed') failedCount++
        } else {
          const row = endorsementMap.get(target.id)
          if (!row) {
            details.push({ type: 'ENDORSEMENT', id: target.id, title: `#${target.id}`, status: 'skipped', error: 'Data tidak ditemukan' })
            continue
          }
          const res = await syncEndorsementRecord(row)
          details.push(res.detail)
          if (res.detail.status === 'synced') updatedCount++
          else if (res.detail.status === 'failed') failedCount++
        }
      } catch (err: any) {
        failedCount++
        details.push({
          type: target.type,
          id: target.id,
          title: `#${target.id}`,
          status: 'failed',
          error: err?.message || 'Gagal sinkronisasi item',
        })
      }
    }

    let lastSyncedAt: string | undefined
    if (updatedCount > 0) {
      lastSyncedAt = new Date().toISOString()
      await recordLastVideoSyncTime(lastSyncedAt)
      revalidateSyncPaths()
    }

    return {
      success: true,
      totalProcessed: safeTargets.length,
      updatedCount,
      failedCount,
      lastSyncedAt,
      details,
    }
  } catch (err: any) {
    console.error('Error syncing video batch chunk:', err)
    return {
      success: false,
      totalProcessed: 0,
      updatedCount,
      failedCount,
      details,
      message: err?.message || 'Gagal memproses batch sinkronisasi',
    }
  }
}

/**
 * Bounded batch sync (used primarily by cron route) — splits each table 50/50
 * between newest videos and oldest/never-synced backlog while staying safely
 * inside serverless/proxy timeouts.
 */
export async function syncAllActiveVideos(
  isCron: boolean = false,
  scope: SyncScope = 'ALL'
): Promise<SyncReport> {
  if (!isCron) {
    const user = await getCurrentUser()
    if (!user) {
      return {
        success: false,
        totalProcessed: 0,
        updatedCount: 0,
        failedCount: 0,
        details: [],
        message: 'Unauthorized: Harap login terlebih dahulu',
      }
    }
  }

  const details: SyncDetailItem[] = []
  let updatedCount = 0
  let failedCount = 0

  try {
    const perTableLimit = isCron ? (scope === 'ALL' ? 30 : 50) : 40
    const recentLimit = Math.ceil(perTableLimit / 2)
    const backlogLimit = perTableLimit - recentLimit

    let internalContents: InternalContentSyncRow[] = []
    if (scope === 'CONTENT' || scope === 'ALL') {
      const recentContents = await prisma.internalContent.findMany({
        where: { postUrl: { not: null }, NOT: { postUrl: '' } },
        orderBy: [{ postDate: 'desc' }, { id: 'desc' }],
        take: recentLimit,
      })
      const recentContentIds = recentContents.map((c) => c.id)
      const backlogContents = await prisma.internalContent.findMany({
        where: {
          postUrl: { not: null },
          NOT: { postUrl: '' },
          id: { notIn: recentContentIds },
        },
        orderBy: [
          { lastSyncedAt: { sort: 'asc', nulls: 'first' } },
          { postDate: 'desc' },
          { id: 'desc' },
        ],
        take: backlogLimit,
      })
      internalContents = [...recentContents, ...backlogContents]
    }

    let endorsements: EndorsementSyncRow[] = []
    if (scope === 'ENDORSEMENT' || scope === 'ALL') {
      const endorsementInclude = {
        kol: { select: { name: true } },
        outlet: { select: { name: true } },
        posts: true,
      }
      const endorsementWhere = {
        OR: [
          { AND: [{ postUrl: { not: null } }, { NOT: { postUrl: '' } }] },
          { posts: { some: { NOT: { postUrl: '' } } } },
        ],
      }
      const recentEndorsements = await prisma.endorsement.findMany({
        where: endorsementWhere,
        include: endorsementInclude,
        orderBy: [{ scheduleDate: 'desc' }, { id: 'desc' }],
        take: recentLimit,
      })
      const recentEndorsementIds = recentEndorsements.map((e) => e.id)
      const backlogEndorsements = await prisma.endorsement.findMany({
        where: {
          ...endorsementWhere,
          id: { notIn: recentEndorsementIds },
        },
        include: endorsementInclude,
        orderBy: [
          { lastSyncedAt: { sort: 'asc', nulls: 'first' } },
          { scheduleDate: 'desc' },
          { id: 'desc' },
        ],
        take: backlogLimit,
      })
      endorsements = [...recentEndorsements, ...backlogEndorsements]
    }

    const totalProcessed = internalContents.length + endorsements.length

    for (let i = 0; i < internalContents.length; i++) {
      if (i > 0) await sleep(800)
      try {
        const res = await syncInternalContentRecord(internalContents[i])
        details.push(res.detail)
        if (res.detail.status === 'synced') updatedCount++
        else if (res.detail.status === 'failed') failedCount++
      } catch (err: any) {
        failedCount++
        details.push({
          type: 'CONTENT',
          id: internalContents[i].id.toString(),
          title: internalContents[i].title,
          status: 'failed',
          error: err?.message,
        })
      }
    }

    for (let i = 0; i < endorsements.length; i++) {
      if (i > 0 || internalContents.length > 0) await sleep(800)
      try {
        const res = await syncEndorsementRecord(endorsements[i])
        details.push(res.detail)
        if (res.detail.status === 'synced') updatedCount++
        else if (res.detail.status === 'failed') failedCount++
      } catch (err: any) {
        failedCount++
        details.push({
          type: 'ENDORSEMENT',
          id: endorsements[i].id.toString(),
          title: `${endorsements[i].kol.name} (${endorsements[i].outlet.name})`,
          status: 'failed',
          error: err?.message,
        })
      }
    }

    let nowIso: string | undefined
    if (updatedCount > 0) {
      nowIso = new Date().toISOString()
      await recordLastVideoSyncTime(nowIso)
      revalidateSyncPaths()
    }

    const overallSuccess = updatedCount > 0 || failedCount === 0
    return {
      success: overallSuccess,
      totalProcessed,
      updatedCount,
      failedCount,
      lastSyncedAt: nowIso,
      details,
      message: `Sinkronisasi selesai: ${updatedCount} video berhasil diupdate, ${failedCount} gagal/privat.`,
    }
  } catch (err: any) {
    console.error('Fatal error during batch video sync:', err)
    return {
      success: false,
      totalProcessed: 0,
      updatedCount,
      failedCount,
      details,
      message: `Terjadi kendala saat proses sinkronisasi: ${err?.message}`,
    }
  }
}

/**
 * Trigger manual untuk sinkronisasi seluruh pengeluaran MARCOM ke OPEX Supabase
 */
export async function triggerSyncHistoricalOpex() {
  const user = await getCurrentUser()
  if (!user) {
    return { success: false, error: 'Unauthorized: Harap login terlebih dahulu' }
  }

  const res = await syncAllHistoricalMarcomToOpex()
  revalidatePath('/dashboard/budget')
  revalidatePath('/dashboard')
  return res
}

import type { ScrapedMetrics } from './scraper'

const DEFAULT_GRAPH_VERSION = 'v21.0'
const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes
const MAX_MEDIA_PAGES_PER_ACCOUNT = 5 // up to 500 posts per account per cache window

interface IgMediaIndexEntry {
  id: string
  shortcode: string
  caption?: string
  likeCount: number
  commentsCount: number
  permalink?: string
  mediaProductType?: string
}

interface MediaCacheState {
  token: string
  version: string
  expiresAt: number
  byShortcode: Map<string, IgMediaIndexEntry>
}

let mediaCache: MediaCacheState | null = null

export function isInstagramGraphConfigured(): boolean {
  return Boolean(process.env.META_GRAPH_ACCESS_TOKEN?.trim())
}

export function clearInstagramMediaCache(): void {
  mediaCache = null
}

/**
 * Extracts Instagram post/reel shortcode from standard or share URLs.
 */
export function extractInstagramShortcode(url: string): string | null {
  try {
    const parsed = new URL(url)
    const match = parsed.pathname.match(/\/(?:reel|reels|p|tv|share\/reel|share\/p)\/([a-zA-Z0-9_-]+)/i)
    return match ? match[1] : null
  } catch {
    const match = url.match(/\/(?:reel|reels|p|tv|share\/reel|share\/p)\/([a-zA-Z0-9_-]+)/i)
    return match ? match[1] : null
  }
}

function getGraphConfig(): { token: string; version: string; explicitIgIds: string[] } | null {
  const token = process.env.META_GRAPH_ACCESS_TOKEN?.trim()
  if (!token) return null
  const version = (process.env.META_GRAPH_API_VERSION?.trim() || DEFAULT_GRAPH_VERSION).replace(/^\/*/, '')
  const explicitIgIds = (process.env.META_IG_BUSINESS_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return { token, version, explicitIgIds }
}

async function discoverOwnedIgAccountIds(
  token: string,
  version: string,
  explicitIgIds: string[]
): Promise<string[]> {
  if (explicitIgIds.length > 0) {
    return explicitIgIds
  }

  const ids = new Set<string>()
  let nextUrl: string | null =
    `https://graph.facebook.com/${version}/me/accounts?fields=id,name,instagram_business_account{id,username}&limit=100&access_token=${encodeURIComponent(token)}`

  for (let page = 0; page < 5 && nextUrl; page++) {
    const res = await fetch(nextUrl, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      console.error(`[ig-graph] Failed to discover accounts (${res.status}):`, body.slice(0, 200))
      break
    }
    const json: any = await res.json()
    for (const acc of json?.data || []) {
      const igId = acc?.instagram_business_account?.id
      if (igId) ids.add(String(igId))
    }
    nextUrl = json?.paging?.next || null
  }

  return [...ids]
}

async function buildMediaShortcodeIndex(
  token: string,
  version: string,
  explicitIgIds: string[]
): Promise<Map<string, IgMediaIndexEntry>> {
  const now = Date.now()
  if (
    mediaCache &&
    mediaCache.token === token &&
    mediaCache.version === version &&
    mediaCache.expiresAt > now
  ) {
    return mediaCache.byShortcode
  }

  const byShortcode = new Map<string, IgMediaIndexEntry>()
  const igAccountIds = await discoverOwnedIgAccountIds(token, version, explicitIgIds)

  for (const igId of igAccountIds) {
    let nextUrl: string | null =
      `https://graph.facebook.com/${version}/${encodeURIComponent(igId)}/media?fields=id,shortcode,permalink,media_type,media_product_type,caption,like_count,comments_count&limit=100&access_token=${encodeURIComponent(token)}`

    for (let page = 0; page < MAX_MEDIA_PAGES_PER_ACCOUNT && nextUrl; page++) {
      try {
        const res = await fetch(nextUrl, { signal: AbortSignal.timeout(8000) })
        if (!res.ok) {
          const body = await res.text().catch(() => '')
          console.error(`[ig-graph] Failed to list media for IG ${igId} (${res.status}):`, body.slice(0, 200))
          break
        }
        const json: any = await res.json()
        for (const item of json?.data || []) {
          const code = item?.shortcode || (item?.permalink ? extractInstagramShortcode(item.permalink) : null)
          if (!code || !item?.id) continue
          byShortcode.set(code, {
            id: String(item.id),
            shortcode: code,
            caption: item.caption ? String(item.caption).slice(0, 150) : undefined,
            likeCount: typeof item.like_count === 'number' ? item.like_count : 0,
            commentsCount: typeof item.comments_count === 'number' ? item.comments_count : 0,
            permalink: item.permalink,
            mediaProductType: item.media_product_type,
          })
        }
        nextUrl = json?.paging?.next || null
      } catch (err: any) {
        console.error(`[ig-graph] Error listing media for IG ${igId}:`, err?.message)
        break
      }
    }
  }

  mediaCache = {
    token,
    version,
    expiresAt: now + CACHE_TTL_MS,
    byShortcode,
  }

  return byShortcode
}

function parseInsightValues(json: any): Record<string, number> {
  const out: Record<string, number> = {}
  for (const row of json?.data || []) {
    const name = row?.name
    const val = row?.values?.[0]?.value
    if (typeof name === 'string' && typeof val === 'number') {
      out[name] = val
    }
  }
  return out
}

/**
 * Fetches official Instagram Insights via Meta Graph API for owned Business/Creator accounts.
 * Returns null if META_GRAPH_ACCESS_TOKEN is not configured or if the URL does not belong
 * to any connected owned account (allowing seamless fallback for KOL endorsement links).
 */
export async function fetchInstagramMediaInsights(url: string): Promise<ScrapedMetrics | null> {
  const config = getGraphConfig()
  if (!config) return null

  const shortcode = extractInstagramShortcode(url)
  if (!shortcode) return null

  try {
    const index = await buildMediaShortcodeIndex(config.token, config.version, config.explicitIgIds)
    const entry = index.get(shortcode)
    if (!entry) return null

    // Meta deprecated `plays` in v22+ in favor of `views`. Try `views` first,
    // then fall back to `plays` for older Graph API versions/media types.
    const metricSets = [
      'views,reach,saved,shares,total_interactions',
      'plays,reach,saved,shares,total_interactions',
    ]

    let insights: Record<string, number> = {}
    for (const metricList of metricSets) {
      const insightsUrl =
        `https://graph.facebook.com/${config.version}/${encodeURIComponent(entry.id)}/insights?metric=${metricList}&access_token=${encodeURIComponent(config.token)}`
      const res = await fetch(insightsUrl, { signal: AbortSignal.timeout(8000) })
      if (res.ok) {
        const json: any = await res.json()
        insights = parseInsightValues(json)
        break
      }
      const errText = await res.text().catch(() => '')
      // Retry with `plays` only if `views` was rejected as invalid metric
      if (metricList.startsWith('views') && /views|metric/i.test(errText)) {
        continue
      }
      console.error(`[ig-graph] Failed insights for media ${entry.id} (${res.status}):`, errText.slice(0, 200))
      break
    }

    const views = insights.views ?? insights.plays ?? 0
    const reach = insights.reach ?? 0
    const saves = insights.saved ?? 0
    const shares = insights.shares ?? 0

    return {
      success: true,
      platform: 'IG_REELS',
      title: entry.caption,
      views,
      reach: reach > 0 ? reach : undefined,
      likes: entry.likeCount,
      comments: entry.commentsCount,
      shares,
      saves,
      isEstimatedViews: false,
      source: 'META_GRAPH_API',
    }
  } catch (err: any) {
    console.error('[ig-graph] Error fetching Instagram Graph insights:', err?.message)
    return null
  }
}

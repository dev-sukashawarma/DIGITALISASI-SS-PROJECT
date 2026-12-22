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

interface IgAccountInfo {
  id: string
  username?: string
}

interface MediaCacheState {
  token: string
  version: string
  expiresAt: number
  apiHost: 'graph.instagram.com' | 'graph.facebook.com'
  accounts: IgAccountInfo[]
  byShortcode: Map<string, IgMediaIndexEntry>
  lastError?: string
}

export interface InstagramGraphDiagnostic {
  configured: boolean
  tokenType: 'IG' | 'EAA' | 'OTHER' | 'MISSING'
  tokenLength: number
  apiVersion: string
  apiHost: 'graph.instagram.com' | 'graph.facebook.com' | null
  accounts: IgAccountInfo[]
  mediaIndexed: number
  lastError: string | null
}

let mediaCache: MediaCacheState | null = null
let lastDiagnosticError: string | null = null

export function isInstagramGraphConfigured(): boolean {
  return Boolean(process.env.META_GRAPH_ACCESS_TOKEN?.trim())
}

export function getLastInstagramGraphError(): string | null {
  return lastDiagnosticError
}

export function clearInstagramMediaCache(): void {
  mediaCache = null
  lastDiagnosticError = null
}

function detectTokenType(token: string): 'IG' | 'EAA' | 'OTHER' {
  if (token.startsWith('IG')) return 'IG'
  if (token.startsWith('EAA')) return 'EAA'
  return 'OTHER'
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

function getGraphConfig(): {
  token: string
  tokenType: 'IG' | 'EAA' | 'OTHER'
  apiHost: 'graph.instagram.com' | 'graph.facebook.com'
  version: string
  explicitIgIds: string[]
} | null {
  const token = process.env.META_GRAPH_ACCESS_TOKEN?.trim()
  if (!token) return null
  const tokenType = detectTokenType(token)
  const apiHost = tokenType === 'IG' ? 'graph.instagram.com' : 'graph.facebook.com'
  const version = (process.env.META_GRAPH_API_VERSION?.trim() || DEFAULT_GRAPH_VERSION).replace(/^\/*/, '')
  const explicitIgIds = (process.env.META_IG_BUSINESS_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return { token, tokenType, apiHost, version, explicitIgIds }
}

function extractMetaErrorMessage(rawBody: string, status: number): string {
  try {
    const parsed = JSON.parse(rawBody)
    const err = parsed?.error
    if (err?.message) {
      return `HTTP ${status}: ${err.message}${err.code ? ` (code ${err.code})` : ''}`
    }
  } catch {
    // ignore JSON parse error
  }
  return `HTTP ${status}: ${rawBody.slice(0, 180) || 'Unknown Meta Graph API error'}`
}

async function discoverOwnedIgAccounts(
  token: string,
  version: string,
  apiHost: 'graph.instagram.com' | 'graph.facebook.com',
  explicitIgIds: string[]
): Promise<{ accounts: IgAccountInfo[]; error?: string }> {
  // Unified / Instagram Login tokens (IG...) query graph.instagram.com/me directly
  if (apiHost === 'graph.instagram.com') {
    const res = await fetch(
      `https://graph.instagram.com/${version}/me?fields=id,username&access_token=${encodeURIComponent(token)}`,
      { signal: AbortSignal.timeout(8000) }
    )
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      return { accounts: [], error: extractMetaErrorMessage(body, res.status) }
    }
    const json: any = await res.json()
    if (!json?.id) {
      return { accounts: [], error: 'Endpoint /me graph.instagram.com tidak mengembalikan ID akun' }
    }
    return {
      accounts: [{ id: String(json.id), username: json.username ? String(json.username) : undefined }],
    }
  }

  // Facebook Login / System User tokens (EAA...) use graph.facebook.com
  if (explicitIgIds.length > 0) {
    return { accounts: explicitIgIds.map((id) => ({ id })) }
  }

  const seen = new Map<string, IgAccountInfo>()
  let nextUrl: string | null =
    `https://graph.facebook.com/${version}/me/accounts?fields=id,name,instagram_business_account{id,username}&limit=100&access_token=${encodeURIComponent(token)}`

  for (let page = 0; page < 5 && nextUrl; page++) {
    const res = await fetch(nextUrl, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      return { accounts: [...seen.values()], error: extractMetaErrorMessage(body, res.status) }
    }
    const json: any = await res.json()
    for (const acc of json?.data || []) {
      const ig = acc?.instagram_business_account
      if (ig?.id) {
        const idStr = String(ig.id)
        seen.set(idStr, { id: idStr, username: ig.username ? String(ig.username) : undefined })
      }
    }
    nextUrl = json?.paging?.next || null
  }

  if (seen.size === 0) {
    return {
      accounts: [],
      error:
        'Token valid tapi /me/accounts tidak menemukan akun IG Business. Pastikan Facebook Page & akun IG sudah di-assign ke System User dengan permission pages_show_list + instagram_basic.',
    }
  }

  return { accounts: [...seen.values()] }
}

async function buildMediaShortcodeIndex(
  config: NonNullable<ReturnType<typeof getGraphConfig>>,
  forceRefresh: boolean = false
): Promise<MediaCacheState> {
  const now = Date.now()
  if (
    !forceRefresh &&
    mediaCache &&
    mediaCache.token === config.token &&
    mediaCache.version === config.version &&
    mediaCache.expiresAt > now
  ) {
    return mediaCache
  }

  const byShortcode = new Map<string, IgMediaIndexEntry>()
  const { accounts, error: accountError } = await discoverOwnedIgAccounts(
    config.token,
    config.version,
    config.apiHost,
    config.explicitIgIds
  )

  let lastError = accountError
  if (accountError) {
    console.error(`[ig-graph] Account discovery error (${config.apiHost}):`, accountError)
  }

  for (const acc of accounts) {
    const mediaPath = config.apiHost === 'graph.instagram.com' ? 'me/media' : `${encodeURIComponent(acc.id)}/media`
    let nextUrl: string | null =
      `https://${config.apiHost}/${config.version}/${mediaPath}?fields=id,shortcode,permalink,media_type,media_product_type,caption,like_count,comments_count&limit=100&access_token=${encodeURIComponent(config.token)}`

    for (let page = 0; page < MAX_MEDIA_PAGES_PER_ACCOUNT && nextUrl; page++) {
      try {
        const res = await fetch(nextUrl, { signal: AbortSignal.timeout(8000) })
        if (!res.ok) {
          const body = await res.text().catch(() => '')
          lastError = extractMetaErrorMessage(body, res.status)
          console.error(`[ig-graph] Failed to list media for IG ${acc.id}:`, lastError)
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
        lastError = err?.message || 'Network error listing IG media'
        console.error(`[ig-graph] Error listing media for IG ${acc.id}:`, lastError)
        break
      }
    }
  }

  lastDiagnosticError = lastError || null

  const state: MediaCacheState = {
    token: config.token,
    version: config.version,
    expiresAt: now + CACHE_TTL_MS,
    apiHost: config.apiHost,
    accounts,
    byShortcode,
    lastError,
  }
  mediaCache = state
  return state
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
 * Returns safe diagnostic status for Meta Instagram Graph API (never exposes token value).
 */
export async function diagnoseInstagramGraph(
  testUrl?: string | null
): Promise<InstagramGraphDiagnostic & { testResult?: ScrapedMetrics | null; matchedShortcode?: string | null }> {
  const config = getGraphConfig()
  if (!config) {
    return {
      configured: false,
      tokenType: 'MISSING',
      tokenLength: 0,
      apiVersion: (process.env.META_GRAPH_API_VERSION?.trim() || DEFAULT_GRAPH_VERSION).replace(/^\/*/, ''),
      apiHost: null,
      accounts: [],
      mediaIndexed: 0,
      lastError: 'META_GRAPH_ACCESS_TOKEN tidak ditemukan di runtime env.',
    }
  }

  const state = await buildMediaShortcodeIndex(config, true)
  const result: InstagramGraphDiagnostic & { testResult?: ScrapedMetrics | null; matchedShortcode?: string | null } = {
    configured: true,
    tokenType: config.tokenType,
    tokenLength: config.token.length,
    apiVersion: config.version,
    apiHost: config.apiHost,
    accounts: state.accounts,
    mediaIndexed: state.byShortcode.size,
    lastError: state.lastError || null,
  }

  if (testUrl) {
    result.matchedShortcode = extractInstagramShortcode(testUrl)
    result.testResult = await fetchInstagramMediaInsights(testUrl)
  }

  return result
}

/**
 * Fetches official Instagram Insights via Meta Graph API for owned Business/Creator accounts.
 * Supports both Facebook Login / System User tokens (EAA...) and Unified Login tokens (IG...).
 * Returns null if META_GRAPH_ACCESS_TOKEN is not configured or if the URL does not belong
 * to any connected owned account (allowing seamless fallback for KOL endorsement links).
 */
export async function fetchInstagramMediaInsights(url: string): Promise<ScrapedMetrics | null> {
  const config = getGraphConfig()
  if (!config) return null

  const shortcode = extractInstagramShortcode(url)
  if (!shortcode) return null

  try {
    const state = await buildMediaShortcodeIndex(config)
    const entry = state.byShortcode.get(shortcode)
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
        `https://${config.apiHost}/${config.version}/${encodeURIComponent(entry.id)}/insights?metric=${metricList}&access_token=${encodeURIComponent(config.token)}`
      const res = await fetch(insightsUrl, { signal: AbortSignal.timeout(8000) })
      if (res.ok) {
        const json: any = await res.json()
        insights = parseInsightValues(json)
        lastDiagnosticError = null
        break
      }
      const errText = await res.text().catch(() => '')
      // Retry with `plays` only if `views` was rejected as invalid metric
      if (metricList.startsWith('views') && /views|metric/i.test(errText)) {
        continue
      }
      lastDiagnosticError = extractMetaErrorMessage(errText, res.status)
      console.error(`[ig-graph] Failed insights for media ${entry.id}:`, lastDiagnosticError)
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
    lastDiagnosticError = err?.message || 'Error fetching Instagram Graph insights'
    console.error('[ig-graph] Error fetching Instagram Graph insights:', lastDiagnosticError)
    return null
  }
}

import {
  fetchInstagramMediaInsights,
  getLastInstagramGraphError,
  isInstagramGraphConfigured,
} from './instagram-graph'

export interface MetricValues {
  views: number
  likes: number
  comments: number
  shares: number
  saves: number
}

export interface MergedMetricsResult {
  values: MetricValues
  keptHigherFields: Array<keyof MetricValues>
}

const METRIC_KEYS: Array<keyof MetricValues> = ['views', 'likes', 'comments', 'shares', 'saves']

/**
 * Merges newly scraped metrics into existing values without downgrading
 * already-recorded higher numbers from stale third-party API caches or
 * estimated view counts.
 */
export function mergeScrapedMetrics(
  current: MetricValues,
  scraped: Partial<MetricValues> & { isEstimatedViews?: boolean },
  preserveHigherValues: boolean = true
): MergedMetricsResult {
  if (!preserveHigherValues) {
    return {
      values: {
        views: typeof scraped.views === 'number' ? scraped.views : 0,
        likes: typeof scraped.likes === 'number' ? scraped.likes : 0,
        comments: typeof scraped.comments === 'number' ? scraped.comments : 0,
        shares: typeof scraped.shares === 'number' ? scraped.shares : 0,
        saves: typeof scraped.saves === 'number' ? scraped.saves : 0,
      },
      keptHigherFields: [],
    }
  }

  const next: MetricValues = { ...current }
  const keptHigherFields: Array<keyof MetricValues> = []

  for (const key of METRIC_KEYS) {
    const curVal = Number.isFinite(current[key]) ? Math.max(0, current[key]) : 0
    const rawScraped = scraped[key]

    if (typeof rawScraped !== 'number' || !Number.isFinite(rawScraped)) {
      next[key] = curVal
      continue
    }

    const scrapedVal = Math.max(0, rawScraped)

    // Never overwrite real recorded views with a rough likes*15 estimate
    if (key === 'views' && scraped.isEstimatedViews && curVal > 0) {
      next.views = curVal
      if (scrapedVal < curVal) {
        keptHigherFields.push('views')
      }
      continue
    }

    if (scrapedVal < curVal) {
      next[key] = curVal
      // Only flag non-zero API values (or estimated views) as stale/lower so missing saves=0 on SSSTik doesn't mislead
      if (scrapedVal > 0) {
        keptHigherFields.push(key)
      }
    } else {
      next[key] = scrapedVal
    }
  }

  return { values: next, keptHigherFields }
}

export interface ScrapedMetrics {
  success: boolean
  platform: 'TIKTOK' | 'IG_REELS' | 'YOUTUBE_SHORTS' | 'FACEBOOK' | 'THREADS' | 'UNKNOWN'
  title?: string
  reach?: number
  views?: number
  likes?: number
  comments?: number
  shares?: number
  saves?: number
  error?: string
  warning?: string
  isEstimatedViews?: boolean
  unavailable?: boolean
  source?: string
}

/**
 * Normalizes and cleans a social media URL by removing tracking query parameters
 * and ensuring a valid protocol.
 */
export function normalizePostUrl(rawUrl: string): string {
  let url = rawUrl?.trim() || ''
  if (!url) return ''

  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = `https://${url}`
  }

  try {
    const parsed = new URL(url)
    const lowerHost = parsed.hostname.toLowerCase()

    // Special clean handling for TikTok URLs
    if (lowerHost.includes('tiktok.com')) {
      const videoMatch = parsed.pathname.match(/\/video\/(\d+)/)
      if (videoMatch) {
        const userMatch = parsed.pathname.match(/@([a-zA-Z0-9_.-]+)/)
        if (userMatch) {
          return `https://www.tiktok.com/@${userMatch[1]}/video/${videoMatch[1]}`
        }
        return `https://www.tiktok.com/video/${videoMatch[1]}`
      }
      if (lowerHost.includes('vt.tiktok.com') || lowerHost.includes('vm.tiktok.com')) {
        parsed.search = ''
        return parsed.toString().replace(/\/$/, '')
      }
    }

    // Special clean handling for Instagram URLs
    if (lowerHost.includes('instagram.com')) {
      const igMatch = parsed.pathname.match(/\/(reel|p|tv|share\/reel|share\/p)\/([a-zA-Z0-9_-]+)/i)
      if (igMatch) {
        const type = igMatch[1].replace('share/', '')
        return `https://www.instagram.com/${type}/${igMatch[2]}/`
      }
    }

    const trackingParams = [
      'srtk',
      'stkn',
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'igsh',
      'fbclid',
      'is_from_webapp',
      'sender_device',
      'sender_web_id',
      'feature',
      'si',
      'xmt',
      's',
      't',
      'ref',
      'source',
      'locale',
    ]
    trackingParams.forEach((param) => parsed.searchParams.delete(param))
    return parsed.toString()
  } catch {
    return url
  }
}

function sleepWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) return new Promise((resolve) => setTimeout(resolve, ms))
  if (signal.aborted) return Promise.resolve()
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      resolve()
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

/**
 * Checks whether a string looks like a plausible HTTP(S) URL with a dot in hostname.
 */
export function isValidSocialUrl(rawUrl?: string | null): boolean {
  const trimmed = rawUrl?.trim() || ''
  if (!trimmed) return false
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    const parsed = new URL(candidate)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.includes('.')
  } catch {
    return false
  }
}

/**
 * Scrapes publicly accessible engagement metrics (views, likes, comments, shares, saves)
 * from TikTok, Instagram Reels, YouTube Shorts/Videos, Facebook, and Threads.
 */
export async function scrapeVideoMetrics(rawUrl: string): Promise<ScrapedMetrics> {
  const cleanUrl = normalizePostUrl(rawUrl)
  if (!cleanUrl) {
    return { success: false, platform: 'UNKNOWN', unavailable: true, error: 'URL video tidak boleh kosong' }
  }
  if (!isValidSocialUrl(cleanUrl)) {
    return {
      success: false,
      platform: 'UNKNOWN',
      unavailable: true,
      error: `URL tidak valid: "${rawUrl.trim().slice(0, 60)}"`,
    }
  }

  const lowerUrl = cleanUrl.toLowerCase()

  // 1. Identify Platform
  if (lowerUrl.includes('tiktok.com')) {
    return await scrapeTikTok(cleanUrl)
  }

  if (lowerUrl.includes('instagram.com') || lowerUrl.includes('instagr.am')) {
    return await scrapeInstagram(cleanUrl)
  }

  if (lowerUrl.includes('youtube.com') || lowerUrl.includes('youtu.be')) {
    return await scrapeYouTube(cleanUrl)
  }

  if (
    lowerUrl.includes('facebook.com') ||
    lowerUrl.includes('fb.watch') ||
    lowerUrl.includes('fb.me') ||
    lowerUrl.includes('fb.com')
  ) {
    return await scrapeFacebook(cleanUrl)
  }

  if (lowerUrl.includes('threads.net') || lowerUrl.includes('threads.com')) {
    return await scrapeThreads(cleanUrl)
  }

  return {
    success: false,
    platform: 'UNKNOWN',
    unavailable: true,
    error: 'Platform URL tidak dikenali. Harap masukkan link TikTok, Instagram, YouTube, Facebook, atau Threads.',
  }
}

const TIKTOK_MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'

/**
 * Extracts numeric TikTok video ID from a full TikTok URL.
 */
export function extractTikTokVideoId(url: string): string | null {
  const match = url.match(/\/(?:video|v)\/(\d+)/)
  return match ? match[1] : null
}

/**
 * Parses stats and status from TikTok mobile reflow SSR HTML (m.tiktok.com/v/{id}.html).
 * Note: TikTok mobile SSR rounds counts >= 10,000, so TikWM is preferred when both agree
 * within rounding tolerance; mobile SSR serves as a direct, rate-limit-free fallback and
 * stale-cache detector.
 */
export function parseTikTokMobileHtml(html: string): {
  statusCode?: number
  metrics?: ScrapedMetrics
} {
  const universalMatch = html.match(
    /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/
  )
  if (!universalMatch) return {}

  try {
    const jsonData = JSON.parse(universalMatch[1])
    const detail = jsonData?.['__DEFAULT_SCOPE__']?.['webapp.reflow.video.detail']
    const statusCode = typeof detail?.statusCode === 'number' ? detail.statusCode : undefined
    const item = detail?.itemInfo?.itemStruct

    if (!item || !item.stats) {
      return { statusCode }
    }

    const stats = item.stats
    const toInt = (v: unknown) => (typeof v === 'number' ? v : parseInt(String(v || '0'), 10) || 0)

    return {
      statusCode,
      metrics: {
        success: true,
        platform: 'TIKTOK',
        title: item.desc || undefined,
        views: toInt(stats.playCount),
        likes: toInt(stats.diggCount),
        comments: toInt(stats.commentCount),
        shares: toInt(stats.shareCount),
        saves: toInt(stats.collectCount),
      },
    }
  } catch {
    return {}
  }
}

/**
 * Combines TikWM (exact unrounded counts, can be cached) with TikTok Mobile SSR
 * (direct from TikTok, rounds counts >= 10,000).
 * Keeps TikWM's exact value unless Mobile SSR is meaningfully higher (indicating stale TikWM cache).
 */
export function combineTikTokMetrics(tikwm: ScrapedMetrics, mobile: ScrapedMetrics): ScrapedMetrics {
  const pick = (key: keyof MetricValues): number => {
    const tVal = typeof tikwm[key] === 'number' ? tikwm[key]! : 0
    const mVal = typeof mobile[key] === 'number' ? mobile[key]! : 0

    if (tVal <= 0) return mVal
    if (mVal <= 0) return tVal

    // Below 10,000, Mobile SSR returns exact integers -> always take fresher higher value
    if (mVal < 10000 && tVal < 10000) {
      return Math.max(tVal, mVal)
    }

    // At/above 10,000, Mobile SSR rounds counts. Only override TikWM if Mobile SSR is
    // meaningfully higher than rounding tolerance (stale TikWM cache).
    const tolerance = Math.max(100, Math.round(tVal * 0.01))
    if (mVal - tVal > tolerance) {
      return mVal
    }
    return tVal
  }

  return {
    success: true,
    platform: 'TIKTOK',
    title: tikwm.title || mobile.title,
    views: pick('views'),
    likes: pick('likes'),
    comments: pick('comments'),
    shares: pick('shares'),
    saves: pick('saves'),
  }
}

/**
 * Direct scraper via TikTok mobile reflow SSR (no third-party API, no Cloudflare).
 */
async function scrapeTikTokMobileSSR(videoId: string): Promise<{
  unavailable?: boolean
  metrics?: ScrapedMetrics
}> {
  try {
    const res = await fetch(`https://m.tiktok.com/v/${videoId}.html`, {
      headers: {
        'User-Agent': TIKTOK_MOBILE_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
      },
      signal: AbortSignal.timeout(10000),
    })

    if (!res.ok) return {}

    const html = await res.text()
    const { statusCode, metrics } = parseTikTokMobileHtml(html)

    if (metrics) {
      return { metrics }
    }

    // Known TikTok status codes for deleted / private / region-locked / unavailable videos
    if (statusCode === 10204 || statusCode === 10221 || statusCode === 10222 || statusCode === 10231) {
      return { unavailable: true }
    }

    return {}
  } catch {
    return {}
  }
}

/**
 * Query TikWM API for exact unrounded TikTok stats with rate-limit retry.
 */
async function scrapeTikTokViaTikWM(
  url: string,
  targetUrl: string,
  abortSignal?: AbortSignal
): Promise<ScrapedMetrics | null> {
  const tikwmEndpoints = [
    `https://www.tikwm.com/api/?url=${encodeURIComponent(targetUrl)}`,
    `https://tikwm.com/api/?url=${encodeURIComponent(targetUrl)}`,
  ]

  // If targetUrl differs from original url, also try original url as backup
  if (targetUrl !== url) {
    tikwmEndpoints.push(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`)
  }

  for (let epIdx = 0; epIdx < tikwmEndpoints.length; epIdx++) {
    if (abortSignal?.aborted) return null
    const endpoint = tikwmEndpoints[epIdx]
    if (epIdx > 0) {
      await sleepWithSignal(1100, abortSignal)
      if (abortSignal?.aborted) return null
    }
    let attempts = 0
    while (attempts < 3) {
      if (abortSignal?.aborted) return null
      attempts++
      try {
        const timeoutSignal = AbortSignal.timeout(6000)
        const signal = abortSignal
          ? AbortSignal.any([timeoutSignal, abortSignal])
          : timeoutSignal

        const res = await fetch(endpoint, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; MARCOM/1.0)',
            Accept: 'application/json',
          },
          signal,
        })

        if (!res.ok) {
          break
        }

        const data = await res.json()

        // Handle successful response
        if (data.code === 0 && data.data) {
          const item = data.data
          return {
            success: true,
            platform: 'TIKTOK',
            title: item.title || undefined,
            views: typeof item.play_count === 'number' ? item.play_count : 0,
            likes: typeof item.digg_count === 'number' ? item.digg_count : 0,
            comments: typeof item.comment_count === 'number' ? item.comment_count : 0,
            shares: typeof item.share_count === 'number' ? item.share_count : 0,
            saves: typeof item.collect_count === 'number' ? item.collect_count : 0,
          }
        }

        // Rate limit hit: wait 1.5s and retry before falling back to backup scrapers
        if (data.code === -1 && typeof data.msg === 'string' && data.msg.includes('Free Api Limit')) {
          await sleepWithSignal(1500, abortSignal)
          continue
        }

        break
      } catch (err: any) {
        // Stop trying alternate TikWM hostnames if the backend already timed out or was aborted
        if (abortSignal?.aborted || err?.name === 'TimeoutError' || err?.name === 'AbortError') {
          return null
        }
        break
      }
    }
  }

  return null
}

/**
 * Scraper implementation for TikTok videos.
 * Queries TikWM (exact unrounded counts) and TikTok Mobile SSR (direct from TikTok,
 * no rate limit) in parallel so stale TikWM caches are caught, rate limits fall back
 * cleanly to real TikTok metrics instead of rough likes*15 estimates, and unavailable
 * videos abort TikWM immediately instead of hanging ~21s on timeouts.
 */
async function scrapeTikTok(url: string): Promise<ScrapedMetrics> {
  try {
    let targetUrl = url

    // Follow redirects for vt.tiktok.com / vm.tiktok.com short links
    if (url.includes('vt.tiktok.com') || url.includes('vm.tiktok.com')) {
      try {
        const res = await fetch(url, {
          method: 'GET',
          redirect: 'follow',
          headers: { 'User-Agent': TIKTOK_MOBILE_UA },
          signal: AbortSignal.timeout(8000),
        })
        if (res.url && !res.url.includes('vt.tiktok.com') && !res.url.includes('vm.tiktok.com')) {
          targetUrl = normalizePostUrl(res.url)
        }
      } catch {
        // Fallback to original url
      }
    }

    const videoId = extractTikTokVideoId(targetUrl)

    // Tier 1 (parallel): TikWM (exact counts) + TikTok Mobile SSR (direct from TikTok)
    const tikwmAbort = new AbortController()
    const tikwmPromise = scrapeTikTokViaTikWM(url, targetUrl, tikwmAbort.signal).catch(() => null)
    const mobilePromise = videoId
      ? scrapeTikTokMobileSSR(videoId)
      : Promise.resolve({} as { unavailable?: boolean; metrics?: ScrapedMetrics })

    const mobileResult = await mobilePromise

    // Fast-fail: if TikTok itself reports the video is deleted/private, abort TikWM immediately
    if (mobileResult.unavailable) {
      tikwmAbort.abort()
      return {
        success: false,
        platform: 'TIKTOK',
        unavailable: true,
        error: 'Video TikTok tidak tersedia (video disetel privat, di-archive, atau telah dihapus oleh pemilik akun di TikTok).',
      }
    }

    const tikwmResult = await tikwmPromise

    if (tikwmResult && mobileResult.metrics) {
      return combineTikTokMetrics(tikwmResult, mobileResult.metrics)
    }

    if (tikwmResult) {
      return tikwmResult
    }

    if (mobileResult.metrics) {
      return mobileResult.metrics
    }

    // Tier 2: Check SSSTik backup scraper (recovers likes, comments, shares and detects unavailable videos)
    const ssstikResult = await scrapeSsstikBackup(targetUrl)
    if (ssstikResult) {
      return ssstikResult
    }

    // Tier 3: Check oEmbed if video exists to return title or meaningful status
    return await fallbackTikTokOEmbed(targetUrl)
  } catch (err: any) {
    return {
      success: false,
      platform: 'TIKTOK',
      error: `Gagal scrape TikTok: ${err?.message || 'Koneksi timeout / diblokir'}`,
    }
  }
}

/**
 * Backup scraper for TikTok via SSSTik
 */
async function scrapeSsstikBackup(targetUrl: string): Promise<ScrapedMetrics | null> {
  try {
    const homeRes = await fetch('https://ssstik.io/en', {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(6000),
    })
    if (!homeRes.ok) return null

    const homeHtml = await homeRes.text()
    const ttMatch = homeHtml.match(/s_tt\s*=\s*["']([^"']+)["']/)
    const tt = ttMatch ? ttMatch[1] : null

    const form = new URLSearchParams()
    form.append('id', targetUrl)
    form.append('locale', 'en')
    form.append('tt', tt || '')

    const res = await fetch('https://ssstik.io/abc?url=dl', {
      method: 'POST',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'HX-Request': 'true',
        'HX-Trigger': '_gcaptcha_pt',
        'HX-Target': 'target',
        'HX-Current-URL': 'https://ssstik.io/en',
        'Referer': 'https://ssstik.io/en',
      },
      body: form.toString(),
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) return null

    const html = await res.text()

    // Detect if video is unavailable / private / removed
    if (
      html.includes('video is currently unavailable') ||
      html.includes('private or not reachable') ||
      html.includes('removed by user') ||
      html.includes('Error code: 3111')
    ) {
      return {
        success: false,
        platform: 'TIKTOK',
        unavailable: true,
        error: 'Video TikTok tidak tersedia (video disetel privat, di-archive, atau telah dihapus oleh pemilik akun di TikTok).',
      }
    }

    // Extract title & author
    const h2Match = html.match(/<h2>([\s\S]*?)<\/h2>/i)
    const descMatch = html.match(/<p class="maintext">([\s\S]*?)<\/p>/i)
    const title = descMatch ? descMatch[1].trim() : (h2Match ? h2Match[1].trim() : undefined)

    // Extract metrics from trending-actions
    const actionMatch = html.match(/<div id="trending-actions"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/)
    let likes = 0
    let comments = 0
    let shares = 0

    if (actionMatch) {
      const numbers = [...actionMatch[0].matchAll(/>\s*([0-9.,KMBkmb]+)\s*</g)].map((m) => m[1])
      if (numbers.length >= 1) likes = parseMetricNumberString(numbers[0])
      if (numbers.length >= 2) comments = parseMetricNumberString(numbers[1])
      if (numbers.length >= 3) shares = parseMetricNumberString(numbers[2])
    }

    if (likes > 0 || comments > 0) {
      const estViews = likes * 15
      return {
        success: true,
        platform: 'TIKTOK',
        title,
        views: estViews,
        likes,
        comments,
        shares,
        saves: 0,
        isEstimatedViews: true,
        warning: `⚡ Metrik ditarik lewat jalur cadangan: Likes (${likes.toLocaleString('id-ID')}) & Komentar (${comments.toLocaleString('id-ID')}). Views diestimasi ~${estViews.toLocaleString('id-ID')}.`,
      }
    }

    return null
  } catch {
    return null
  }
}

function parseMetricNumberString(str: string): number {
  if (!str) return 0
  const clean = str.trim().toUpperCase()
  if (clean.endsWith('K')) {
    return Math.round(parseFloat(clean.replace('K', '').replace(/,/g, '.')) * 1000) || 0
  }
  if (clean.endsWith('M')) {
    return Math.round(parseFloat(clean.replace('M', '').replace(/,/g, '.')) * 1000000) || 0
  }
  if (clean.endsWith('B')) {
    return Math.round(parseFloat(clean.replace('B', '').replace(/,/g, '.')) * 1000000000) || 0
  }
  return parseInt(clean.replace(/[^0-9]/g, ''), 10) || 0
}

async function fallbackTikTokOEmbed(url: string): Promise<ScrapedMetrics> {
  try {
    const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`
    const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(6000) })
    if (res.ok) {
      const data = await res.json()
      // TikTok oEmbed returns HTTP 200 with placeholder iframe for deleted/private videos,
      // but only truly accessible videos return author_name or title.
      if (data && (data.title || data.author_name)) {
        return {
          success: false,
          platform: 'TIKTOK',
          title: data.title || undefined,
          error: 'Video TikTok ditemukan, namun data metrik tayangan dibatasi. Silakan input manual.',
        }
      }
    }
  } catch {
    // Ignore fallback errors
  }

  return {
    success: false,
    platform: 'TIKTOK',
    unavailable: true,
    error: 'Video TikTok tidak ditemukan atau tidak tersedia (video privat, telah dihapus oleh pemilik akun, atau tautan kadaluarsa).',
  }
}

/**
 * Scraper implementation for YouTube Shorts / Videos
 */
async function scrapeYouTube(url: string): Promise<ScrapedMetrics> {
  try {
    let videoId: string | null = null
    const shortsMatch = url.match(/\/shorts\/([a-zA-Z0-9_-]+)/)
    const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]+)/)
    const youtuBeMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]+)/)

    if (shortsMatch) videoId = shortsMatch[1]
    else if (watchMatch) videoId = watchMatch[1]
    else if (youtuBeMatch) videoId = youtuBeMatch[1]

    // Fetch oEmbed for Title
    let title: string | undefined = undefined
    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`
      )
      if (oembedRes.ok) {
        const oembedData = await oembedRes.json()
        title = oembedData.title
      }
    } catch {
      // Ignore oembed error
    }

    if (videoId) {
      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`
      const pageRes = await fetch(watchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
          'Accept-Language': 'id,en-US;q=0.9,en;q=0.8',
        },
        signal: AbortSignal.timeout(8000),
      })

      if (pageRes.ok) {
        const html = await pageRes.text()
        const viewMatch =
          html.match(/itemprop="interactionCount"\s+content="(\d+)"/) ||
          html.match(/"viewCount":\s*"(\d+)"/)
        const likeMatch =
          html.match(/"likeCount":\s*"(\d+)"/) ||
          html.match(/([\d,.]+)\s+(?:likes|suka)/i)

        const views = viewMatch ? parseInt(viewMatch[1], 10) : 0
        const likes = likeMatch ? parseInt(likeMatch[1].replace(/[,.]/g, ''), 10) : 0

        if (views > 0 || title) {
          return {
            success: true,
            platform: 'YOUTUBE_SHORTS',
            title,
            views,
            likes,
            comments: 0,
            shares: 0,
            saves: 0,
          }
        }
      }
    }

    return {
      success: !!title,
      platform: 'YOUTUBE_SHORTS',
      title,
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
    }
  } catch (err: any) {
    return {
      success: false,
      platform: 'YOUTUBE_SHORTS',
      error: `Gagal scrape YouTube: ${err?.message}`,
    }
  }
}

/**
 * Scraper implementation for Instagram Reels / Posts
 */
async function scrapeInstagram(url: string): Promise<ScrapedMetrics> {
  try {
    let cleanUrl = url
    try {
      const parsed = new URL(url)
      const match = parsed.pathname.match(/\/(reel|p|tv|share\/reel|share\/p)\/([a-zA-Z0-9_-]+)/i)
      if (match) {
        const type = match[1].replace('share/', '')
        cleanUrl = `https://www.instagram.com/${type}/${match[2]}/`
      }
    } catch {
      // ignore
    }

    // 0. Tier 0: Official Meta Instagram Graph API (exact views, reach, shares, saves for owned accounts)
    const graphResult = await fetchInstagramMediaInsights(cleanUrl)
    if (graphResult) {
      return graphResult
    }

    let title: string | undefined = undefined

    // 1. Try public oEmbed
    try {
      const oembedUrl = `https://api.instagram.com/oembed/?url=${encodeURIComponent(cleanUrl)}`
      const oembedRes = await fetch(oembedUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)',
        },
        signal: AbortSignal.timeout(6000),
      })
      if (oembedRes.ok) {
        const text = await oembedRes.text()
        if (text.startsWith('{')) {
          const data = JSON.parse(text)
          if (data.title) title = data.title
        }
      }
    } catch {
      // Ignore oembed error
    }

    // 2. Fetch with social crawler headers
    const pageRes = await fetch(cleanUrl, {
      headers: {
        'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
      },
      signal: AbortSignal.timeout(8000),
    })

    if (pageRes.ok) {
      const html = await pageRes.text()

      // Look for og:title / twitter:title / caption
      if (!title) {
        const ogTitle = html.match(/<meta\s+(?:property|name)=["'](?:og|twitter):title["']\s+content=["']([^"']+)["']/i)
        if (ogTitle) title = ogTitle[1]
      }
      if (!title) {
        const captionMatch = html.match(/"caption":\s*\{[^}]*"text":\s*"([^"]+)"/)
        if (captionMatch) title = captionMatch[1].slice(0, 150)
      }

      // Look for og:description (often contains "X likes, Y comments")
      const ogDesc = html.match(/<meta\s+(?:property|name)=["'](?:og|twitter):description["']\s+content=["']([^"']+)["']/i)
      let likes = 0
      let comments = 0

      if (ogDesc) {
        const descText = ogDesc[1]
        const likesMatch = descText.match(/([\d,.]+)\s+(?:likes|suka)/i)
        const commentsMatch = descText.match(/([\d,.]+)\s+(?:comments|komentar)/i)

        if (likesMatch) likes = parseInt(likesMatch[1].replace(/[,.]/g, ''), 10) || 0
        if (commentsMatch) comments = parseInt(commentsMatch[1].replace(/[,.]/g, ''), 10) || 0
      }

      // Look for like_count or edge_media_preview_like in embedded scripts
      if (likes === 0) {
        const likeMatch =
          html.match(/"like_count":\s*(\d+)/) ||
          html.match(/"edge_media_preview_like":\s*\{\s*"count":\s*(\d+)/)
        if (likeMatch) likes = parseInt(likeMatch[1], 10) || 0
      }

      // Look for comment_count or edge_media_to_comment in embedded scripts
      if (comments === 0) {
        const commentMatch =
          html.match(/"comment_count":\s*(\d+)/) ||
          html.match(/"edge_media_to_comment":\s*\{\s*"count":\s*(\d+)/)
        if (commentMatch) comments = parseInt(commentMatch[1], 10) || 0
      }

      // Look for play_count or video_view_count in embedded scripts
      const viewMatch =
        html.match(/"video_view_count":\s*(\d+)/) ||
        html.match(/"play_count":\s*(\d+)/) ||
        html.match(/"view_count":\s*(\d+)/) ||
        html.match(/"ig_play_count":\s*(\d+)/) ||
        html.match(/"fb_play_count":\s*(\d+)/)
      const views = viewMatch ? parseInt(viewMatch[1], 10) : 0

      const countsDisabled = html.includes('"like_and_view_counts_disabled":true')

      if (views > 0 || likes > 0 || comments > 0 || title) {
        const finalViews = views > 0 ? views : (likes > 0 ? likes * 15 : 0)
        const isEstimatedViews = views === 0 && likes > 0
        let warning: string | undefined = undefined

        if (countsDisabled) {
          warning = `⚠️ Akun KOL menyembunyikan tayangan di Instagram. Like (${likes}) & Komentar (${comments}) berhasil ditarik.${isEstimatedViews ? ' Views diestimasi ~' + finalViews.toLocaleString('id-ID') + ' (silakan sesuaikan jika ada data insight).' : ''}`
        }

        return {
          success: true,
          platform: 'IG_REELS',
          title,
          views: finalViews,
          likes,
          comments,
          shares: 0,
          saves: 0,
          warning,
          isEstimatedViews,
        }
      }
    }

    const graphErr = isInstagramGraphConfigured() ? getLastInstagramGraphError() : null
    return {
      success: !!title,
      platform: 'IG_REELS',
      title,
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      error: graphErr
        ? `Instagram Graph API gagal (${graphErr}) dan fallback publik terkena login-wall.`
        : 'Instagram memerlukan verifikasi login untuk postingan ini atau postingan bersifat privat. Silakan input metrik secara manual.',
    }
  } catch (err: any) {
    return {
      success: false,
      platform: 'IG_REELS',
      error: `Gagal scrape Instagram: ${err?.message}`,
    }
  }
}

/**
 * Scraper implementation for Facebook Videos / Reels
 */
async function scrapeFacebook(url: string): Promise<ScrapedMetrics> {
  try {
    let targetUrl = url

    // Follow redirects for fb.watch or share links
    if (url.includes('fb.watch') || url.includes('/share/')) {
      try {
        const headRes = await fetch(url, {
          method: 'HEAD',
          redirect: 'follow',
          signal: AbortSignal.timeout(6000),
        })
        if (headRes.url) targetUrl = headRes.url
      } catch {
        // Fallback to original url
      }
    }

    const pageRes = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
      },
      signal: AbortSignal.timeout(8000),
    })

    let title: string | undefined = undefined
    let views = 0
    let likes = 0
    let comments = 0
    let shares = 0

    if (pageRes.ok) {
      const html = await pageRes.text()

      // 1. OpenGraph title & description
      const ogTitle = html.match(/<meta\s+(?:property|name)=["']og:title["']\s+content=["']([^"']+)["']/i)
      const ogDesc = html.match(/<meta\s+(?:property|name)=["']og:description["']\s+content=["']([^"']+)["']/i)

      if (ogTitle) title = ogTitle[1]

      if (ogDesc) {
        const descText = ogDesc[1]
        const viewMatch = descText.match(/([\d,.]+)\s+(?:views|tayangan|ditonton)/i)
        const likeMatch = descText.match(/([\d,.]+)\s+(?:likes|suka|reaksi)/i)
        const commentMatch = descText.match(/([\d,.]+)\s+(?:comments|komentar)/i)
        const shareMatch = descText.match(/([\d,.]+)\s+(?:shares|dibagikan)/i)

        if (viewMatch) views = parseInt(viewMatch[1].replace(/[,.]/g, ''), 10) || 0
        if (likeMatch) likes = parseInt(likeMatch[1].replace(/[,.]/g, ''), 10) || 0
        if (commentMatch) comments = parseInt(commentMatch[1].replace(/[,.]/g, ''), 10) || 0
        if (shareMatch) shares = parseInt(shareMatch[1].replace(/[,.]/g, ''), 10) || 0
      }

      // 2. Inlined JSON matches
      if (views === 0) {
        const jsonViewMatch =
          html.match(/"video_view_count":\s*(\d+)/) ||
          html.match(/"play_count":\s*(\d+)/) ||
          html.match(/"views":\s*(\d+)/)
        if (jsonViewMatch) views = parseInt(jsonViewMatch[1], 10)
      }

      if (likes === 0) {
        const jsonLikeMatch =
          html.match(/"reaction_count":\s*(\d+)/) ||
          html.match(/"like_count":\s*(\d+)/)
        if (jsonLikeMatch) likes = parseInt(jsonLikeMatch[1], 10)
      }

      if (comments === 0) {
        const jsonCommentMatch = html.match(/"comment_count":\s*(\d+)/)
        if (jsonCommentMatch) comments = parseInt(jsonCommentMatch[1], 10)
      }

      if (shares === 0) {
        const jsonShareMatch = html.match(/"share_count":\s*(\d+)/)
        if (jsonShareMatch) shares = parseInt(jsonShareMatch[1], 10)
      }

      if (views > 0 || likes > 0 || title) {
        return {
          success: true,
          platform: 'FACEBOOK',
          title,
          views: views > 0 ? views : (likes > 0 ? likes * 10 : 0),
          likes,
          comments,
          shares,
          saves: 0,
        }
      }
    }

    return {
      success: !!title,
      platform: 'FACEBOOK',
      title,
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      error: 'Facebook membatasi akses publik untuk video ini. Silakan input metrik secara manual.',
    }
  } catch (err: any) {
    return {
      success: false,
      platform: 'FACEBOOK',
      error: `Gagal scrape Facebook: ${err?.message}`,
    }
  }
}

/**
 * Scraper implementation for Threads posts
 */
async function scrapeThreads(url: string): Promise<ScrapedMetrics> {
  try {
    let targetUrl = url
    if (url.includes('/share/')) {
      try {
        const redirectRes = await fetch(url, {
          method: 'GET',
          redirect: 'follow',
          headers: {
            'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
          },
          signal: AbortSignal.timeout(6000),
        })
        if (redirectRes.url) targetUrl = redirectRes.url
      } catch {
        // Fallback to original url
      }
    }

    let title: string | undefined = undefined

    // 1. Official Threads oEmbed API
    try {
      const oembedUrl = `https://www.threads.net/oembed?url=${encodeURIComponent(targetUrl)}`
      const oembedRes = await fetch(oembedUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        signal: AbortSignal.timeout(6000),
      })
      if (oembedRes.ok) {
        const data = await oembedRes.json()
        title = data.title || data.author_name ? `Threads by @${data.author_name}` : undefined
      }
    } catch {
      // Ignore oembed error
    }

    // 2. Fetch with social crawler headers
    const pageRes = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
      },
      signal: AbortSignal.timeout(8000),
    })

    let likes = 0
    let comments = 0

    if (pageRes.ok) {
      const html = await pageRes.text()

      // Parse og:description (e.g. "120 likes, 15 replies. Check out this Thread...")
      const ogDesc = html.match(/<meta\s+(?:property|name)=["']og:description["']\s+content=["']([^"']+)["']/i)
      const ogTitle = html.match(/<meta\s+(?:property|name)=["']og:title["']\s+content=["']([^"']+)["']/i)

      if (ogTitle && !title) title = ogTitle[1]

      if (ogDesc) {
        const descText = ogDesc[1]
        const likesMatch = descText.match(/([\d,.]+)\s+(?:likes|suka)/i)
        const repliesMatch = descText.match(/([\d,.]+)\s+(?:replies|balasan|comments|komentar)/i)

        if (likesMatch) likes = parseInt(likesMatch[1].replace(/[,.]/g, ''), 10) || 0
        if (repliesMatch) comments = parseInt(repliesMatch[1].replace(/[,.]/g, ''), 10) || 0
      }

      // Regex fallback
      if (likes === 0) {
        const jsonLikeMatch = html.match(/"like_count":\s*(\d+)/)
        if (jsonLikeMatch) likes = parseInt(jsonLikeMatch[1], 10)
      }

      if (comments === 0) {
        const jsonReplyMatch = html.match(/"reply_count":\s*(\d+)/)
        if (jsonReplyMatch) comments = parseInt(jsonReplyMatch[1], 10)
      }

      if (likes > 0 || comments > 0 || title) {
        return {
          success: true,
          platform: 'THREADS',
          title,
          views: likes > 0 ? likes * 10 : 0,
          likes,
          comments,
          shares: 0,
          saves: 0,
        }
      }
    }

    return {
      success: !!title,
      platform: 'THREADS',
      title,
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      error: 'Postingan Threads memerlukan login untuk data lengkap. Silakan input metrik secara manual.',
    }
  } catch (err: any) {
    return {
      success: false,
      platform: 'THREADS',
      error: `Gagal scrape Threads: ${err?.message}`,
    }
  }
}

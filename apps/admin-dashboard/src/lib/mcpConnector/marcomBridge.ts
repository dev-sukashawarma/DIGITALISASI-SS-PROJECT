import type { HasilAlat } from '@/lib/hermes/mcp'
import type { AlatConnector } from './protocol'

const CACHE_TTL_MS = 5 * 60 * 1000 // 5 menit
const NEGATIVE_CACHE_TTL_MS = 60 * 1000 // 60 detik backoff bila Marcom gagal/timeout
const REQUEST_TIMEOUT_MS = 10_000
const MIN_KEY_LEN = 24
const DEFAULT_MARCOM_MCP_URL = 'https://marcom.sukashawarma.com/api/hermes/mcp'

interface DefinisiAlatMarcomRemote {
  name: string
  description?: string
  inputSchema?: Record<string, unknown>
}

interface CacheMarcom {
  url: string
  fetchedAt: number
  isError: boolean
  tools: DefinisiAlatMarcomRemote[]
}

let cacheDaftarAlat: CacheMarcom | null = null
let inFlightFetch: Promise<DefinisiAlatMarcomRemote[]> | null = null

export function resetCacheMarcomBridge(): void {
  cacheDaftarAlat = null
  inFlightFetch = null
}

export function konfigurasiMarcomBridge(
  env: Record<string, string | undefined> = process.env,
): { url: string; apiKey: string } | null {
  const apiKey = env.HERMES_MARCOM_API_KEY?.trim()
  if (!apiKey || apiKey.length < MIN_KEY_LEN) return null
  const url = env.MARCOM_MCP_URL?.trim() || DEFAULT_MARCOM_MCP_URL
  return { url, apiKey }
}

async function kirimJsonRpcMarcom(
  config: { url: string; apiKey: string },
  payload: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<any> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetchImpl(config.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    })
    if (!res.ok) {
      let bodyCuplikan = ''
      try {
        bodyCuplikan = (await res.text()).slice(0, 180)
      } catch {
        // ignore
      }
      throw new Error(`HTTP ${res.status} dari Marcom MCP${bodyCuplikan ? `: ${bodyCuplikan}` : ''}`)
    }
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Mengambil daftar alat dari server MCP apps/marcom dan membungkusnya menjadi
 * `AlatConnector` ber-domain `'marcom'`.
 *
 * Fail-soft + negative cache 60 detik + singleflight deduplication:
 * bila Marcom sedang lambat/down, tidak pernah memblokir request berikutnya
 * selama jendela backoff dan 7 domain Supabase tetap berjalan normal.
 */
export async function bangunAlatMarcomBridge(
  options?: {
    env?: Record<string, string | undefined>
    fetchImpl?: typeof fetch
    sekarangMs?: number
  },
): Promise<AlatConnector[]> {
  const config = konfigurasiMarcomBridge(options?.env)
  if (!config) return []

  const now = options?.sekarangMs ?? Date.now()
  const fetchImpl = options?.fetchImpl ?? fetch

  let daftarRemote: DefinisiAlatMarcomRemote[] = []
  const cacheTtl = cacheDaftarAlat?.isError ? NEGATIVE_CACHE_TTL_MS : CACHE_TTL_MS

  if (cacheDaftarAlat && cacheDaftarAlat.url === config.url && now - cacheDaftarAlat.fetchedAt < cacheTtl) {
    daftarRemote = cacheDaftarAlat.tools
  } else if (inFlightFetch) {
    daftarRemote = await inFlightFetch
  } else {
    const staleTools = cacheDaftarAlat?.url === config.url ? cacheDaftarAlat.tools : []
    inFlightFetch = (async () => {
      try {
        const resp = await kirimJsonRpcMarcom(
          config,
          { jsonrpc: '2.0', id: 'bridge-list', method: 'tools/list', params: {} },
          fetchImpl,
        )
        if (resp?.error) {
          console.error('[mcp-connector] Marcom tools/list RPC error:', resp.error.message ?? resp.error)
          cacheDaftarAlat = { url: config.url, fetchedAt: now, isError: true, tools: staleTools }
          return staleTools
        }
        const tools = resp?.result?.tools
        if (Array.isArray(tools)) {
          const valid = tools.filter(
            (t: unknown): t is DefinisiAlatMarcomRemote =>
              !!t && typeof t === 'object' && typeof (t as any).name === 'string',
          )
          cacheDaftarAlat = { url: config.url, fetchedAt: now, isError: false, tools: valid }
          return valid
        }
        console.error('[mcp-connector] Marcom tools/list tidak mengembalikan array tools')
        cacheDaftarAlat = { url: config.url, fetchedAt: now, isError: true, tools: staleTools }
        return staleTools
      } catch (e) {
        console.error('[mcp-connector] gagal mengambil daftar alat Marcom:', e instanceof Error ? e.message : String(e))
        cacheDaftarAlat = { url: config.url, fetchedAt: now, isError: true, tools: staleTools }
        return staleTools
      }
    })()

    try {
      daftarRemote = await inFlightFetch
    } finally {
      inFlightFetch = null
    }
  }

  return daftarRemote.map((remote): AlatConnector => {
    const namaLokal = remote.name.startsWith('marcom_') ? remote.name : `marcom_${remote.name}`
    return {
      nama: namaLokal,
      domain: 'marcom',
      deskripsi: remote.description || `Alat Marcom: ${remote.name}`,
      skemaInput: remote.inputSchema ?? { type: 'object', properties: {} },
      async jalankan(args: unknown): Promise<HasilAlat> {
        try {
          const resp = await kirimJsonRpcMarcom(
            config,
            {
              jsonrpc: '2.0',
              id: `bridge-call-${Date.now()}`,
              method: 'tools/call',
              params: {
                name: remote.name,
                arguments: args && typeof args === 'object' && !Array.isArray(args) ? args : {},
              },
            },
            fetchImpl,
          )

          if (resp?.error) {
            return { ok: false, pesan: `Data Marcom tidak tersedia: ${resp.error.message ?? 'galat RPC'}` }
          }
          const result = resp?.result
          if (!result) {
            return { ok: false, pesan: 'Data Marcom tidak tersedia: respons kosong' }
          }
          if (result.isError) {
            const rawPesan = String(result.content?.[0]?.text ?? 'Data Marcom tidak tersedia')
            // Cegah kebocoran stack/validasi Prisma mentah ke klien eksternal
            const pesanAman = /PrismaClient|Invalid `prisma\./i.test(rawPesan)
              ? 'Data Marcom tidak tersedia: argumen tidak sesuai format (periksa tanggal/angka yang dikirim)'
              : rawPesan
            return { ok: false, pesan: pesanAman }
          }
          if (result.structuredContent !== undefined) {
            if (result.structuredContent && typeof result.structuredContent === 'object' && !Array.isArray(result.structuredContent)) {
              return { ok: true, data: result.structuredContent as Record<string, unknown> }
            }
            return { ok: true, data: { hasil: result.structuredContent } }
          }
          const teks = result.content?.[0]?.text
          if (typeof teks === 'string') {
            try {
              const parsed = JSON.parse(teks)
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                return { ok: true, data: parsed as Record<string, unknown> }
              }
              return { ok: true, data: { hasil: parsed } }
            } catch {
              return { ok: true, data: { hasil: teks } }
            }
          }
          return { ok: true, data: { status: 'ok' } }
        } catch (e) {
          console.error(`[mcp-connector] bridge call ${remote.name} gagal:`, e instanceof Error ? e.message : String(e))
          return {
            ok: false,
            pesan: 'Data Marcom sementara tidak dapat dijangkau. Coba beberapa saat lagi.',
          }
        }
      },
    }
  })
}

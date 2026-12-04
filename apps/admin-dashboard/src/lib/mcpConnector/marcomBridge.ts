import type { HasilAlat } from '@/lib/hermes/mcp'
import type { AlatConnector } from './protocol'

const CACHE_TTL_MS = 5 * 60 * 1000 // 5 menit
const REQUEST_TIMEOUT_MS = 15_000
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
  tools: DefinisiAlatMarcomRemote[]
}

let cacheDaftarAlat: CacheMarcom | null = null

export function resetCacheMarcomBridge(): void {
  cacheDaftarAlat = null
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
      throw new Error(`HTTP ${res.status} dari Marcom MCP`)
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
 * Fail-soft: bila env Marcom belum dikonfigurasi atau server Marcom sedang
 * tidak dapat dijangkau, mengembalikan array kosong agar 7 domain Supabase tetap normal.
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
  if (cacheDaftarAlat && cacheDaftarAlat.url === config.url && now - cacheDaftarAlat.fetchedAt < CACHE_TTL_MS) {
    daftarRemote = cacheDaftarAlat.tools
  } else {
    try {
      const resp = await kirimJsonRpcMarcom(
        config,
        { jsonrpc: '2.0', id: 'bridge-list', method: 'tools/list', params: {} },
        fetchImpl,
      )
      const tools = resp?.result?.tools
      if (Array.isArray(tools)) {
        daftarRemote = tools.filter(
          (t: unknown): t is DefinisiAlatMarcomRemote =>
            !!t && typeof t === 'object' && typeof (t as any).name === 'string',
        )
        cacheDaftarAlat = { url: config.url, fetchedAt: now, tools: daftarRemote }
      }
    } catch (e) {
      console.error('[mcp-connector] gagal mengambil daftar alat Marcom:', e instanceof Error ? e.message : String(e))
      // Gunakan stale cache bila tersedia, kalau tidak kembalikan kosong.
      daftarRemote = cacheDaftarAlat?.url === config.url ? cacheDaftarAlat.tools : []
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
                arguments: args && typeof args === 'object' ? args : {},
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
            const pesan = result.content?.[0]?.text ?? 'Data Marcom tidak tersedia'
            return { ok: false, pesan }
          }
          if (result.structuredContent && typeof result.structuredContent === 'object') {
            return { ok: true, data: result.structuredContent as Record<string, unknown> }
          }
          const teks = result.content?.[0]?.text
          if (typeof teks === 'string') {
            try {
              const parsed = JSON.parse(teks)
              if (parsed && typeof parsed === 'object') {
                return { ok: true, data: parsed as Record<string, unknown> }
              }
            } catch {
              return { ok: true, data: { hasil: teks } }
            }
          }
          return { ok: true, data: { status: 'ok' } }
        } catch (e) {
          return {
            ok: false,
            pesan: `Data Marcom tidak tersedia: ${e instanceof Error ? e.message : String(e)}`,
          }
        }
      },
    }
  })
}

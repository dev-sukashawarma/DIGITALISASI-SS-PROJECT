import { type AlatMcp, type HasilAlat, type JawabanRpc } from '@/lib/hermes/mcp'
import { adalahScopeMcp, type McpScope } from './scope'

/** Versi protokol MCP yang didukung connector (terbaru dulu). */
export const VERSI_PROTOKOL_CONNECTOR = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const

export interface AlatConnector {
  nama: string
  domain: McpScope
  deskripsi: string
  skemaInput: Record<string, unknown>
  jalankan(args: unknown): Promise<HasilAlat>
}

export interface KonteksConnectorMcp {
  scope: McpScope[]
  alat: AlatConnector[]
}

export type LogPanggilanConnector = {
  method: string
  alat: string | null
  status: 'ok' | 'galat' | 'ditolak'
  alasan?: string
}

const INSTRUKSI_CONNECTOR =
  'Suka Shawarma Operational MCP (baca saja / read-only). ' +
  'Setiap angka, nama outlet, stok, absensi, keuangan, ulasan, atau data marcom WAJIB berasal dari hasil pemanggilan alat; ' +
  'bila alat gagal atau data kosong, sampaikan "data tidak tersedia" beserta alasannya. Jangan memperkirakan angka sendiri.'

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const

// Pola PII untuk redaksi runtime pada kolom teks bebas non-hr_rinci (nomor HP, NIK 16 digit, email).
const RE_PHONE_ID = /(\+62|62|0)8\d{8,12}\b/g
const RE_NIK_16 = /\b\d{16}\b/g
const RE_EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g

function redaksiTeksPii(teks: string): string {
  return teks
    .replace(RE_EMAIL, '[email-disensor]')
    .replace(RE_NIK_16, '[nik-disensor]')
    .replace(RE_PHONE_ID, '[telp-disensor]')
}

/** Menyensor PII (no HP, NIK 16 digit, email) di nilai string bebas hasil alat secara rekursif. */
export function redaksiOutputPii<T>(val: T): T {
  if (typeof val === 'string') return redaksiTeksPii(val) as unknown as T
  if (Array.isArray(val)) return val.map((item) => redaksiOutputPii(item)) as unknown as T
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = redaksiOutputPii(v)
    }
    return out as T
  }
  return val
}

const galat = (id: JawabanRpc['id'], code: number, message: string): JawabanRpc => ({
  jsonrpc: '2.0',
  id,
  error: { code, message },
})

/** Konversi AlatMcp internal Hermes menjadi AlatConnector (hanya domain yang terdaftar di MCP_SCOPES). */
export function adaptasiAlatHermes(daftar: AlatMcp[]): AlatConnector[] {
  const hasil: AlatConnector[] = []
  for (const a of daftar) {
    if (!adalahScopeMcp(a.domain)) continue
    hasil.push({
      nama: a.nama,
      domain: a.domain,
      deskripsi: a.deskripsi,
      skemaInput: a.skemaInput,
      jalankan: a.jalankan,
    })
  }
  return hasil
}

/**
 * Handler MCP Streamable HTTP (JSON-RPC 2.0) untuk ChatGPT & Claude Connectors.
 * - Mendukung protokol hingga `2025-11-25` + annotations `readOnlyHint: true`.
 * - Menyaring alat secara ketat berdasarkan scope OAuth user yang aktif.
 * - Menyensor PII pada keluaran teks bebas dan memastikan `structuredContent` selalu objek (bukan array).
 */
export async function tanganiPesanConnector(
  pesan: unknown,
  k: KonteksConnectorMcp,
): Promise<{ jawaban: JawabanRpc | null; log?: LogPanggilanConnector }> {
  if (Array.isArray(pesan)) {
    return {
      jawaban: galat(null, -32600, 'Batch tidak didukung'),
      log: { method: 'batch', alat: null, status: 'ditolak', alasan: 'Batch JSON-RPC tidak didukung' },
    }
  }
  if (!pesan || typeof pesan !== 'object') {
    return {
      jawaban: galat(null, -32600, 'Invalid Request'),
      log: { method: 'invalid', alat: null, status: 'ditolak', alasan: 'Payload bukan objek JSON-RPC' },
    }
  }

  const p = pesan as { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: any }
  const adaId = Object.prototype.hasOwnProperty.call(p, 'id')
  const id = typeof p.id === 'string' || typeof p.id === 'number' ? p.id : null

  if (p.jsonrpc !== '2.0' || typeof p.method !== 'string') {
    return {
      jawaban: galat(id, -32600, 'Invalid Request'),
      log: { method: 'invalid', alat: null, status: 'ditolak', alasan: 'jsonrpc atau method tidak valid' },
    }
  }

  // Notifikasi JSON-RPC: tanpa `id`, ATAU `id: null` untuk method `notifications/*` -> HTTP 202 tanpa body.
  if (!adaId || (p.id === null && p.method.startsWith('notifications/'))) {
    return { jawaban: null }
  }

  const terlihat = k.alat.filter((a) => k.scope.includes(a.domain))

  switch (p.method) {
    case 'initialize': {
      const diminta = p.params?.protocolVersion
      const versi = (VERSI_PROTOKOL_CONNECTOR as readonly string[]).includes(diminta)
        ? diminta
        : VERSI_PROTOKOL_CONNECTOR[0]
      return {
        jawaban: {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: versi,
            capabilities: {
              tools: { listChanged: false },
            },
            serverInfo: {
              name: 'suka-shawarma-mcp',
              title: 'Suka Shawarma Operational MCP',
              version: '1.1.0',
            },
            instructions: INSTRUKSI_CONNECTOR,
          },
        },
        log: { method: 'initialize', alat: null, status: 'ok' },
      }
    }

    case 'ping':
      return { jawaban: { jsonrpc: '2.0', id, result: {} } }

    case 'prompts/list':
      return { jawaban: { jsonrpc: '2.0', id, result: { prompts: [] } } }

    case 'resources/list':
      return { jawaban: { jsonrpc: '2.0', id, result: { resources: [] } } }

    case 'tools/list':
      return {
        jawaban: {
          jsonrpc: '2.0',
          id,
          result: {
            tools: terlihat.map((a) => ({
              name: a.nama,
              description: a.deskripsi,
              inputSchema: a.skemaInput,
              annotations: {
                ...READ_ONLY_ANNOTATIONS,
                title: a.nama,
              },
            })),
          },
        },
      }

    case 'tools/call': {
      const nama = typeof p.params?.name === 'string' ? p.params.name : ''
      const a = terlihat.find((x) => x.nama === nama)
      if (!a) {
        return {
          jawaban: galat(id, -32602, `Alat tidak dikenal: ${nama}`),
          log: {
            method: 'tools/call',
            alat: nama || '(kosong)',
            status: 'ditolak',
            alasan: 'di luar scope atau tak dikenal',
          },
        }
      }

      let hasil: HasilAlat
      try {
        hasil = await a.jalankan(p.params?.arguments ?? {})
      } catch (e) {
        hasil = {
          ok: false,
          pesan: `Data tidak tersedia: ${e instanceof Error ? e.message : String(e)}`,
        }
      }

      if (!hasil.ok) {
        return {
          jawaban: {
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: hasil.pesan }],
              isError: true,
            },
          },
          log: { method: 'tools/call', alat: nama, status: 'galat', alasan: hasil.pesan },
        }
      }

      const rawObj: Record<string, unknown> =
        hasil.data && typeof hasil.data === 'object' && !Array.isArray(hasil.data)
          ? hasil.data
          : { hasil: hasil.data }
      const aman = redaksiOutputPii(rawObj)

      return {
        jawaban: {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(aman) }],
            structuredContent: aman,
            isError: false,
          },
        },
        log: { method: 'tools/call', alat: nama, status: 'ok' },
      }
    }

    default:
      return {
        jawaban: galat(id, -32601, `Method tidak dikenal: ${p.method}`),
        log: { method: p.method, alat: null, status: 'ditolak', alasan: `Method tidak dikenal: ${p.method}` },
      }
  }
}

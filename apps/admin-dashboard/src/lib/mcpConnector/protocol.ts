import { VERSI_PROTOKOL, type AlatMcp, type HasilAlat, type JawabanRpc } from '@/lib/hermes/mcp'
import type { McpScope } from './scope'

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

const galat = (id: JawabanRpc['id'], code: number, message: string): JawabanRpc => ({
  jsonrpc: '2.0',
  id,
  error: { code, message },
})

/** Konversi AlatMcp internal Hermes menjadi AlatConnector yang mendukung scope Marcom. */
export function adaptasiAlatHermes(daftar: AlatMcp[]): AlatConnector[] {
  return daftar.map((a) => ({
    nama: a.nama,
    domain: a.domain as McpScope,
    deskripsi: a.deskripsi,
    skemaInput: a.skemaInput,
    jalankan: a.jalankan,
  }))
}

/**
 * Handler MCP Streamable HTTP (JSON-RPC 2.0) untuk ChatGPT & Claude Connectors.
 * - Menyertakan `annotations` read-only agar ChatGPT/Claude mengenal seluruh alat sebagai aman (baca saja).
 * - Menyaring alat secara ketat berdasarkan scope OAuth user yang aktif.
 * - Tidak pernah membocorkan keberadaan alat di luar scope.
 */
export async function tanganiPesanConnector(
  pesan: unknown,
  k: KonteksConnectorMcp,
): Promise<{ jawaban: JawabanRpc | null; log?: LogPanggilanConnector }> {
  if (Array.isArray(pesan)) {
    return { jawaban: galat(null, -32600, 'Batch tidak didukung') }
  }
  if (!pesan || typeof pesan !== 'object') {
    return { jawaban: galat(null, -32600, 'Invalid Request') }
  }

  const p = pesan as { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: any }
  const adaId = Object.prototype.hasOwnProperty.call(p, 'id')
  const id = typeof p.id === 'string' || typeof p.id === 'number' ? p.id : null

  if (p.jsonrpc !== '2.0' || typeof p.method !== 'string') {
    return { jawaban: galat(id, -32600, 'Invalid Request') }
  }
  // Notifikasi JSON-RPC (mis. notifications/initialized) tanpa id -> HTTP 202 tanpa body.
  if (!adaId) {
    return { jawaban: null }
  }

  const terlihat = k.alat.filter((a) => k.scope.includes(a.domain))

  switch (p.method) {
    case 'initialize': {
      const diminta = p.params?.protocolVersion
      const versi = (VERSI_PROTOKOL as readonly string[]).includes(diminta) ? diminta : VERSI_PROTOKOL[0]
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
              version: '1.0.0',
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

      return {
        jawaban: {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(hasil.data) }],
            structuredContent: hasil.data,
            isError: false,
          },
        },
        log: { method: 'tools/call', alat: nama, status: 'ok' },
      }
    }

    default:
      return { jawaban: galat(id, -32601, `Method tidak dikenal: ${p.method}`) }
  }
}

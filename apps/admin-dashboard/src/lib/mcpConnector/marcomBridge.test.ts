import { bangunAlatMarcomBridge, konfigurasiMarcomBridge, resetCacheMarcomBridge } from './marcomBridge'

describe('marcomBridge', () => {
  beforeEach(() => {
    resetCacheMarcomBridge()
  })

  it('mengembalikan kosong (fail-soft) bila HERMES_MARCOM_API_KEY belum diset atau terlalu pendek', async () => {
    expect(konfigurasiMarcomBridge({})).toBeNull()
    expect(konfigurasiMarcomBridge({ HERMES_MARCOM_API_KEY: 'pendek' })).toBeNull()
    const alat = await bangunAlatMarcomBridge({ env: {} })
    expect(alat).toEqual([])
  })

  it('mengambil daftar alat Marcom, menambahkan prefix marcom_, dan meneruskan tools/call', async () => {
    const fetchMock = vi.fn(async (_url: any, init: any) => {
      const body = JSON.parse(String(init.body))
      if (body.method === 'tools/list') {
        return new Response(
          JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: {
              tools: [
                { name: 'ringkasan_kampanye', description: 'Ringkasan kampanye', inputSchema: { type: 'object' } },
                { name: 'marcom_konten', description: 'Konten marcom', inputSchema: { type: 'object' } },
              ],
            },
          }),
          { status: 200 },
        )
      }
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: {
            content: [{ type: 'text', text: '{"total":12}' }],
            structuredContent: { total: 12 },
            isError: false,
          },
        }),
        { status: 200 },
      )
    })

    const env = {
      MARCOM_MCP_URL: 'https://marcom.sukashawarma.com/api/hermes/mcp',
      HERMES_MARCOM_API_KEY: 'kunci-super-rahasia-minimal-24-karakter',
    }
    const alat = await bangunAlatMarcomBridge({ env, fetchImpl: fetchMock as any, sekarangMs: 1_000 })
    expect(alat.map((a) => a.nama)).toEqual(['marcom_ringkasan_kampanye', 'marcom_konten'])
    expect(alat.every((a) => a.domain === 'marcom')).toBe(true)

    const hasil = await alat[0].jalankan({ bulan: '2026-10' })
    expect(hasil).toEqual({ ok: true, data: { total: 12 } })

    // Panggilan kedua dalam jendela cache 5 menit tidak memanggil tools/list lagi
    await bangunAlatMarcomBridge({ env, fetchImpl: fetchMock as any, sekarangMs: 2_000 })
    const listCalls = fetchMock.mock.calls.filter((c) => JSON.parse(String((c[1] as any).body)).method === 'tools/list')
    expect(listCalls).toHaveLength(1)
  })

  it('fail-soft mengembalikan array kosong saat server Marcom gagal dijangkau', async () => {
    const fetchFail = vi.fn(async () => {
      throw new Error('ECONNREFUSED')
    })
    const env = {
      MARCOM_MCP_URL: 'https://marcom.sukashawarma.com/api/hermes/mcp',
      HERMES_MARCOM_API_KEY: 'kunci-super-rahasia-minimal-24-karakter',
    }
    const alat = await bangunAlatMarcomBridge({ env, fetchImpl: fetchFail as any })
    expect(alat).toEqual([])
  })
})

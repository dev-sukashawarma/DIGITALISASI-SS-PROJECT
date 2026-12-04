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

  it('mengambil daftar alat Marcom, menambahkan prefix marcom_, dan menyaring error Prisma', async () => {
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
      if (body.params?.name === 'marcom_konten') {
        return new Response(
          JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: {
              content: [{ type: 'text', text: 'Invalid `prisma.content.findMany()` invocation: PrismaClientValidationError' }],
              isError: true,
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
    expect(await alat[0].jalankan({ bulan: 10 })).toEqual({ ok: true, data: { total: 12 } })

    const errRes = await alat[1].jalankan({ dari: 'bad' })
    expect(errRes.ok).toBe(false)
    if (!errRes.ok) expect(errRes.pesan).not.toContain('PrismaClient')
  })

  it('menerapkan negative cache 60 detik saat server Marcom gagal dijangkau agar tidak menghambat request berikutnya', async () => {
    const fetchFail = vi.fn(async () => {
      throw new Error('ECONNREFUSED')
    })
    const env = {
      MARCOM_MCP_URL: 'https://marcom.sukashawarma.com/api/hermes/mcp',
      HERMES_MARCOM_API_KEY: 'kunci-super-rahasia-minimal-24-karakter',
    }
    expect(await bangunAlatMarcomBridge({ env, fetchImpl: fetchFail as any, sekarangMs: 10_000 })).toEqual([])
    // Dalam 60 detik backoff, tidak memanggil fetch lagi
    expect(await bangunAlatMarcomBridge({ env, fetchImpl: fetchFail as any, sekarangMs: 25_000 })).toEqual([])
    expect(fetchFail).toHaveBeenCalledTimes(1)
  })
})

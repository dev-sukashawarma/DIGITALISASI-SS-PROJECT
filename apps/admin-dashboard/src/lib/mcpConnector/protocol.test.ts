import { tanganiPesanConnector, type AlatConnector } from './protocol'

const buatAlat = (nama: string, domain: AlatConnector['domain'], data: Record<string, unknown> = { ok: 1 }): AlatConnector => ({
  nama,
  domain,
  deskripsi: `Deskripsi ${nama}`,
  skemaInput: { type: 'object', properties: {} },
  jalankan: vi.fn(async () => ({ ok: true as const, data })),
})

describe('mcpConnector protocol (Streamable HTTP)', () => {
  it('initialize mengembalikan serverInfo suka-shawarma-mcp dan versi protokol valid', async () => {
    const r = await tanganiPesanConnector(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
      { scope: ['penjualan'], alat: [] },
    )
    expect(r.jawaban?.result).toMatchObject({
      protocolVersion: '2025-06-18',
      serverInfo: { name: 'suka-shawarma-mcp', version: '1.0.0' },
      capabilities: { tools: { listChanged: false } },
    })
  })

  it('tools/list hanya mengembalikan alat sesuai scope dan menyertakan readOnlyHint annotations', async () => {
    const alat = [
      buatAlat('ringkasan_penjualan', 'penjualan'),
      buatAlat('marcom_kampanye', 'marcom'),
      buatAlat('slip_gaji', 'hr_rinci'),
    ]
    const r = await tanganiPesanConnector(
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      { scope: ['penjualan', 'marcom'], alat },
    )
    const tools = (r.jawaban?.result as any).tools
    expect(tools.map((t: any) => t.name)).toEqual(['ringkasan_penjualan', 'marcom_kampanye'])
    expect(tools[0].annotations).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    })
  })

  it('tools/call alat di luar scope ditolak tanpa mengeksekusi atau membocorkan keberadaan alat', async () => {
    const gaji = buatAlat('slip_gaji', 'hr_rinci')
    const r = await tanganiPesanConnector(
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'slip_gaji', arguments: {} } },
      { scope: ['penjualan'], alat: [gaji] },
    )
    expect(r.jawaban?.error).toEqual({ code: -32602, message: 'Alat tidak dikenal: slip_gaji' })
    expect(gaji.jalankan).not.toHaveBeenCalled()
    expect(r.log?.status).toBe('ditolak')
  })

  it('notifikasi tanpa id mengembalikan jawaban null (untuk HTTP 202)', async () => {
    const r = await tanganiPesanConnector(
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { scope: ['penjualan'], alat: [] },
    )
    expect(r.jawaban).toBeNull()
  })

  it('prompts/list dan resources/list mengembalikan daftar kosong yang ramah klien', async () => {
    const p = await tanganiPesanConnector({ jsonrpc: '2.0', id: 4, method: 'prompts/list' }, { scope: ['penjualan'], alat: [] })
    const res = await tanganiPesanConnector({ jsonrpc: '2.0', id: 5, method: 'resources/list' }, { scope: ['penjualan'], alat: [] })
    expect(p.jawaban?.result).toEqual({ prompts: [] })
    expect(res.jawaban?.result).toEqual({ resources: [] })
  })
})

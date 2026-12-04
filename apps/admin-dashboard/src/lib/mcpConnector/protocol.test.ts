import { tanganiPesanConnector, type AlatConnector } from './protocol'

const buatAlat = (nama: string, domain: AlatConnector['domain'], data: any = { ok: 1 }): AlatConnector => ({
  nama,
  domain,
  deskripsi: `Deskripsi ${nama}`,
  skemaInput: { type: 'object', properties: {} },
  jalankan: vi.fn(async () => ({ ok: true as const, data })),
})

describe('mcpConnector protocol (Streamable HTTP)', () => {
  it('initialize mendukung protokol 2025-11-25 dan 2025-06-18', async () => {
    const r = await tanganiPesanConnector(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } },
      { scope: ['penjualan'], alat: [] },
    )
    expect(r.jawaban?.result).toMatchObject({
      protocolVersion: '2025-11-25',
      serverInfo: { name: 'suka-shawarma-mcp' },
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

  it('tools/call menyensor PII (HP, NIK, email) di teks bebas & membungkus array structuredContent', async () => {
    const reviewAlat = buatAlat('review_negatif', 'review', {
      komentar: 'Hubungi 081234567890 atau budi@example.com NIK 3271012345678901',
    })
    const r1 = await tanganiPesanConnector(
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'review_negatif', arguments: {} } },
      { scope: ['review'], alat: [reviewAlat] },
    )
    const teks = (r1.jawaban?.result as any).content[0].text
    expect(teks).not.toContain('081234567890')
    expect(teks).not.toContain('budi@example.com')
    expect(teks).not.toContain('3271012345678901')

    const arrayAlat = buatAlat('marcom_arr', 'marcom', [1, 2, 3])
    const r2 = await tanganiPesanConnector(
      { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'marcom_arr', arguments: {} } },
      { scope: ['marcom'], alat: [arrayAlat] },
    )
    expect((r2.jawaban?.result as any).structuredContent).toEqual({ hasil: [1, 2, 3] })
  })

  it('tools/call alat di luar scope ditolak tanpa mengeksekusi atau membocorkan keberadaan alat', async () => {
    const gaji = buatAlat('slip_gaji', 'hr_rinci')
    const r = await tanganiPesanConnector(
      { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'slip_gaji', arguments: {} } },
      { scope: ['penjualan'], alat: [gaji] },
    )
    expect(r.jawaban?.error).toEqual({ code: -32602, message: 'Alat tidak dikenal: slip_gaji' })
    expect(gaji.jalankan).not.toHaveBeenCalled()
    expect(r.log?.status).toBe('ditolak')
  })

  it('notifikasi tanpa id maupun dengan id:null mengembalikan jawaban null (HTTP 202)', async () => {
    const r1 = await tanganiPesanConnector(
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { scope: ['penjualan'], alat: [] },
    )
    const r2 = await tanganiPesanConnector(
      { jsonrpc: '2.0', id: null, method: 'notifications/initialized' },
      { scope: ['penjualan'], alat: [] },
    )
    expect(r1.jawaban).toBeNull()
    expect(r2.jawaban).toBeNull()
  })
})

// @vitest-environment node
import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  buildMenuMaps,
  buildPenerapHpp,
  computeAnalytics,
  computeTableFooter,
  type OrderRow,
} from '@/lib/penjualan/posReport/compute'
import { alokasiProporsional, computeExportReport } from '@/lib/penjualan/posReport/ekspor'
import {
  susunWorkbookHistoriTransaksi,
  susunWorkbookLaporan,
} from '@/lib/penjualan/posReport/eksporExcel'
import {
  buildHistoriTransaksiExport,
  MAX_HISTORI_EXCEL_ROWS,
} from '@/lib/penjualan/posReport/eksporHistori'
import { susunPdfHistoriTransaksi } from '@/lib/penjualan/posReport/eksporHistoriPdf'
import { susunPdfLaporan } from '@/lib/penjualan/posReport/eksporPdf'
import { angka, persen, rasio, rupiah } from '@/lib/penjualan/posReport/eksporUi'

const outlets = [
  { id: 'out-int', name: 'SUKA SHAWARMA EMPANG', type: 'internal' },
  { id: 'out-mit', name: 'MITRA CIBINONG', type: 'mitra' },
]

const menus = [
  { id: 'm1', name: 'Original Ayam Jumbo', hpp_override: 13900, channel_hpp: {}, is_package: false, categories: { name: 'Shawarma' } },
  { id: 'm2', name: 'Original Sapi Jumbo', hpp_override: 17000, channel_hpp: {}, is_package: false, categories: { name: 'Shawarma' } },
  { id: 'm3', name: 'Original Sapi Reguler', hpp_override: 7894, channel_hpp: {}, is_package: false, categories: { name: 'Shawarma' } },
  { id: 'm4', name: 'Extra Keju', hpp_override: 3850, channel_hpp: {}, is_package: false, categories: { name: 'ADD-ON' } },
]

function makeMixedOrders(): { orders: OrderRow[]; settlements: any[] } {
  const orders: OrderRow[] = [
    // 1. POS Kasir dengan 3 item identik & diskon Rp 5.000 (pembagian 5000 / 3 = 1666.666...)
    {
      id: 'ord-pos-3way',
      order_number: 1,
      status: 'completed',
      payment_method: 'qris',
      total_amount: 25000,
      discount_amount: 5000,
      promo_subsidy: 0,
      created_at: '2026-11-28T04:00:00Z',
      outlet_id: 'out-int',
      channel: null,
      sales_source: 'pos_kasir',
      customer_name: 'Andi',
      cashier_name: 'Kasir A',
      order_items: [
        { id: 'i1', menu_item_id: 'm1', menu_item_name: 'Original Ayam Jumbo', quantity: 1, unit_price: 10000, subtotal: 10000 },
        { id: 'i2', menu_item_id: 'm2', menu_item_name: 'Original Sapi Jumbo', quantity: 1, unit_price: 10000, subtotal: 10000 },
        { id: 'i3', menu_item_id: 'm3', menu_item_name: 'Original Sapi Reguler', quantity: 1, unit_price: 10000, subtotal: 10000 },
      ],
    } as any,
    // 2. GoFood dengan promo kasir 12.000 tapi settlement promo_merchant = 7.000 (dibagi ke 3 item tak habis bagi)
    {
      id: 'ord-gf-1',
      order_number: 2,
      status: 'completed',
      payment_method: 'gofood',
      total_amount: 70000,
      discount_amount: 0,
      promo_subsidy: 12000,
      created_at: '2026-11-28T05:00:00Z',
      outlet_id: 'out-mit',
      channel: 'gofood',
      sales_source: 'gofood',
      customer_name: 'Budi',
      cashier_name: null,
      order_items: [
        { id: 'i4', menu_item_id: 'm1', menu_item_name: 'Original Ayam Jumbo', quantity: 1, unit_price: 23000, subtotal: 23000 },
        { id: 'i5', menu_item_id: 'm2', menu_item_name: 'Original Sapi Jumbo', quantity: 1, unit_price: 24000, subtotal: 24000 },
        { id: 'i6', menu_item_id: 'm3', menu_item_name: 'Original Sapi Reguler', quantity: 1, unit_price: 23000, subtotal: 23000 },
      ],
    } as any,
    // 3. TikTok Go dengan promo_subsidy kasir 15.000 (100% subsidi platform -> potongan merchant = 0!)
    {
      id: 'ord-ttgo-1',
      order_number: 3,
      status: 'completed',
      payment_method: 'qris',
      total_amount: 50000,
      discount_amount: 0,
      promo_subsidy: 15000,
      created_at: '2026-11-28T06:00:00Z',
      outlet_id: 'out-int',
      channel: 'tiktokgo',
      sales_source: 'tiktokgo',
      customer_name: 'Citra',
      cashier_name: 'Kasir A',
      order_items: [
        { id: 'i7', menu_item_id: 'm1', menu_item_name: 'Original Ayam Jumbo', quantity: 2, unit_price: 25000, subtotal: 50000 },
      ],
    } as any,
    // 4. BOGO Mitra dengan 1 porsi gratis
    {
      id: 'ord-bogo-1',
      order_number: 4,
      status: 'completed',
      payment_method: 'cash',
      total_amount: 32000,
      discount_amount: 0,
      promo_subsidy: 0,
      created_at: '2026-11-28T07:00:00Z',
      outlet_id: 'out-mit',
      channel: null,
      sales_source: 'pos_kasir',
      customer_name: 'Dedi',
      cashier_name: 'Kasir B',
      order_items: [
        { id: 'i8', menu_item_id: 'm3', menu_item_name: 'Original Sapi Reguler', quantity: 1, unit_price: 25000, subtotal: 25000 },
        { id: 'i9', menu_item_id: 'm4', menu_item_name: 'Extra Keju', quantity: 1, unit_price: 7000, subtotal: 7000 },
        { id: 'i10', menu_item_id: 'm3', menu_item_name: 'Original Sapi Reguler', quantity: 1, unit_price: 0, subtotal: 0, is_promo_reward: true, promo_name: 'BOGO Sapi' },
      ],
    } as any,
    // 5. Order tanpa item tetap masuk omzet
    {
      id: 'ord-no-item',
      order_number: 5,
      status: 'completed',
      payment_method: 'cash',
      total_amount: 15000,
      discount_amount: 0,
      promo_subsidy: 0,
      created_at: '2026-11-28T08:00:00Z',
      outlet_id: 'out-int',
      channel: null,
      sales_source: 'pos_kasir',
      customer_name: 'Eka',
      cashier_name: null,
      order_items: [],
    } as any,
    // 6. Order dibatalkan
    {
      id: 'ord-cancel',
      order_number: 6,
      status: 'cancelled',
      payment_method: 'cash',
      total_amount: 25000,
      discount_amount: 0,
      promo_subsidy: 0,
      created_at: '2026-11-28T08:30:00Z',
      outlet_id: 'out-int',
      channel: null,
      sales_source: 'pos_kasir',
      customer_name: 'Batal',
      cashier_name: null,
      order_items: [
        { id: 'i11', menu_item_id: 'm1', menu_item_name: 'Original Ayam Jumbo', quantity: 1, unit_price: 25000, subtotal: 25000 },
      ],
    } as any,
  ]

  const settlements = [
    {
      id: 'st-1',
      outlet_id: 'out-mit',
      platform: 'gofood',
      tanggal: '2026-11-28',
      omzet_kotor: 70000,
      promo_merchant: 7000,
      commission: 14000,
    },
  ]

  return { orders, settlements }
}

const sum = (xs: readonly any[], f: (x: any) => number) => xs.reduce((s, x) => s + f(x), 0)

describe('Paritas angka 100% antara Ekspor PDF dan Ekspor Excel', () => {
  it('alokasiProporsional membagi bilangan tanpa sisa pembulatan (0 selisih)', () => {
    const a = alokasiProporsional(5000, [1 / 3, 1 / 3, 1 / 3])
    expect(a).toEqual([1667, 1667, 1666])
    expect(a.reduce((s, x) => s + x, 0)).toBe(5000)

    const b = alokasiProporsional(7000, [23 / 70, 24 / 70, 23 / 70])
    expect(b.every(Number.isInteger)).toBe(true)
    expect(b.reduce((s, x) => s + x, 0)).toBe(7000)
  })

  it('Laporan Utama: seluruh sheet Excel dan seluruh tabel PDF berjumlah PERSIS SAMA (0 rupiah selisih)', () => {
    const { orders, settlements } = makeMixedOrders()
    const penerapHpp = buildPenerapHpp(menus, [])
    const { menuItemByNameMap, menuItemByIdMap } = buildMenuMaps(menus)

    const analytics = computeAnalytics({
      orders,
      shifts: [],
      selectedChannels: ['all'],
      menuItemByNameMap,
      menuItemByIdMap,
      penerapHpp,
      settlements,
      isSSOnlineSelected: false,
      outlets,
    })

    const data = computeExportReport({
      orders,
      selectedChannels: ['all'],
      outlets,
      penerapHpp,
      isSSOnlineSelected: false,
      settlements,
      periode: { from: '2026-11-28', to: '2026-11-28' },
    })

    const histori = buildHistoriTransaksiExport({
      tableRows: analytics.completedOrders,
      footer: computeTableFooter(analytics.completedOrders, settlements, false),
      outlets,
      periode: { from: '2026-11-28', to: '2026-11-28' },
      isSSOnlineSelected: false,
      settlements,
      maxRows: MAX_HISTORI_EXCEL_ROWS,
    })

    // 1. Jumlah setiap dimensi data HARUS persis sama (toBe, bukan toBeCloseTo!)
    expect(data.total.gross).toBe(analytics.grossRevenue)
    expect(data.total.potongan).toBe(analytics.totalDeductions)
    expect(data.total.cogs).toBe(analytics.totalHPP)
    expect(data.total.gp).toBe(data.total.gross - data.total.cogs - data.total.potongan)

    for (const rows of [data.outlets, data.channels, data.outletChannels, data.harian]) {
      expect(sum(rows, r => r.trx)).toBe(data.total.trx)
      expect(sum(rows, r => r.qty)).toBe(data.total.qty)
      expect(sum(rows, r => r.gross)).toBe(data.total.gross)
      expect(sum(rows, r => r.potongan)).toBe(data.total.potongan)
      expect(sum(rows, r => r.cogs)).toBe(data.total.cogs)
      expect(sum(rows, r => r.gp)).toBe(data.total.gp)
    }
    for (const rows of [data.items, data.menu]) {
      expect(sum(rows, r => r.qty)).toBe(data.total.qty)
      expect(sum(rows, r => r.gross)).toBe(data.total.gross)
      expect(sum(rows, r => r.potongan)).toBe(data.total.potongan)
      expect(sum(rows, r => r.cogs)).toBe(data.total.cogs)
      expect(sum(rows, r => r.gp)).toBe(data.total.gp)
      for (const r of rows) {
        expect(r.gross - r.potongan - r.cogs).toBe(r.gp)
      }
    }

    // 2. Bangun workbook Excel dan tangkap semua panggilan autoTable di PDF
    const ctx = { cabang: 'Semua Cabang', channel: 'Semua Channel' }
    const wb = susunWorkbookLaporan(ExcelJS, data, ctx, histori)
    const pdfTables: any[] = []
    const spyAutoTable = (doc: any, opts: any) => {
      pdfTables.push(opts)
      return autoTable(doc, opts)
    }
    susunPdfLaporan(jsPDF, spyAutoTable, data, ctx)

    // 3. Cek Sheet Ringkasan (KPI) Excel === data.total
    const wsRingkasan = wb.getWorksheet('Ringkasan')!
    expect(wsRingkasan.getCell('A6').value).toBe(data.total.gross)
    expect(wsRingkasan.getCell('C6').value).toBe(data.total.cogs)
    expect(wsRingkasan.getCell('F6').value).toBe(data.total.potongan)
    expect(wsRingkasan.getCell('H6').value).toBe(data.total.gp)
    expect(wsRingkasan.getCell('A10').value).toBe(data.total.qty)
    expect(wsRingkasan.getCell('B10').value).toBe(data.total.trx)
    expect(wsRingkasan.getCell('D10').value).toBe(data.total.batal)
    expect(wsRingkasan.getCell('G10').value).toBe(data.total.gross - data.total.potongan)
    expect(wsRingkasan.getCell('I10').value).toBe(data.total.outletCount)

    // 4. Cek SUBTOTAL setiap sheet data Excel === data.total persis (0 selisih)
    const cekSheetTotal = (sheetName: string, cols: Record<string, number>) => {
      const ws = wb.getWorksheet(sheetName)!
      expect(ws, `sheet ${sheetName}`).toBeDefined()
      for (const [colLetter, expected] of Object.entries(cols)) {
        const val = ws.getCell(`${colLetter}4`).value as any
        expect(val.result, `${sheetName}!${colLetter}4`).toBe(expected)
      }
    }

    cekSheetTotal('Per Outlet', {
      D: data.total.trx,
      E: data.total.batal,
      F: data.total.qty,
      G: data.total.gross,
      H: data.total.potongan,
      I: data.total.gross - data.total.potongan,
      J: data.total.cogs,
      K: data.total.gp,
      L: rasio(data.total.gp, data.total.gross),
      N: rasio(data.total.gross, data.total.trx),
    })

    cekSheetTotal('Outlet x Channel', {
      E: data.total.trx,
      F: data.total.qty,
      G: data.total.gross,
      H: data.total.potongan,
      I: data.total.gross - data.total.potongan,
      J: data.total.cogs,
      K: data.total.gp,
      L: rasio(data.total.gp, data.total.gross),
    })

    cekSheetTotal('Detail Item', {
      G: data.total.qty,
      H: rasio(data.total.gross, data.total.qty),
      I: rasio(data.total.cogs, data.total.qty),
      J: data.total.gross,
      K: data.total.potongan,
      L: data.total.gross - data.total.potongan,
      M: data.total.cogs,
      N: data.total.gp,
      O: rasio(data.total.gp, data.total.gross),
    })

    cekSheetTotal('Menu Terlaris', {
      D: data.total.qty,
      E: rasio(data.total.gross, data.total.qty),
      F: data.total.gross,
      G: data.total.potongan,
      H: data.total.cogs,
      I: data.total.gp,
      J: rasio(data.total.gp, data.total.gross),
    })

    // 5. Cek Sheet Histori Transaksi di workbook Excel === data.total persis!
    cekSheetTotal('Histori Transaksi', {
      L: data.total.qty,
      M: data.total.gross,
      N: data.total.potongan,
      O: data.total.gross - data.total.potongan,
    })

    // 6. Cek Footer PDF Per Outlet & Per Channel & Metode Pembayaran === Excel
    const pdfPerOutlet = pdfTables[0]
    expect(pdfPerOutlet.foot[0]).toEqual([
      '',
      `TOTAL ${data.total.outletCount} OUTLET`,
      '',
      angka(data.total.trx),
      angka(data.total.batal),
      angka(data.total.qty),
      angka(data.total.gross),
      angka(data.total.potongan),
      angka(data.total.cogs),
      angka(data.total.gp),
      persen(rasio(data.total.gp, data.total.gross)),
      '100,0%',
    ])

    const pdfPerChannel = pdfTables[1]
    expect(pdfPerChannel.foot[0]).toEqual([
      'TOTAL',
      angka(data.total.trx),
      angka(data.total.qty),
      angka(data.total.gross),
      angka(data.total.potongan),
      angka(data.total.cogs),
      angka(data.total.gp),
      persen(rasio(data.total.gp, data.total.gross)),
      '100,0%',
    ])

    // 7. Cek Menu Terlaris PDF (baris per baris) === Excel Menu Terlaris
    const pdfMenu = pdfTables[3]
    const wsMenu = wb.getWorksheet('Menu Terlaris')!
    expect(pdfMenu.body.length).toBe(data.menu.length)
    data.menu.forEach((_m, idx) => {
      const pdfRow = pdfMenu.body[idx]
      const excelRow = wsMenu.getRow(6 + idx)
      expect(pdfRow[3]).toBe(angka(excelRow.getCell(4).value as number)) // Qty
      expect(pdfRow[5]).toBe(angka(excelRow.getCell(6).value as number)) // Gross
      expect(pdfRow[6]).toBe(angka(excelRow.getCell(7).value as number)) // Potongan
      expect(pdfRow[7]).toBe(angka(excelRow.getCell(8).value as number)) // COGS
      expect(pdfRow[8]).toBe(angka(excelRow.getCell(9).value as number)) // GP
    })
  })

  it('Histori Transaksi Detail (Mode Normal — POS + GoFood settlement + TikTok Go): PDF === Excel persis', () => {
    const { orders, settlements } = makeMixedOrders()
    const penerapHpp = buildPenerapHpp(menus, [])
    const { menuItemByNameMap, menuItemByIdMap } = buildMenuMaps(menus)
    const analytics = computeAnalytics({
      orders,
      shifts: [],
      selectedChannels: ['all'],
      menuItemByNameMap,
      menuItemByIdMap,
      penerapHpp,
      settlements,
      isSSOnlineSelected: false,
      outlets,
    })

    const footer = computeTableFooter(analytics.completedOrders, settlements, false)
    const histori = buildHistoriTransaksiExport({
      tableRows: analytics.completedOrders,
      footer,
      outlets,
      periode: { from: '2026-11-28', to: '2026-11-28' },
      isSSOnlineSelected: false,
      settlements,
    })

    const ctx = {
      cabang: 'Semua Cabang',
      channel: 'Semua Channel',
      paymentLabel: 'Semua Metode Bayar',
      receiptLabel: 'Semua Status Struk',
      search: '',
      multiOutlet: true,
    }

    const wb = susunWorkbookHistoriTransaksi(ExcelJS, histori, ctx)
    const ws = wb.getWorksheet('Histori Transaksi')!
    const excelQty = (ws.getCell('L4').value as any).result
    const excelGross = (ws.getCell('M4').value as any).result
    const excelPotongan = (ws.getCell('N4').value as any).result
    const excelNet = (ws.getCell('O4').value as any).result

    // Gross = 30.000 (POS) + 70.000 (GoFood) + 50.000 (TikTok Go) + 32.000 (BOGO) + 15.000 (tanpa item) = 197.000
    // Potongan = 5.000 (POS) + 7.000 (settlement GoFood, BUKAN 12.000 kasir) + 0 (TikTok Go, BUKAN 15.000 kasir) = 12.000
    // Omzet Bersih = 197.000 - 12.000 = 185.000
    expect(excelGross).toBe(197000)
    expect(excelPotongan).toBe(12000)
    expect(excelNet).toBe(185000)

    let capturedPdfTable: any = null
    susunPdfHistoriTransaksi(
      jsPDF,
      (doc: any, opts: any) => {
        capturedPdfTable = opts
        return autoTable(doc, opts)
      },
      histori,
      ctx
    )

    // Footer PDF harus menampilkan angka YANG SAMA PERSIS dengan Excel!
    const foot = capturedPdfTable.foot
    expect(foot[0][1].content).toBe(`${angka(excelQty)} Item`)
    expect(foot[0][2].content).toBe(rupiah(excelGross))
    expect(foot[1][1].content).toBe(`- ${rupiah(excelPotongan)}`)
    expect(foot[2][2].content).toBe(rupiah(excelNet))

    // Setiap baris PDF memuat Omzet Bersih yang sama dengan kolom Omzet Bersih Excel
    histori.rows.forEach((row, idx) => {
      const pdfTotalCell = String(capturedPdfTable.body[idx][8])
      const excelRowNet = ws.getRow(6 + idx).getCell(15).value as number
      expect(pdfTotalCell).toContain(rupiah(excelRowNet))
      if (row.potonganAmount > 0) {
        const excelRowGross = ws.getRow(6 + idx).getCell(13).value as number
        expect(pdfTotalCell).toContain(`Gross: ${rupiah(excelRowGross)}`)
      }
    })
  })

  it('Histori Transaksi Detail (Mode SS Online): PDF === Excel persis (tidak double-count biaya platform)', () => {
    const ecomOrders: OrderRow[] = [
      {
        id: 'ec-1',
        order_number: 0,
        status: 'completed',
        payment_method: 'tiktok_shop',
        total_amount: 60000,
        discount_amount: 8000,
        promo_subsidy: 0,
        created_at: '2026-11-28T08:00:00Z',
        outlet_id: 'ss-online',
        channel: 'tiktok_shop',
        sales_source: 'Online',
        customer_name: 'SS Online Customer',
        cashier_name: null,
        order_items: [
          { id: 'ei-1', menu_item_name: 'Shawarma Frozen Pack', quantity: 2, unit_price: 35000, subtotal: 70000 },
        ],
      } as any,
    ]

    const footer = computeTableFooter(ecomOrders, [], true)
    const histori = buildHistoriTransaksiExport({
      tableRows: ecomOrders,
      footer,
      outlets,
      periode: { from: '2026-11-28', to: '2026-11-28' },
      isSSOnlineSelected: true,
    })

    const ctx = {
      cabang: 'SS Online',
      channel: 'TikTok Seller',
      paymentLabel: 'Semua Metode Bayar',
      receiptLabel: '-',
      search: '',
      multiOutlet: false,
    }

    const wb = susunWorkbookHistoriTransaksi(ExcelJS, histori, ctx)
    const ws = wb.getWorksheet('Histori Transaksi')!
    const excelQty = (ws.getCell('I4').value as any).result
    const excelGross = (ws.getCell('J4').value as any).result
    const excelPotongan = (ws.getCell('K4').value as any).result
    const excelNet = (ws.getCell('L4').value as any).result

    expect(excelQty).toBe(2)
    expect(excelGross).toBe(68000)
    expect(excelPotongan).toBe(8000)
    expect(excelNet).toBe(60000)

    let capturedPdfTable: any = null
    susunPdfHistoriTransaksi(
      jsPDF,
      (doc: any, opts: any) => {
        capturedPdfTable = opts
        return autoTable(doc, opts)
      },
      histori,
      ctx
    )

    const foot = capturedPdfTable.foot
    expect(foot).toHaveLength(3) // Gross, Potongan (1x, bukan 2x!), Omzet Bersih
    expect(foot[0][1].content).toBe(`${angka(excelQty)} Item`)
    expect(foot[0][2].content).toBe(rupiah(excelGross))
    expect(foot[1][1].content).toBe(`- ${rupiah(excelPotongan)}`)
    expect(foot[2][2].content).toBe(rupiah(excelNet))
  })
})

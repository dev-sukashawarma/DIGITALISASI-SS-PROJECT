import type { KonteksAppRetail, Voucher } from './tipe'

// Waktu acuan: Jumat 4 Des 2026 15.00 WIB (08.00Z).
const SEKARANG = new Date('2026-12-04T08:00:00Z')
const menitLalu = (m: number) => new Date(SEKARANG.getTime() - m * 60_000).toISOString()

const voucherDasar = {
  deskripsi: null, nilai: null, maks_potongan: null, menu_item_id: null, beli_qty: null, gratis_qty: null,
  harga_spesial: null, mulai: null, selesai: null, kuota_total: null, batas_per_pelanggan: null, min_belanja: null,
  khusus_pesanan_pertama: false, outlet_ids: null, hari: null, jam_mulai: null, jam_selesai: null,
  menu_ids: null, kategori_ids: null, is_active: true,
} as const

export const appRetailPalsu: KonteksAppRetail = {
  hariIni: '2026-12-04',
  sekarang: SEKARANG,
  ringkasan: async () => ({ menuTayang: 18, outletMelayani: 21, pesanan: 4 }),
  pesanan: async () => [
    // Tertahan: preparing, belum cetak dapur, 25 menit.
    { id: 'p1', order_number: 101, outlet_id: 'o1', status: 'preparing', kitchen_receipt_printed: false, created_at: menitLalu(25), total_amount: 50_000 },
    // Belum tertahan: baru 3 menit.
    { id: 'p2', order_number: 102, outlet_id: 'o1', status: 'preparing', kitchen_receipt_printed: false, created_at: menitLalu(3), total_amount: 30_000 },
    // Sudah dicetak dapur: bukan tertahan walau lama.
    { id: 'p3', order_number: 7, outlet_id: 'o2', status: 'preparing', kitchen_receipt_printed: true, created_at: menitLalu(40), total_amount: 45_000 },
    { id: 'p4', order_number: 8, outlet_id: 'o2', status: 'completed', kitchen_receipt_printed: true, created_at: menitLalu(120), total_amount: 60_000 },
    { id: 'p5', order_number: 1, outlet_id: 'o3', status: 'cancelled', kitchen_receipt_printed: false, created_at: menitLalu(200), total_amount: 1 },
  ],
  refundPerlu: async () => [
    { order_id: 'p9', order_number: 55, outlet_id: 'o2', nominal: 72_000, dibuat_pada: '2026-12-03T05:00:00Z' },
  ],
  menitTertahan: async () => 10,
  namaOutlet: async () => [
    { id: 'o1', name: 'SUKA SHAWARMA EMPANG', type: 'internal' },
    { id: 'o2', name: 'MITRA CIBINONG', type: 'mitra' },
    { id: 'o3', name: 'outlet tes', type: 'test' },
  ],
  outletApp: async () => ({
    outlets: [
      { id: 'o1', name: 'SUKA SHAWARMA EMPANG', type: 'internal', is_active: true, app_enabled: true, open_hour: '10:00:00', close_hour: '22:00:00' },
      { id: 'o2', name: 'MITRA CIBINONG', type: 'mitra', is_active: true, app_enabled: true, open_hour: '14:00:00', close_hour: '22:00:00' },
      { id: 'o4', name: 'MITRA CONDET', type: 'mitra', is_active: true, app_enabled: true, open_hour: '16:00:00', close_hour: '22:00:00' },
      { id: 'o3', name: 'outlet tes', type: 'test', is_active: true, app_enabled: false, open_hour: null, close_hour: null },
    ],
    jumlahMenuTayang: 18,
    // Alasan tutup sementara = teks bebas admin; alat TIDAK boleh mengeluarkannya.
    tutupAktif: [{ id: 't1', outlet_id: 'o2', sampai: '2026-12-04T10:00:00Z', alasan: 'Kompor rusak, hubungi 081234567890' }],
    menuAplikasi: [
      { id: 'm1', name: 'Original Sapi Jumbo' },
      { id: 'm2', name: 'Original Ayam Jumbo' },
    ],
    daftarHabis: { o1: ['m1', 'pos-only'], o2: [], o4: [], o3: [] },
    menitPesanTerakhir: 30,
  }),
  voucher: async () => ({
    vouchers: [
      { ...voucherDasar, id: 'v1', nama: 'Diskon Pelanggan Baru', kode: null, jenis: 'persen', nilai: 10, maks_potongan: 10_000, kuota_total: 100 },
      { ...voucherDasar, id: 'v2', nama: 'Promo SUKARAHASIA', kode: 'SUKARAHASIA', jenis: 'nominal', nilai: 5_000, kuota_total: 3 },
      { ...voucherDasar, id: 'v3', nama: 'Gratis Es Teh', kode: null, jenis: 'gratis_item', menu_item_id: 'm1', is_active: false },
    ] as Voucher[],
    ringkasan: [
      { voucher_id: 'v1', terpakai: 12, total_potongan: '96000' },
      { voucher_id: 'v2', terpakai: 3, total_potongan: 15_000 },
    ],
    menu: [{ id: 'm1', name: 'Original Sapi Jumbo' }],
  }),
}

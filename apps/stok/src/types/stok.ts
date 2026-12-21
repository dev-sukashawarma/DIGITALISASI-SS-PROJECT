export type Satuan = 'kg'|'gram'|'liter'|'ml'|'pcs'|'box'|'pack'|'ikat'|'botol'|'crt'|'kompan'|'blok'
export type SatuanKecil = 'liter'|'ml'|'gram'|'cm'|'lembar'
export type Kategori = 'FOOD & BEVERAGE'|'PACKAGING'|'OPERASIONAL'|'BUMBU'|'ASET'|'PERLENGKAPAN'
export type LedgerTipe =
  | 'terima_kiriman' | 'pemakaian' | 'waste' | 'adjustment'
  | 'opname_selisih' | 'transfer_keluar' | 'transfer_masuk' | 'waste_pending'
  | 'pembelian_supplier' | 'retur_ke_pusat' | 'terima_retur_outlet' | 'retur_ke_vendor'
export type OpnameTipe = 'harian'|'mingguan'|'ad_hoc'
export type OpnameStatus = 'draft'|'pending_approval'|'finalized'|'rejected'
export type StokLevel = 'aman'|'menipis'|'kritis'|'unknown'

export interface BahanBaku {
  id: string; nama: string; satuan: Satuan; kategori: Kategori
  default_reorder_point: number; is_active: boolean; created_at: string
  faktor_konversi: number
  satuan_tengah: string | null
  faktor_tengah: number | null
  satuan_kecil: SatuanKecil | null
  faktor_tampilan: number | null
  satuan_distribusi?: string | null
  /** true = boleh dicatat terima langsung dari vendor di outlet (drop-ship). */
  drop_ship?: boolean
  is_refundable?: boolean
  /** Kapan satuan terakhir diganti (Ganti Satuan master bahan); draft lokal sebelum itu basi. */
  satuan_diganti_at?: string | null
}
export interface Opname {
  id: string; outlet_id: string; tanggal: string; tipe: OpnameTipe
  status: OpnameStatus; created_by: string | null; created_at: string
  updated_at: string; notes: string | null
  // Approval fields (added via migration)
  approved_by: string | null; approved_at: string | null
  approval_notes: string | null
  outlet_staff?: { name: string } | null;
  approved_by_staff?: { name: string } | null;
  opname_item?: {
    qty_fisik: number | null;
    qty_system: number;
    selisih: number;
    flagged: boolean;
  }[];
}
export interface OpnameItem {
  id: string; opname_id: string; bahan_baku_id: string
  qty_fisik: number | null; qty_system: number; selisih: number
  flagged: boolean; catatan: string | null
}
export interface LedgerStok {
  id: string; outlet_id: string; bahan_baku_id: string; tipe: LedgerTipe
  qty: number; catatan: string | null; ref_shipment_id: string | null
  ref_opname_id: string | null; ref_transfer_id: string | null; ref_order_id: string | null
  created_by: string | null; created_at: string
  saldo_sebelum: number; saldo_sesudah: number
}
export interface StokBalance {
  id: string; outlet_id: string; bahan_baku_id: string
  saldo: number; updated_at: string
  // computed column (fungsi saldo_is_gram(stok_balance) di migration
  // 20300105000003) -- true kalau tulisan terakhir ke baris ini adalah
  // opname_selisih form dinamis, artinya `saldo` sudah pasti dalam gram.
  saldo_is_gram: boolean
}
export interface ResepItem {
  id: string; resep_id: string; bahan_baku_id: string
  qty_per_porsi: number; satuan: string
}

export interface LedgerTransaksiSummary {
  transaksi_key: string
  outlet_id: string
  created_at: string
  jumlah_bahan: number
  ref_order_id: string | null
  ref_opname_id: string | null
  ref_shipment_id: string | null
  ref_transfer_id: string | null
  single_bahan_baku_id: string | null
  single_tipe: LedgerTipe | null
  single_qty: number | null
  single_catatan: string | null
  single_saldo_sesudah: number | null
  order_number?: number | null
  order_items_names?: string | null
  opname_tanggal?: string | null
  opname_tipe?: OpnameTipe | null
  shipment_dest_outlet_name?: string | null
  /**
   * Hanya baris waste yang terserap opname (ledger qty 0): jumlah waste dari laporannya
   * (satuan besar bahan) dan tanggal opname yang sudah menghitungnya.
   */
  waste_terserap?: { qty: number; opname_tanggal: string } | null
}

export interface LedgerTransaksiDetailRow {
  id: string
  tipe: LedgerTipe
  qty: number
  catatan: string | null
  saldo_sebelum: number
  saldo_sesudah: number
  created_at: string
  bahan_baku_id: string
  saldo_is_gram: boolean
  bahan_baku: { nama: string; satuan: Satuan; satuan_tengah: string | null; faktor_tengah: number | null; satuan_kecil: SatuanKecil | null; faktor_tampilan: number | null } | null
}

export type WasteStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export interface WasteReport {
  id: string; outlet_id: string; bahan_baku_id: string
  qty: number; reason: string; photo_url: string | null
  status: WasteStatus; rejection_reason: string | null
  reported_by: string | null; approved_by: string | null
  created_at: string; updated_at: string
  bahan_baku?: { 
    nama: string; 
    satuan: string;
    satuan_tengah?: string | null;
    faktor_tengah?: number | null;
    satuan_kecil?: string | null;
    faktor_tampilan?: number | null;
  } | null
  outlets?: { name: string } | null
  reported_by_staff?: { name: string } | null
  approved_by_staff?: { name: string } | null
  harga_beli?: number | null
  nilai_waste?: number | null
}

export type InboundOutboundTipe = 'IN' | 'OUT';

/**
 * Sumber arus barang, dipakai untuk badge di tab Inbound/Outbound.
 * Perpindahan antar lokasi (surat jalan & mutasi) + barang masuk dari vendor,
 * bukan pergerakan internal outlet.
 * - kirim_outlet  : OUT -- gudang mengirim ke outlet lewat surat jalan
 * - terima_gudang : IN  -- outlet menerima kiriman gudang (surat jalan terverifikasi)
 * - mutasi_keluar : OUT -- outlet mengirim ke outlet lain
 * - mutasi_masuk  : IN  -- outlet menerima mutasi dari outlet lain
 * - vendor_po       : IN  -- menerima barang PO dari vendor (Gudang Pusat)
 * - vendor_langsung : IN  -- outlet menerima barang langsung dari vendor tanpa PO (sayur drop-ship)
 */
export type InboundOutboundSumber = 'kirim_outlet' | 'terima_gudang' | 'mutasi_keluar' | 'mutasi_masuk' | 'vendor_po' | 'vendor_langsung';

export interface InboundOutbound {
  id: string;
  outlet_id: string;
  outlet_nama?: string | null;
  bahan_baku_id: string;
  tipe: InboundOutboundTipe;
  sumber: InboundOutboundSumber;
  kategori: string;
  ref_shipment_id?: string | null;
  tujuan_outlet_nama?: string | null;
  nomor_sj?: string | null;
  nomor_po?: string | null;
  supplier_nama?: string | null;
  qty: number;
  harga_satuan: number | null;
  /** Sisa stok gudang tepat setelah transaksi ini (ledger_stok.saldo_sesudah). */
  saldo_sesudah?: number | null;
  catatan: string | null;
  created_by: string | null;
  created_at: string;
  /** Jumlah transaksi teragregasi saat baris berasal dari RPC ringkasan (default 1). */
  trxCount?: number;
  bahan_baku?: {
    nama: string;
    satuan: string;
    satuan_tengah?: string | null;
    faktor_tengah?: number | null;
    satuan_kecil?: string | null;
    faktor_tampilan?: number | null;
    satuan_distribusi?: string | null;
  } | null;
  outlet_staff?: {
    name: string;
  } | null;
}

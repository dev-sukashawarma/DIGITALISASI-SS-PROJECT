// Membaca ekspor Pawoon "Detail Transaksi Produk" (.xls).
//
// Satu file = satu bulan, semua outlet satu akun Pawoon. Pawoon memotong
// 10.000 struk per sheet, jadi data sebulan tersebar di `DTP-1`, `DTP-2`, …
// Semua sheet ber-header "ID Struk" dibaca; sheet lain (mis. "Laporan
// Cicilan") dilewati. Baris "Grand Total" di akhir sheet disimpan sebagai
// angka pembanding (nilainya sama di setiap sheet = total seluruh file).
'use strict';

const xlsx = require('xlsx');

const KOLOM = {
  waktu: 'tanggal & waktu',
  struk: 'id struk',
  status: 'status pembayaran',
  outletKode: 'id / kode outlet',
  outletNama: 'outlet',
  produk: 'nama produk',
  kategori: 'kategori',
  qty: 'jumlah produk',
  harga: 'harga produk',
  kotor: 'penjualan kotor',
  total: 'total',
};

function angka(v) {
  if (v === null || v === undefined || v === '' || v === '-') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

/** "31-01-2026 22:33:30" | "31/01/2026 …" | "2026-01-31 …" → "2026-01-31" (tanggal WIB). */
function tanggalWib(v) {
  const s = String(v ?? '').trim();
  const bagian = s.split(/\s+/)[0] || '';
  const p = bagian.split(/[-/]/);
  if (p.length !== 3) return null;
  let [a, b, c] = p;
  if (a.length === 4) return `${a}-${b.padStart(2, '0')}-${c.padStart(2, '0')}`;
  return `${c}-${b.padStart(2, '0')}-${a.padStart(2, '0')}`;
}

function bacaSheet(data, namaSheet) {
  let h = -1;
  for (let i = 0; i < Math.min(20, data.length); i++) {
    const t = (data[i] || []).join(' ').toLowerCase();
    // "Laporan Cicilan" juga punya kolom ID Struk, tapi bukan detail produk.
    if (t.includes('id struk') && t.includes('nama produk')) { h = i; break; }
  }
  if (h < 0) return null;
  const header = data[h].map((x) => (x == null ? '' : String(x).trim().toLowerCase()));
  const ix = {};
  for (const [k, nama] of Object.entries(KOLOM)) {
    ix[k] = header.indexOf(nama);
    if (ix[k] < 0) throw new Error(`Sheet ${namaSheet}: kolom "${nama}" tidak ditemukan`);
  }
  const baris = [];
  let grandTotal = null;
  for (let i = h + 1; i < data.length; i++) {
    const r = data[i];
    if (!r || r.length === 0) continue;
    if (String(r[0] ?? '').trim().toLowerCase().startsWith('grand total')) {
      grandTotal = { qty: angka(r[ix.qty]), kotor: angka(r[ix.kotor]), total: angka(r[ix.total]) };
      continue;
    }
    const struk = r[ix.struk] == null ? '' : String(r[ix.struk]).trim();
    if (!struk) continue;
    baris.push({
      sheet: namaSheet,
      tanggal: tanggalWib(r[ix.waktu]),
      struk,
      status: String(r[ix.status] ?? '').trim(),
      outletKode: String(r[ix.outletKode] ?? '').trim(),
      outletNama: String(r[ix.outletNama] ?? '').trim(),
      produk: r[ix.produk] == null ? '' : String(r[ix.produk]).trim(),
      kategori: String(r[ix.kategori] ?? '').trim(),
      qty: angka(r[ix.qty]) ?? 0,
      harga: angka(r[ix.harga]) ?? 0,
      kotor: angka(r[ix.kotor]) ?? 0,
      total: angka(r[ix.total]), // hanya terisi di baris pertama tiap struk
    });
  }
  return { baris, grandTotal };
}

function bacaFile(path) {
  const wb = xlsx.readFile(path);
  const baris = [];
  const sheets = [];
  let grandTotal = null;
  for (const sn of wb.SheetNames) {
    const data = xlsx.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true });
    const hasil = bacaSheet(data, sn);
    if (!hasil) continue;
    sheets.push({ sheet: sn, baris: hasil.baris.length });
    baris.push(...hasil.baris);
    if (hasil.grandTotal) grandTotal = hasil.grandTotal;
  }
  return { baris, sheets, grandTotal };
}

module.exports = { bacaFile, bacaSheet, tanggalWib, angka };

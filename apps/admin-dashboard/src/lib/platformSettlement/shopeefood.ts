import * as xlsx from 'xlsx';
import { PlatformParser, RincianPotongan, SettlementRow, parseIdNumber, parseSlashDate } from './types';

// Laporan settlement ShopeeFood (.xlsx). Sheet yang dipakai: "Order_Payment_Details"
// / "Shopeefood_Income_Details" (level transaksi, lengkap dengan Commission), plus
// "Shopeefood_Adjustment_Details" untuk Penyesuaian Saldo (masuk komisi). Sheet lain diabaikan:
//   - "Overall"/"..._Summary": ringkasan wallet, angkanya duplikat dari sheet transaksi
//   - "Ads_Deduction": biaya iklan (di luar cakupan modul ini)
//
// Angka ditulis gaya Indonesia ("39.000" = tiga puluh sembilan ribu), tanggal MM/DD/YYYY.

const CANDIDATE_SHEETS = ['Order_Payment_Details', 'Shopeefood_Income_Details'];
const ADJUSTMENT_SHEETS = ['Shopeefood_Adjustment_Details', 'Adjustment'];

// Kolom subsidi merchant di sheet transaksi → kunci rincian. Kolom yang tidak ada di
// file (format lama) dianggap 0; sisa promo yang tak terpetakan masuk `lainnya`.
const KOLOM_PROMO: [string, keyof RincianPotongan][] = [
  ['Merchant Food Voucher Subsidy', 'voucher_makanan'],
  ['Merchant Voucher Deals Subsidy', 'voucher_deals'],
  ['Food Direct Discount', 'diskon_langsung'],
  ['Merchant Shipping Fee Voucher Subsidy', 'voucher_ongkir'],
];
const KOLOM_FLASH_SALE = 'Platform Flash Sale Subsidy';

const bulat = (n: number) => Math.round(n * 100) / 100;
const selisihHari = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/**
 * Tempelkan Penyesuaian Saldo ke baris transaksi toko yang sama — tanggal yang sama
 * bila ada, kalau tidak tanggal transaksi terdekat. Sengaja TIDAK membuat baris
 * (outlet, tanggal) baru: baris settlement tanpa transaksi akan menimpa diskon kasir
 * hari itu dengan promo 0 (lihat reconcileRowPromoWithSettlement).
 */
function tempelPenyesuaian(wb: xlsx.WorkBook, out: SettlementRow[]): void {
  const sheet = wb.SheetNames.find((s) => ADJUSTMENT_SHEETS.includes(s));
  if (!sheet) return;
  const rows = xlsx.utils.sheet_to_json<any[]>(wb.Sheets[sheet], { header: 1, blankrows: false });
  if (rows.length < 2) return;
  const header = (rows[0] as string[]).map((h) => String(h ?? '').trim());
  const cStore = header.indexOf('Store ID');
  const cAmount = header.indexOf('Balance Adjustment Amount');
  const cTime = header.indexOf('Balance Adjustment Time');
  if (cStore === -1 || cAmount === -1) return;

  const perToko = new Map<string, SettlementRow[]>();
  for (const r of out) {
    const list = perToko.get(r.storeId) ?? [];
    list.push(r);
    perToko.set(r.storeId, list);
  }

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || !r[cStore]) continue;
    const jumlah = parseIdNumber(r[cAmount]);
    if (!jumlah) continue;
    const kandidat = perToko.get(String(r[cStore]).trim());
    if (!kandidat?.length) continue;
    const tanggal = cTime === -1 ? null : parseSlashDate(r[cTime]);
    const sasaran = tanggal
      ? kandidat.reduce((best, x) => (selisihHari(x.date, tanggal) < selisihHari(best.date, tanggal) ? x : best))
      : kandidat[kandidat.length - 1];
    const rincian = (sasaran.rincian ??= {});
    // File: Addition (+) = toko menerima, Deduction (−) = saldo toko dipotong.
    // Disimpan sebagai potongan (positif = dipotong) dan dijumlahkan ke komisi —
    // sama dengan scraper SCRAPE DATA/settlement_pipeline.py.
    rincian.penyesuaian = bulat((rincian.penyesuaian ?? 0) - jumlah);
    sasaran.commission = bulat(sasaran.commission - jumlah);
  }
}

export const shopeefoodParser: PlatformParser = {
  id: 'shopeefood',
  label: 'ShopeeFood',
  accept: '.xlsx,.xls',

  parse(buffer: ArrayBuffer): SettlementRow[] {
    const wb = xlsx.read(buffer, { type: 'buffer' });
    const targetSheet = wb.SheetNames.find((s) => CANDIDATE_SHEETS.includes(s));
    if (!targetSheet) {
      throw new Error(
        `Sheet transaksi ShopeeFood tidak ditemukan. Pastikan file memiliki sheet "Order_Payment_Details" atau "Shopeefood_Income_Details" ` +
        `(sheet yang ada: ${wb.SheetNames.join(', ')}).`
      );
    }

    const rows = xlsx.utils.sheet_to_json<any[]>(wb.Sheets[targetSheet], { header: 1 });
    if (rows.length < 2) throw new Error(`Sheet "${targetSheet}" kosong.`);

    const header = (rows[0] as string[]).map((h) => String(h ?? '').trim());
    const col = (name: string) => {
      const i = header.indexOf(name);
      if (i === -1) throw new Error(`Kolom "${name}" tidak ada di file ShopeeFood.`);
      return i;
    };

    const cStoreId = col('Store ID');
    const cStoreName = col('Store Name');
    const cCreate = col('Order Create Time');
    const cAmount = col('Order Amount');
    const cTotal = col('Total');
    const cCommission = col('Commission');
    const kolomPromo = KOLOM_PROMO.map(([nama, kunci]) => [header.indexOf(nama), kunci] as const).filter(([i]) => i !== -1);
    const cFlash = header.indexOf(KOLOM_FLASH_SALE);

    const out: SettlementRow[] = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (!r || !r[cStoreId]) continue;

      const omzetKotor = parseIdNumber(r[cAmount]);
      if (omzetKotor <= 0) continue;

      const date = parseSlashDate(r[cCreate]);
      if (!date) continue;

      // Promo dihitung dari selisih Order Amount vs Total, bukan menjumlah kolom subsidi
      // satu per satu. Alasannya: Total adalah dasar perhitungan Commission, jadi selisih
      // ini pasti konsisten dengan aritmatika file — dan tetap benar kalau suatu saat
      // ShopeeFood menambah jenis subsidi baru yang belum kita kenal kolomnya.
      const total = parseIdNumber(r[cTotal]);
      const promoMerchant = Math.max(0, omzetKotor - total);

      // Rincian per kolom — jumlahnya selalu = promoMerchant (sisa → `lainnya`).
      const rincian: RincianPotongan = {};
      let terpetakan = 0;
      for (const [i, kunci] of kolomPromo) {
        const n = Math.abs(parseIdNumber(r[i]));
        if (!n) continue;
        rincian[kunci] = n;
        terpetakan += n;
      }
      // Format lama tanpa kolom subsidi: biarkan tanpa rincian promo (layar memakai angka gabungan).
      const sisa = bulat(promoMerchant - terpetakan);
      if (kolomPromo.length && Math.abs(sisa) >= 0.5) rincian.lainnya = sisa;
      if (cFlash !== -1) {
        const flash = Math.abs(parseIdNumber(r[cFlash]));
        if (flash) rincian.flash_sale = flash;
      }

      out.push({
        storeId: String(r[cStoreId]).trim(),
        storeName: String(r[cStoreName] ?? '').trim(),
        date,
        omzetKotor,
        promoMerchant,
        commission: Math.abs(parseIdNumber(r[cCommission])),
        rincian: Object.keys(rincian).length ? rincian : undefined,
      });
    }

    if (out.length === 0) {
      throw new Error('Tidak ada baris transaksi yang bisa dibaca dari file ShopeeFood ini.');
    }
    tempelPenyesuaian(wb, out);
    return out;
  },
};

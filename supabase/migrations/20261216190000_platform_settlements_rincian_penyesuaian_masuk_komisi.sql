-- Perbarui keterangan kolom rincian_potongan: sejak 16 Des 2026 Penyesuaian Saldo
-- ShopeeFood dijumlahkan ke commission (perbaikan nama kolom "Balance Adjustment *" di
-- scraper). `penyesuaian` = sudah di commission; `penyesuaian_info` = bulan closing
-- (Sep–Nov 2026) yang sengaja tidak dimasukkan. Hanya COMMENT, tanpa perubahan data.

COMMENT ON COLUMN public.platform_settlements.rincian_potongan IS
  'Rincian potongan per kolom file settlement (lihat RincianPotongan di admin-dashboard lib/platformSettlement/types.ts). Kunci promo berjumlah = promo_merchant; penyesuaian = Penyesuaian Saldo yang sudah termasuk di commission; penyesuaian_info = Penyesuaian Saldo bulan closing yang tidak dihitung; flash_sale hanya informasi.';

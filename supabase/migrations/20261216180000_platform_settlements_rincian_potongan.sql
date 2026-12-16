-- Rincian potongan per kolom file settlement (Admin Fee Laba Rugi Global).
--
-- Sebelumnya unggahan settlement hanya menyimpan promo_merchant & commission per
-- outlet per hari, sehingga isi promo (Voucher Makanan vs Voucher Ongkir, dst.) dan
-- Penyesuaian Saldo tidak bisa dirinci di layar. Kolom ini menyimpan rincian itu apa
-- adanya dari file. Kontrak isi: lib/platformSettlement/types.ts (RincianPotongan).
--
--   voucher_makanan, voucher_deals, diskon_langsung, voucher_ongkir, lainnya
--     → jumlahnya = promo_merchant baris yang sama
--   flash_sale  → informasi (subsidi platform), tidak dihitung
--   penyesuaian → Penyesuaian Saldo (positif = saldo toko dipotong), informasi;
--                 BELUM masuk Laba Rugi
--
-- Aditif & tak menggeser angka apa pun: tidak ada fungsi/view yang membaca kolom ini.
-- NULL = baris lama / platform yang parsernya belum merinci.

ALTER TABLE public.platform_settlements
  ADD COLUMN IF NOT EXISTS rincian_potongan jsonb;

COMMENT ON COLUMN public.platform_settlements.rincian_potongan IS
  'Rincian potongan per kolom file settlement (lihat RincianPotongan di admin-dashboard lib/platformSettlement/types.ts). Kunci promo berjumlah = promo_merchant; flash_sale & penyesuaian hanya informasi.';

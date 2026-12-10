-- Closing Laba Rugi November 2026 (laporan final owner, 10 Des 2026).
-- Batas bulan yang sudah closing naik ke 30 November: baris expenses bertanggal
-- <= batas ini tidak boleh dipindah dari/ke kategori RAB, dan RAB otomatis outlet
-- tidak lagi menyentuh bulan itu. Pasangannya di kode: BATAS_CLOSING_RAB
-- (apps/{admin-dashboard,finance}/src/lib/pengeluaran/rab.ts,
--  apps/{manager,marcom}/src/lib/laba-rugi/pengeluaran/rab.ts).

CREATE OR REPLACE FUNCTION public.batas_closing_opex()
RETURNS date
LANGUAGE sql
IMMUTABLE
SET search_path = public -- dipertahankan: versi live memasang SET ini
AS $$ SELECT DATE '2026-11-30' $$;

COMMENT ON FUNCTION public.batas_closing_opex() IS
  'Tanggal terakhir bulan yang sudah closing laba rugi. Baris expenses bertanggal <= ini tidak boleh diubah dari/ke kategori RAB.';

-- Masa RAB mengikuti grand opening (keputusan owner 9 Des 2026):
--   RAB berlaku sampai akhir bulan grand opening. Endorsement & lembur ikut.
-- Dua trigger, tanpa menulis ulang RPC pembukaan outlet:
--   1. grand opening berubah / outlet Go-Live  -> berlaku_sampai disamakan
--   2. masa RAB dibuat / diperpanjang          -> pengeluaran tersimpan ikut RAB
-- Memendekkan masa RAB TIDAK mengembalikan baris yang sudah RAB.
-- Pemicu: Mitra Condet RAB s.d. 4 Des padahal grand opening 5 Des.

SET lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.rab_ikut_grand_opening()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_akhir date := (date_trunc('month', NEW.tanggal_grand_opening) + interval '1 month - 1 day')::date;
BEGIN
  UPDATE public.rab_outlet_otomatis
     SET berlaku_sampai = v_akhir
   WHERE outlet_id = NEW.id
     AND berlaku_sampai IS DISTINCT FROM v_akhir
     AND (berlaku_mulai IS NULL OR berlaku_mulai <= v_akhir);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_outlets_rab_ikut_grand_opening ON public.outlets;
CREATE TRIGGER trg_outlets_rab_ikut_grand_opening
  AFTER UPDATE OF tanggal_grand_opening, status ON public.outlets
  FOR EACH ROW
  WHEN (
    NEW.tanggal_grand_opening IS NOT NULL
    AND (
      NEW.tanggal_grand_opening IS DISTINCT FROM OLD.tanggal_grand_opening
      OR (OLD.status = 'pending' AND NEW.status = 'active')
    )
  )
  EXECUTE FUNCTION public.rab_ikut_grand_opening();

CREATE OR REPLACE FUNCTION public.rab_masa_terapkan_ulang()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Yang mengubah category/type tetap trigger rab_otomatis_terapkan; UPDATE di
  -- sini hanya menyentuh baris agar trigger itu menilai ulang. Kolom sisi kas
  -- (nominal, tanggal, rekening) tidak berubah, jadi potongan rekening utuh.
  UPDATE public.expenses SET type = type
   WHERE outlet_id = NEW.outlet_id
     AND type = 'expense'
     AND payment_source IS DISTINCT FROM 'cash_drawer'
     AND expense_date <= NEW.berlaku_sampai
     AND (NEW.berlaku_mulai IS NULL OR expense_date >= NEW.berlaku_mulai)
     AND expense_date > batas_closing_opex()
     AND NOT lower(category) = ANY (NEW.kategori_kecuali);

  UPDATE public.petty_cash_expenses SET kategori_asal = coalesce(kategori_asal, category)
   WHERE outlet_id = NEW.outlet_id
     AND type = 'expense'
     AND deleted_at IS NULL
     AND expense_date <= NEW.berlaku_sampai
     AND (NEW.berlaku_mulai IS NULL OR expense_date >= NEW.berlaku_mulai)
     AND expense_date > batas_closing_opex()
     AND NOT lower(category) = ANY (NEW.kategori_kecuali);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_rab_masa_terapkan_ulang ON public.rab_outlet_otomatis;
CREATE TRIGGER trg_rab_masa_terapkan_ulang
  AFTER INSERT OR UPDATE OF berlaku_mulai, berlaku_sampai, kategori_kecuali ON public.rab_outlet_otomatis
  FOR EACH ROW
  EXECUTE FUNCTION public.rab_masa_terapkan_ulang();

REVOKE ALL ON FUNCTION public.rab_ikut_grand_opening() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rab_masa_terapkan_ulang() FROM PUBLIC, anon, authenticated;

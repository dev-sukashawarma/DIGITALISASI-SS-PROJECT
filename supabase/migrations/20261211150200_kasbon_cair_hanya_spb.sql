-- Kasbon & pencairan gaji hanya untuk karyawan PT Suka Profit Berkah (keputusan owner 2026-12-11).
-- Kasbon dicairkan dari Petty Cash SS dan gaji dicairkan dari rekening SS; karyawan
-- PT Akbar Capital / BARMEN dibayar oleh PT-nya sendiri. Sementara: kasbon baru non-SPB ditolak.

-- 1. Kasbon baru non-SPB ditolak (dari app mana pun: absensi, HR, admin, finance, bot).
--    Hanya INSERT: kasbon lama (mis. Rendy) tetap berjalan & dipotong sampai lunas.
CREATE OR REPLACE FUNCTION public.cash_advances_hanya_spb()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_kode text; v_nama text;
BEGIN
  SELECT e.kode, e.nama INTO v_kode, v_nama
    FROM public.outlet_staff s JOIN public.entitas e ON e.id = s.entitas_id
   WHERE s.id = NEW.staff_id;
  IF v_kode IS NOT NULL AND v_kode <> 'SPB' THEN
    RAISE EXCEPTION 'Kasbon belum tersedia untuk karyawan %.', v_nama;
  END IF;
  RETURN NEW;
END $$;

-- Prefiks 000_ agar jalan sebelum trg_cash_advances_00_jaga_cair (trigger berjalan urut nama).
DROP TRIGGER IF EXISTS trg_cash_advances_000_hanya_spb ON public.cash_advances;
CREATE TRIGGER trg_cash_advances_000_hanya_spb BEFORE INSERT ON public.cash_advances
  FOR EACH ROW EXECUTE FUNCTION public.cash_advances_hanya_spb();

-- 2. disburse_payroll: hanya slip SPB (patch dari definisi live 2026-12-11; satu-satunya
--    perubahan = filter entitas_id). Slip Akbar/BARMEN tetap 'unpaid' di sistem SS.
CREATE OR REPLACE FUNCTION public.disburse_payroll(p_month integer, p_year integer, p_location uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r record; n int := 0; tx uuid;
BEGIN
  IF NOT public.is_finance() THEN RAISE EXCEPTION 'forbidden: bukan finance'; END IF;

  FOR r IN
    SELECT id, total_salary
    FROM public.payroll_records
    WHERE period_month = p_month AND period_year = p_year
      AND status = 'finalized'
      AND payment_status = 'unpaid'
      AND total_salary > 0
      AND COALESCE(entitas_id, public.entitas_spb_id()) = public.entitas_spb_id()
  LOOP
    INSERT INTO public.cash_transaction (cash_location_id, direction, amount, category,
      source_type, source_id, note, status, created_by)
    VALUES (p_location, 'out', r.total_salary, format('Gaji %s/%s', p_month, p_year),
      'payroll', r.id, 'Disbursement gaji', 'pending_approval', auth.uid())
    RETURNING id INTO tx;

    UPDATE public.payroll_records
      SET payment_status = 'pending', cash_transaction_id = tx
      WHERE id = r.id;
    n := n + 1;
  END LOOP;

  RETURN n;
END;
$function$;

-- ledger_stamp_saldo: toleransi residu desimal TANPA mencabut pengecualian waste/retur.
--
-- Konteks (2026-12-04):
-- - Insiden SJ COD2E0F2 (Mitra Condet): saldo gudang 999.99999999999997424 (skala gram),
--   pengurangan 1000 -> saldo_sesudah -2.6e-17 -> ditolak guard. Residu konversi, bukan
--   kekurangan stok nyata.
-- - Patch darurat 20300256960000 (diterapkan manual, belum terstempel) menambah toleransi
--   0.0001, tetapi disalin dari versi Agustus (20300105000019) sehingga diam-diam MENCABUT:
--     1. pengecualian 'waste', 'retur_ke_pusat', 'retur_ke_vendor' dari larangan saldo minus
--        (ditambahkan 20260914160000; 364 baris waste sah bersaldo minus 5 Sep - 3 Des), dan
--     2. pesan galat sadar skala (gram dibagi faktor_tampilan agar tampil satuan besar).
--
-- Versi ini = 20260914160000 (versi yang hidup sebelum patch darurat) + toleransi residu.
--
-- Utang replay: berkas 2030 (20300105000019, 20300256960000) terurut SESUDAH berkas ini;
-- replay dari nol akan memakai versi 2030. Produksi aman selama berkas ini yang terakhir
-- diterapkan. Timestamp 2030 tidak dipakai karena ditolak migration-timestamp-lint.

CREATE OR REPLACE FUNCTION public.ledger_stamp_saldo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  new_saldo NUMERIC;
  bahan_nama TEXT;
  bahan_satuan TEXT;
  v_faktor NUMERIC;
  v_is_gram BOOLEAN;
  v_disp_saldo NUMERIC;
  v_disp_qty NUMERIC;
  c_toleransi CONSTANT NUMERIC := 0.0001;
BEGIN
  INSERT INTO stok_balance (outlet_id, bahan_baku_id, saldo, updated_at)
  VALUES (NEW.outlet_id, NEW.bahan_baku_id, NEW.qty, NOW())
  ON CONFLICT (outlet_id, bahan_baku_id)
  DO UPDATE SET saldo = stok_balance.saldo + NEW.qty, updated_at = NOW()
  RETURNING saldo INTO new_saldo;

  -- Residu desimal sangat kecil di bawah nol (sisa konversi skala) dianggap nol.
  IF new_saldo < 0 AND new_saldo >= -c_toleransi THEN
    UPDATE stok_balance SET saldo = 0
    WHERE outlet_id = NEW.outlet_id AND bahan_baku_id = NEW.bahan_baku_id;
    new_saldo := 0;
  END IF;

  NEW.saldo_sesudah := new_saldo;
  NEW.saldo_sebelum := new_saldo - NEW.qty;

  -- Pengecualian guard no-negative-balance untuk kejadian fisik nyata
  IF NEW.qty < 0
    AND NEW.saldo_sesudah < -c_toleransi
    AND NEW.tipe NOT IN ('opname_selisih', 'rejected_kiriman', 'pemakaian', 'terima_kiriman', 'waste', 'retur_ke_pusat', 'retur_ke_vendor')
  THEN
    SELECT b.nama, b.satuan, b.faktor_tampilan, public.saldo_is_gram(sb)
    INTO bahan_nama, bahan_satuan, v_faktor, v_is_gram
    FROM public.bahan_baku b
    LEFT JOIN public.stok_balance sb
      ON sb.outlet_id = NEW.outlet_id AND sb.bahan_baku_id = NEW.bahan_baku_id
    WHERE b.id = NEW.bahan_baku_id;

    IF v_is_gram AND v_faktor IS NOT NULL AND v_faktor > 0 THEN
      v_disp_saldo := trim_scale(NEW.saldo_sebelum / v_faktor);
      v_disp_qty   := trim_scale(ABS(NEW.qty) / v_faktor);
    ELSE
      v_disp_saldo := trim_scale(NEW.saldo_sebelum);
      v_disp_qty   := trim_scale(ABS(NEW.qty));
    END IF;

    RAISE EXCEPTION 'Stok "%" tidak cukup: saldo saat ini % %, pengurangan % %',
      bahan_nama, v_disp_saldo, bahan_satuan,
      v_disp_qty, bahan_satuan
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$function$;

-- Pasangan (outlet_id, bahan_baku_id) baru langsung berskala satuan kecil.
--
-- Sebelumnya `saldo_is_gram(sb)` hanya bernilai true bila sudah pernah ada baris
-- `opname_selisih` sejak 2026-08-01 20:32 WIB. Akibatnya:
-- 1. Bahan baru (seperti KULIT 16) atau outlet baru yang belum pernah opname
--    bahan itu masuk ke `to_ledger_scale` dengan hasil `NOT FOUND` -> menulis qty
--    satuan besar (mis. 10 Pack tercatat +10 di ledger) saat HQ sudah mencatat
--    -200 Pcs.
-- 2. Saat opname pertama, `finalize_opname` terpaksa menulis `opname_selisih +190`
--    sekadar untuk re-baseline 10 -> 200, sehingga riwayat terlihat surplus.
--
-- Kolom `stok_balance.skala_kecil_sejak`:
-- - NULL                          = saldo/baris lama masih berskala satuan besar
--                                   hingga opname_selisih pertama
-- - '1970-01-01 00:00:00+00'      = pasangan baru (atau sudah direpair), berskala
--                                   satuan kecil sejak awal
-- - <timestamp opname_selisih>    = pasangan lama yang sudah transisi lewat opname

ALTER TABLE public.stok_balance
  ADD COLUMN IF NOT EXISTS skala_kecil_sejak timestamptz
  DEFAULT '1970-01-01 00:00:00+00'::timestamptz;

WITH transisi AS (
  SELECT l.outlet_id, l.bahan_baku_id, MIN(l.created_at) AS t_awal
  FROM public.ledger_stok l
  WHERE l.tipe = 'opname_selisih'
    AND l.created_at >= '2026-08-01 20:32:00+07'::timestamptz
  GROUP BY l.outlet_id, l.bahan_baku_id
),
target AS (
  SELECT sb.id,
         CASE
           WHEN tr.t_awal IS NOT NULL THEN tr.t_awal
           WHEN sb.saldo = 0
                AND NOT EXISTS (
                  SELECT 1 FROM public.ledger_stok l
                  WHERE l.outlet_id = sb.outlet_id
                    AND l.bahan_baku_id = sb.bahan_baku_id
                )
             THEN '1970-01-01 00:00:00+00'::timestamptz
           ELSE NULL
         END AS sejak
  FROM public.stok_balance sb
  LEFT JOIN transisi tr
    ON tr.outlet_id = sb.outlet_id AND tr.bahan_baku_id = sb.bahan_baku_id
)
UPDATE public.stok_balance sb
SET skala_kecil_sejak = target.sejak
FROM target
WHERE sb.id = target.id;

CREATE OR REPLACE FUNCTION public.saldo_is_gram(sb stok_balance)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT sb.skala_kecil_sejak IS NOT NULL;
$function$;

CREATE OR REPLACE FUNCTION public.ledger_baris_skala_kecil(
  p_outlet_id uuid,
  p_bahan_baku_id uuid,
  p_created_at timestamp with time zone
)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (SELECT sb.skala_kecil_sejak IS NOT NULL AND p_created_at >= sb.skala_kecil_sejak
     FROM public.stok_balance sb
     WHERE sb.outlet_id = p_outlet_id
       AND sb.bahan_baku_id = p_bahan_baku_id),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION public.transisi_skala_ledger(
  p_outlet_ids uuid[],
  p_bahan_ids uuid[] DEFAULT NULL::uuid[]
)
 RETURNS TABLE(outlet_id uuid, bahan_baku_id uuid, transisi_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT sb.outlet_id, sb.bahan_baku_id, sb.skala_kecil_sejak AS transisi_at
  FROM public.stok_balance sb
  WHERE sb.outlet_id = ANY (p_outlet_ids)
    AND (p_bahan_ids IS NULL OR sb.bahan_baku_id = ANY (p_bahan_ids));
$function$;

CREATE OR REPLACE FUNCTION public.to_ledger_scale(
  p_outlet_id uuid,
  p_bahan_baku_id uuid,
  p_qty_besar numeric
)
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_is_gram BOOLEAN;
  v_faktor  NUMERIC;
BEGIN
  SELECT
    CASE WHEN sb.id IS NULL THEN TRUE ELSE public.saldo_is_gram(sb) END,
    b.faktor_tampilan
  INTO v_is_gram, v_faktor
  FROM public.bahan_baku b
  LEFT JOIN public.stok_balance sb
    ON sb.outlet_id = p_outlet_id AND sb.bahan_baku_id = b.id
  WHERE b.id = p_bahan_baku_id;

  IF NOT FOUND THEN
    RETURN p_qty_besar;
  END IF;

  IF COALESCE(v_is_gram, TRUE) AND v_faktor IS NOT NULL AND v_faktor > 0 THEN
    RETURN p_qty_besar * v_faktor;
  END IF;

  RETURN p_qty_besar;
END;
$function$;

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
  INSERT INTO stok_balance (outlet_id, bahan_baku_id, saldo, updated_at, skala_kecil_sejak)
  VALUES (NEW.outlet_id, NEW.bahan_baku_id, NEW.qty, NOW(), '1970-01-01 00:00:00+00'::timestamptz)
  ON CONFLICT (outlet_id, bahan_baku_id)
  DO UPDATE SET
    saldo = stok_balance.saldo + NEW.qty,
    updated_at = NOW(),
    skala_kecil_sejak = CASE
      WHEN stok_balance.skala_kecil_sejak IS NULL
           AND NEW.tipe = 'opname_selisih'
           AND COALESCE(NEW.created_at, NOW()) >= '2026-08-01 20:32:00+07'::timestamptz
        THEN COALESCE(NEW.created_at, NOW())
      ELSE stok_balance.skala_kecil_sejak
    END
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

CREATE OR REPLACE FUNCTION public.process_waterfall_deduction(
  p_outlet_id uuid,
  p_bahan_baku_id uuid,
  p_total_deduction numeric,
  p_catatan text,
  p_ref_order_id uuid
)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_faktor_utama  NUMERIC;
  v_sisa_kecil    NUMERIC;   -- SELALU dalam satuan kecil
  v_ada_pengganti BOOLEAN;
  v_stock         NUMERIC;
  v_is_gram       BOOLEAN;
  v_faktor        NUMERIC;
  v_stock_kecil   NUMERIC;
  v_ambil_kecil   NUMERIC;
  v_qty_ledger    NUMERIC;
  sub_rec         RECORD;
BEGIN
  IF p_total_deduction IS NULL OR p_total_deduction <= 0 THEN
    RETURN;
  END IF;

  SELECT NULLIF(COALESCE(b.faktor_tampilan, 1), 0)
    INTO v_faktor_utama
    FROM public.bahan_baku b
   WHERE b.id = p_bahan_baku_id;
  v_faktor_utama := COALESCE(v_faktor_utama, 1);

  v_sisa_kecil := p_total_deduction * v_faktor_utama;

  SELECT EXISTS (
    SELECT 1 FROM public.bahan_baku_substitusi
     WHERE bahan_baku_utama_id = p_bahan_baku_id
  ) INTO v_ada_pengganti;

  -- ---------- bahan utama ----------
  SELECT sb.saldo, saldo_is_gram(sb), NULLIF(COALESCE(b.faktor_tampilan, 1), 0)
    INTO v_stock, v_is_gram, v_faktor
    FROM public.stok_balance sb
    JOIN public.bahan_baku b ON b.id = sb.bahan_baku_id
   WHERE sb.outlet_id = p_outlet_id
     AND sb.bahan_baku_id = p_bahan_baku_id;

  IF NOT FOUND THEN
    v_stock := 0; v_is_gram := true; v_faktor := v_faktor_utama;
  END IF;
  v_stock   := COALESCE(v_stock, 0);
  v_is_gram := COALESCE(v_is_gram, true);
  v_faktor  := COALESCE(v_faktor, 1);

  v_stock_kecil := CASE WHEN v_is_gram THEN v_stock ELSE v_stock * v_faktor END;

  IF NOT v_ada_pengganti OR v_stock_kecil >= v_sisa_kecil THEN
    v_ambil_kecil := v_sisa_kecil;
    v_sisa_kecil  := 0;
  ELSIF v_stock_kecil > 0 THEN
    v_ambil_kecil := v_stock_kecil;
    v_sisa_kecil  := v_sisa_kecil - v_stock_kecil;
  ELSE
    v_ambil_kecil := 0;
  END IF;

  IF v_ambil_kecil > 0 THEN
    v_qty_ledger := CASE WHEN v_is_gram THEN v_ambil_kecil ELSE v_ambil_kecil / v_faktor END;
    INSERT INTO public.ledger_stok (
      outlet_id, bahan_baku_id, tipe, qty, catatan, ref_order_id, created_at
    ) VALUES (
      p_outlet_id, p_bahan_baku_id, 'pemakaian', -v_qty_ledger, p_catatan, p_ref_order_id, NOW()
    );
  END IF;

  -- ---------- bahan pengganti, urut prioritas ----------
  FOR sub_rec IN
    SELECT bahan_baku_pengganti_id
      FROM public.bahan_baku_substitusi
     WHERE bahan_baku_utama_id = p_bahan_baku_id
     ORDER BY urutan ASC
  LOOP
    EXIT WHEN v_sisa_kecil <= 0;

    SELECT sb.saldo, saldo_is_gram(sb), NULLIF(COALESCE(b.faktor_tampilan, 1), 0)
      INTO v_stock, v_is_gram, v_faktor
      FROM public.stok_balance sb
      JOIN public.bahan_baku b ON b.id = sb.bahan_baku_id
     WHERE sb.outlet_id = p_outlet_id
       AND sb.bahan_baku_id = sub_rec.bahan_baku_pengganti_id;

    CONTINUE WHEN NOT FOUND;

    v_stock   := COALESCE(v_stock, 0);
    v_is_gram := COALESCE(v_is_gram, false);
    v_faktor  := COALESCE(v_faktor, 1);

    v_stock_kecil := CASE WHEN v_is_gram THEN v_stock ELSE v_stock * v_faktor END;
    CONTINUE WHEN v_stock_kecil <= 0;

    v_ambil_kecil := LEAST(v_stock_kecil, v_sisa_kecil);
    v_sisa_kecil  := v_sisa_kecil - v_ambil_kecil;

    v_qty_ledger := CASE WHEN v_is_gram THEN v_ambil_kecil ELSE v_ambil_kecil / v_faktor END;
    INSERT INTO public.ledger_stok (
      outlet_id, bahan_baku_id, tipe, qty, catatan, ref_order_id, created_at
    ) VALUES (
      p_outlet_id, sub_rec.bahan_baku_pengganti_id, 'pemakaian', -v_qty_ledger,
      p_catatan, p_ref_order_id, NOW()
    );
  END LOOP;

  -- ---------- sisa dipaksa ke bahan utama (boleh minus) ----------
  IF v_sisa_kecil > 0 THEN
    SELECT saldo_is_gram(sb), NULLIF(COALESCE(b.faktor_tampilan, 1), 0)
      INTO v_is_gram, v_faktor
      FROM public.stok_balance sb
      JOIN public.bahan_baku b ON b.id = sb.bahan_baku_id
     WHERE sb.outlet_id = p_outlet_id
       AND sb.bahan_baku_id = p_bahan_baku_id;

    IF NOT FOUND THEN
      v_is_gram := true; v_faktor := v_faktor_utama;
    END IF;
    v_is_gram := COALESCE(v_is_gram, true);
    v_faktor  := COALESCE(v_faktor, 1);

    v_qty_ledger := CASE WHEN v_is_gram THEN v_sisa_kecil ELSE v_sisa_kecil / v_faktor END;
    INSERT INTO public.ledger_stok (
      outlet_id, bahan_baku_id, tipe, qty, catatan, ref_order_id, created_at
    ) VALUES (
      p_outlet_id, p_bahan_baku_id, 'pemakaian', -v_qty_ledger, p_catatan, p_ref_order_id, NOW()
    );
    v_sisa_kecil := 0;
  END IF;
END;
$function$;

-- Masa RAB MITRA CONDET diperpanjang 4 Des -> 31 Des 2026 (keputusan owner 9 Des 2026):
-- RAB berlaku sampai akhir bulan grand opening; endorsement & lembur ikut RAB.
-- Sekali jalan: gagal bila aturan tidak lagi dalam keadaan awal.
-- Pembalikan ada di bagian bawah berkas.
DO $$
DECLARE
  v_outlet constant uuid := '39a58490-4cfb-4123-b099-f9c65e8b656d';
  v_kecuali text[];
  v_kas_n bigint; v_kas_rp numeric; v_kas_n2 bigint; v_kas_rp2 numeric;
  v_exp_n int; v_exp_rp numeric; v_pce_n int; v_pce_rp numeric; v_sisa int;
BEGIN
  UPDATE rab_outlet_otomatis
     SET berlaku_sampai = DATE '2026-12-31',
         catatan = 'Wizard Pembukaan Outlet; diperpanjang ke akhir bulan grand opening (keputusan owner 9 Des 2026)'
   WHERE outlet_id = v_outlet AND berlaku_sampai = DATE '2026-12-04'
  RETURNING kategori_kecuali INTO v_kecuali;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Aturan RAB Condet tidak dalam keadaan awal (s.d. 4 Des)';
  END IF;

  SELECT count(*), coalesce(sum(amount), 0) INTO v_kas_n, v_kas_rp
    FROM cash_transaction WHERE outlet_id = v_outlet AND status <> 'void';

  -- Trigger rab_otomatis_terapkan yang mengubah category/type.
  WITH u AS (
    UPDATE expenses SET type = type
     WHERE outlet_id = v_outlet AND type = 'expense' AND payment_source <> 'cash_drawer'
       AND expense_date BETWEEN DATE '2026-12-05' AND DATE '2026-12-31'
       AND NOT lower(category) = ANY (v_kecuali)
    RETURNING type, amount
  )
  SELECT count(*) FILTER (WHERE type = 'rab'), coalesce(sum(amount) FILTER (WHERE type = 'rab'), 0)
    INTO v_exp_n, v_exp_rp FROM u;

  WITH u AS (
    UPDATE petty_cash_expenses SET kategori_asal = coalesce(kategori_asal, category)
     WHERE outlet_id = v_outlet AND type = 'expense' AND deleted_at IS NULL
       AND expense_date BETWEEN DATE '2026-12-05' AND DATE '2026-12-31'
       AND NOT lower(category) = ANY (v_kecuali)
    RETURNING type, amount
  )
  SELECT count(*) FILTER (WHERE type = 'rab'), coalesce(sum(amount) FILTER (WHERE type = 'rab'), 0)
    INTO v_pce_n, v_pce_rp FROM u;

  SELECT count(*), coalesce(sum(amount), 0) INTO v_kas_n2, v_kas_rp2
    FROM cash_transaction WHERE outlet_id = v_outlet AND status <> 'void';

  SELECT count(*) INTO v_sisa FROM (
    SELECT category FROM expenses
     WHERE outlet_id = v_outlet AND type = 'expense' AND expense_date >= DATE '2026-12-05'
    UNION ALL
    SELECT category FROM petty_cash_expenses
     WHERE outlet_id = v_outlet AND type = 'expense' AND deleted_at IS NULL AND expense_date >= DATE '2026-12-05'
  ) s WHERE NOT lower(category) = ANY (v_kecuali);

  IF (v_exp_n, v_exp_rp, v_pce_n, v_pce_rp) IS DISTINCT FROM (1, 250000::numeric, 3, 232000::numeric) THEN
    RAISE EXCEPTION 'ASERSI GAGAL: expenses %/%, kas kecil %/%', v_exp_n, v_exp_rp, v_pce_n, v_pce_rp;
  END IF;
  IF (v_kas_n, v_kas_rp) IS DISTINCT FROM (v_kas_n2, v_kas_rp2) THEN
    RAISE EXCEPTION 'ASERSI GAGAL: transaksi rekening bergeser %/% -> %/%', v_kas_n, v_kas_rp, v_kas_n2, v_kas_rp2;
  END IF;
  IF v_sisa <> 0 THEN
    RAISE EXCEPTION 'ASERSI GAGAL: % baris sejak 5 Des masih OPEX padahal tidak dikecualikan', v_sisa;
  END IF;
END $$;

-- PEMBALIKAN (jalankan manual bila perlu):
-- UPDATE rab_outlet_otomatis SET berlaku_sampai = DATE '2026-12-04'
--  WHERE outlet_id = '39a58490-4cfb-4123-b099-f9c65e8b656d';
-- UPDATE expenses SET category = 'endorsement', type = 'expense'
--  WHERE id = '44b80d50-8582-44f2-b9a1-972dd5e87fe6';
-- UPDATE petty_cash_expenses SET category = kategori_asal, type = 'expense'
--  WHERE outlet_id = '39a58490-4cfb-4123-b099-f9c65e8b656d' AND kategori_asal IS NOT NULL
--    AND type = 'rab' AND expense_date = DATE '2026-12-05';

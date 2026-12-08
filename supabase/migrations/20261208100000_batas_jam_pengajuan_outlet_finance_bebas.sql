-- ============================================================================
-- Batas jam pengajuan outlet tetap, approval Finance tanpa batas waktu
-- ============================================================================
-- Keputusan owner 8 Des 2026:
-- 1. Pengajuan top up petty cash (outlet): tetap 09:00–16:00 WIB (tidak diubah).
-- 2. Pengajuan pengeluaran outlet (POS, `add_petty_cash`): 06:00–20:00 WIB
--    (sebelumnya 06:00–21:00 WIB).
-- 3. Approval Finance TIDAK dibatasi waktu:
--    - `finance_process_petty_cash_custom` tak lagi menolak lewat 17:00 WIB
--      maupun pengajuan dari hari sebelumnya.
--    - Job pg_cron auto-batal 17:00 WIB dihapus, sehingga pengajuan tetap
--      menunggu di Hub Approval sampai diproses Finance.
--    - Teks push "Batas proses pukul 17:00 WIB" dibuang.
--    `review_petty_cash_expense` memang tidak pernah dibatasi jam.
--
-- Fungsi di-patch terarah dari definisi live (pg_get_functiondef + replace),
-- bukan disalin ulang, agar bagian lain fungsi tidak ikut tergeser.
-- Fungsi `batal_otomatis_topup_petty_cash_lewat_batas` dan jalur darurat
-- dibiarkan ada (tak dipanggil lagi).
-- ============================================================================

SET LOCAL lock_timeout = '10s';

-- 1. Pengeluaran outlet: tutup 20:00 WIB
DO $$
DECLARE
  v_def text;
  v_baru text;
BEGIN
  SELECT pg_get_functiondef('public.add_petty_cash(text, numeric, text, text, uuid)'::regprocedure) INTO v_def;
  IF v_def LIKE '%TIME ''20:00:00''%' AND v_def NOT LIKE '%21:00%' THEN
    RAISE NOTICE 'add_petty_cash sudah 20:00, dilewati';
    RETURN;
  END IF;
  v_baru := replace(v_def, 'TIME ''21:00:00''', 'TIME ''20:00:00''');
  v_baru := replace(v_baru, '06:00 hingga 21:00 WIB', '06:00 hingga 20:00 WIB');
  IF v_baru LIKE '%21:00%' OR v_baru NOT LIKE '%TIME ''20:00:00''%' THEN
    RAISE EXCEPTION 'Patch add_petty_cash gagal: pola 21:00 tidak sesuai harapan';
  END IF;
  EXECUTE v_baru;
END $$;

-- 2. Pencairan top up Finance: buang batas 17:00 WIB & larangan hari sebelumnya
DO $$
DECLARE
  v_def text;
  v_baru text;
BEGIN
  SELECT pg_get_functiondef('public.finance_process_petty_cash_custom(uuid, text, text, uuid, text, numeric, text)'::regprocedure) INTO v_def;
  IF v_def NOT LIKE '%17:00%' AND v_def NOT LIKE '%hari sebelumnya%' THEN
    RAISE NOTICE 'finance_process_petty_cash_custom sudah tanpa batas jam, dilewati';
    RETURN;
  END IF;
  -- Komentar lama dulu, lalu blok kode. Pola blok diawali tanpa kuantor dan
  -- kuantor pertamanya non-greedy (aturan ARE Postgres: kuantor pertama
  -- menentukan sifat seluruh pola), jadi berhenti di END IF; terdekat.
  v_baru := regexp_replace(v_def, '--[^\n]*17:00 WIB[^\n]*\n', '', 'g');
  v_baru := regexp_replace(
    v_baru,
    'v_now_wib := NOW\(\) AT TIME ZONE ''Asia/Jakarta'';.*?TIME ''17:00:00'' THEN.*?END IF;',
    '',
    ''
  );
  IF v_baru = v_def OR v_baru LIKE '%17:00%' OR v_baru LIKE '%hari sebelumnya%'
     OR v_baru NOT LIKE '%Bukti transfer/serah uang wajib dilampirkan%'
     OR v_baru NOT LIKE '%kas_pencatat_ok()%' THEN
    RAISE EXCEPTION 'Patch finance_process_petty_cash_custom gagal: blok batas jam tidak terhapus bersih';
  END IF;
  EXECUTE v_baru;
END $$;

-- 3. Teks push top up baru ke Finance: tanpa batas proses
DO $$
DECLARE
  v_def text;
  v_baru text;
BEGIN
  SELECT pg_get_functiondef('public.petty_cash_topup_push_baru()'::regprocedure) INTO v_def;
  IF v_def NOT LIKE '%17:00%' THEN
    RETURN;
  END IF;
  v_baru := replace(v_def, ' || ''. Batas proses pukul 17:00 WIB.''', '');
  IF v_baru LIKE '%17:00%' THEN
    RAISE EXCEPTION 'Patch petty_cash_topup_push_baru gagal';
  END IF;
  EXECUTE v_baru;
END $$;

-- 4. Hapus job auto-batal 17:00 WIB
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname IN ('petty-cash-topup-auto-batal-16wib', 'petty-cash-topup-auto-batal-17wib');
  END IF;
END $$;

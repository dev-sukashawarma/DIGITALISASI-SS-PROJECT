-- Rapikan modal awal petty cash Condet (4 & 5 Des 2026), keputusan user 10 Des 2026.
--
-- Dua top-up manual (500 rb "Saldo Awal", 700 rb "Kas Masuk") sudah menambah
-- saldo petty cash outlet tetapi tanpa sumber rekening. Finance mencatat
-- transfer yang sama sebagai pengeluaran pusat "Petty Cash Condet" (jadi RAB)
-- → RAB Condet terhitung dua kali dengan belanja crew dari uang itu.
--
-- Perbaikan: potongan Rekening Petty Cash pusat dipindah dari
-- `expense_pusat` ke `petty_cash_topup` (jumlah & waktu sama → saldo pusat
-- tidak berubah), lalu dua baris pengeluaran dihapus (trigger
-- expenses_sinkron_kas mem-void cash_transaction-nya).
-- Karawaci (300 rb, 6 Nov) & Tole (400 rb, 13 Nov) dibiarkan: November sudah closing.
-- Idempoten.

DO $$
DECLARE
  c_lokasi constant uuid := 'b0955381-0040-4c0e-9a11-5e70a0000002'; -- Rekening Petty Cash 0955381004
  c_outlet constant uuid := '39a58490-4cfb-4123-b099-f9c65e8b656d'; -- MITRA CONDET
  r record;
  v_ct record;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('52fc50ad-f0e7-4d5a-9cde-7ec26d48e899'::uuid, '2f53698b-54ea-47d3-9aa7-8ae8907b9829'::uuid, 500000::numeric),
      ('b0bb9ee7-4060-4776-9507-87c2933da638'::uuid, '0d2c4f91-e6d2-48e4-85d1-99ba70bcb47e'::uuid, 700000::numeric)
    ) AS t(topup_id, expense_id, nominal)
  LOOP
    SELECT * INTO v_ct FROM public.cash_transaction
    WHERE source_type = 'expense_pusat' AND source_id = r.expense_id AND status = 'paid';

    IF NOT FOUND THEN
      CONTINUE; -- sudah dirapikan
    END IF;
    IF v_ct.amount <> r.nominal OR v_ct.cash_location_id <> c_lokasi THEN
      RAISE EXCEPTION 'Transaksi kas pengeluaran % tidak sesuai harapan (nominal %, lokasi %)', r.expense_id, v_ct.amount, v_ct.cash_location_id;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.petty_cash_topups
      WHERE id = r.topup_id AND outlet_id = c_outlet AND amount = r.nominal AND status = 'forwarded_by_leader'
    ) THEN
      RAISE EXCEPTION 'Top-up % tidak sesuai harapan', r.topup_id;
    END IF;

    UPDATE public.petty_cash_topups
    SET disbursed_from_cash_location_id = c_lokasi
    WHERE id = r.topup_id AND disbursed_from_cash_location_id IS NULL;

    IF NOT EXISTS (
      SELECT 1 FROM public.cash_transaction
      WHERE source_type = 'petty_cash_topup' AND source_id = r.topup_id AND status <> 'void'
    ) THEN
      INSERT INTO public.cash_transaction (
        cash_location_id, amount, direction, source_type, source_id, note, proof_url,
        occurred_at, created_by, status, outlet_id
      ) VALUES (
        c_lokasi, r.nominal, 'out', 'petty_cash_topup', r.topup_id,
        'Modal Awal Petty Cash Outlet (transfer) — dipindah dari pengeluaran "Petty Cash Condet"',
        v_ct.proof_url, v_ct.occurred_at, v_ct.created_by, 'paid', c_outlet
      );
    END IF;

    DELETE FROM public.expenses WHERE id = r.expense_id;
  END LOOP;
END $$;

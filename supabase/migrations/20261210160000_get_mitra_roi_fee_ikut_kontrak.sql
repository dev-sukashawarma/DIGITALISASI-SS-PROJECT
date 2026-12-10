-- Fee manajemen outlet belum BEP mengikuti tarif kontrak (keputusan user 10 Des 2026).
--
-- `mitra_investments.management_fee` diisi wizard pembukaan outlet (Condet &
-- Sukmajaya 5%), tetapi sejak aturan September 2026 kode & get_mitra_roi()
-- memakai angka tetap 3%. Kini: tarif kontrak bila > 0, selain itu 3%.
-- Pasangan TS: resolveMitraPolicy (lib/mitraPolicy.ts, 4 salinan).
--
-- Patch terarah (pg_get_functiondef + replace + asersi), BUKAN salin ulang:
-- fungsi ini wajib mempertahankan `type <> 'rab'` (lihat CLAUDE.md).

DO $$
DECLARE
  v_def text := pg_get_functiondef('public.get_mitra_roi'::regproc);
  v_lama constant text := 'then case when t.is_bep_kebijakan then 0 else 3 end';
  v_baru constant text := 'then case when t.is_bep_kebijakan then 0 else coalesce(nullif(t.fee_historis, 0), 3) end';
BEGIN
  IF position(v_baru IN v_def) > 0 THEN
    RETURN; -- sudah terpasang
  END IF;
  IF (length(v_def) - length(replace(v_def, v_lama, ''))) / length(v_lama) <> 1 THEN
    RAISE EXCEPTION 'get_mitra_roi: pola fee 3%% tidak ditemukan tepat satu kali, batalkan';
  END IF;
  EXECUTE replace(v_def, v_lama, v_baru);

  v_def := pg_get_functiondef('public.get_mitra_roi'::regproc);
  IF position(v_baru IN v_def) = 0 THEN
    RAISE EXCEPTION 'get_mitra_roi: patch fee tidak terpasang';
  END IF;
  IF position('<> ''rab''' IN v_def) = 0 THEN
    RAISE EXCEPTION 'get_mitra_roi: penyaring type <> rab hilang';
  END IF;
END $$;

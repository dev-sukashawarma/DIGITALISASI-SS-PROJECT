-- Jurnal Rekonsiliasi: skala satuan per BARIS ledger, bukan per pasangan (outlet, bahan).
--
-- Skala baris ledger mengikuti aturan saldo_is_gram(): baris sebelum opname_selisih
-- PERTAMA sejak 2026-08-01 20:32 WIB berskala satuan besar, sesudahnya satuan kecil.
-- Jurnal dulu memakai saldo_is_gram() HARI INI untuk semua baris periode, sehingga
-- kiriman stok awal outlet baru (tercatat satuan besar sebelum opname pertama) terbaca
-- sebagai satuan kecil begitu outlet itu sudah opname (Mitra Condet: AYAM 60 Kg tampil
-- "60 gram").
--
-- Fungsi ini mengembalikan waktu transisi itu per pasangan; NULL = belum pernah
-- opname_selisih sejak batas (semua baris satuan besar). Hanya membaca; SECURITY
-- INVOKER sehingga tunduk RLS stok_balance & ledger_stok pemanggil.

CREATE OR REPLACE FUNCTION public.transisi_skala_ledger(
  p_outlet_ids uuid[],
  p_bahan_ids uuid[] DEFAULT NULL
)
RETURNS TABLE (outlet_id uuid, bahan_baku_id uuid, transisi_at timestamptz)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $function$
  SELECT sb.outlet_id, sb.bahan_baku_id, t.created_at
  FROM public.stok_balance sb
  LEFT JOIN LATERAL (
    SELECT l.created_at
    FROM public.ledger_stok l
    WHERE l.outlet_id = sb.outlet_id
      AND l.bahan_baku_id = sb.bahan_baku_id
      AND l.tipe = 'opname_selisih'
      AND l.created_at >= '2026-08-01 20:32:00+07'::timestamptz
    ORDER BY l.created_at
    LIMIT 1
  ) t ON true
  WHERE sb.outlet_id = ANY (p_outlet_ids)
    AND (p_bahan_ids IS NULL OR sb.bahan_baku_id = ANY (p_bahan_ids));
$function$;

REVOKE ALL ON FUNCTION public.transisi_skala_ledger(uuid[], uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transisi_skala_ledger(uuid[], uuid[]) TO authenticated, service_role;

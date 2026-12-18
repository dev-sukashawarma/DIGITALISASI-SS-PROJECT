-- Setoran tunai (Setor Langsung) boleh ke rekening pusat aktif MANA PUN (permintaan user 18 Des 2026).
-- Sebab: "Rekening Bahan Baku Tunai" dinonaktifkan 17 Des 2026, sehingga setoran tunai tak punya tujuan.
-- Setoran transfer tetap hanya ke Rekening Utama (bank).
-- Pemakai fungsi ini: hanya record_cash_deposit (dicek 18 Des 2026). Badan record_cash_deposit tidak diubah;
-- kategori tetap ditentukan jenis rekening (bank → 'Setoran Bank', cash → 'Setoran Tunai').

CREATE OR REPLACE FUNCTION public.kas_tujuan_setoran_ok(p_location uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.cash_location
                  WHERE id = p_location AND is_active
                    AND grup IN ('utama', 'bahan_baku', 'petty_cash'));
$function$;

REVOKE EXECUTE ON FUNCTION public.kas_tujuan_setoran_ok(uuid) FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.kas_tujuan_setoran_ok(uuid) IS
  'Tujuan setoran outlet sah = rekening pusat aktif (grup utama/bahan_baku/petty_cash). UI: transfer → Rekening Utama; tunai → pilih rekening pusat aktif. 18 Des 2026.';

-- Promo 12.12 (12 Des 2026): keputusan owner — Chick N Chips ikut memicu
-- hadiah B1G1 kelipatan, sama seperti Shawarma & Suka Suka (Suka Sosis sudah
-- termasuk karena kategorinya "Suka Suka").
--
-- Satu-satunya pemakai fungsi ini: apply_buy_x_get_y_redemption (hitung kuota).
-- Padanannya di app: admin-dashboard lib/promoEligibility.ts isMainShawarmaMenu,
-- marcom menu/promo/actions.ts isMainShawarma, POS native BuyOneGetOneRules.isMainShawarmaMenu.
-- Atribut SECURITY DEFINER + search_path dipertahankan apa adanya.

CREATE OR REPLACE FUNCTION public.is_main_shawarma_menu_item(p_menu_item_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.menu_items mi
    LEFT JOIN public.categories c ON c.id = mi.category_id
    WHERE mi.id = p_menu_item_id
      AND NOT coalesce(mi.is_package, false)
      AND coalesce(mi.price, 0) > 0
      AND (
        lower(trim(coalesce(c.name, ''))) LIKE '%shawarma%'
        OR lower(trim(coalesce(c.name, ''))) = 'suka suka'
        OR lower(trim(coalesce(c.name, ''))) = 'chick n chips'
      )
  );
$function$;

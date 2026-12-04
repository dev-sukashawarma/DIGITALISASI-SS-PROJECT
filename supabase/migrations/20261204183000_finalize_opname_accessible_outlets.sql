-- 20261204183000_finalize_opname_accessible_outlets.sql
--
-- PERBAIKAN: Android SuperApp (OpnameRepository.finalisasi & setujui) memanggil
-- RPC `finalize_opname` langsung lewat PostgREST dengan JWT user (auth.uid()
-- terisi). Simpan draft & upsert item berhasil karena RLS tabel `opname` dan
-- `opname_item` sudah memakai `public.accessible_outlet_ids()`, tetapi
-- `finalize_opname` masih memakai cek lama:
--
--   SELECT 1 FROM outlet_staff WHERE id = v_caller AND outlet_id = v_outlet
--
-- Akibatnya:
--   1. Leader / korlap / area manager / crew multi-outlet (staff_outlets)
--      gagal finalisasi di outlet binaan (mis. Ilham di MITRA PEKAYON,
--      2 Des 2026: "not authorized for this outlet").
--   2. Kru BKO (emergency_crew_assignments) gagal finalisasi di outlet BKO.
--   3. Role global (admin/owner/spv/kitchen/regional_manager/developer) gagal
--      finalisasi lintas outlet lewat mobile app.
--   4. Staff berstatus inactive tidak ikut tertahan cek lama.
--   5. `approve_opname()` ikut terkena imbas saat dipanggil dari mobile karena
--      di dalamnya memanggil `PERFORM finalize_opname(p_opname_id)`.
--
-- SOLUSI:
--   Ganti guard `v_caller` di `public.finalize_opname` agar mendelegasikan
--   pengecekan akses ke `public.accessible_outlet_ids()` — satu sumber
--   kebenaran yang sama dengan RLS (sudah mengecek status='active' &
--   COALESCE(is_active, true), role global, staff_outlets, home outlet,
--   mitra_profiles, dan emergency_crew_assignments hari ini).
--
--   Seluruh logika finalisasi sadar-skala dari 20300128000000 (re-baseline
--   untuk baris non-gram, selisih apa adanya untuk gram-scale, penguncian
--   FOR UPDATE, serta service_role bypass saat v_caller IS NULL) dipertahankan
--   100% tanpa perubahan.
--
-- CATATAN: Semula bernomor 20300256600000 (ditolak migration-timestamp-lint), diganti 2026-12-04;
--          versi 2030 tetap tercatat di schema_migrations. Utang replay: 20300128000000 terurut sesudahnya.
--          Jangan edit 20300128000000_finalize_opname_sadar_skala.sql.

CREATE OR REPLACE FUNCTION public.finalize_opname(p_opname_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_outlet   UUID;
  v_status   TEXT;
  v_caller   UUID := auth.uid();
  v_saldo    NUMERIC;
  v_is_gram  BOOLEAN;
  v_delta    NUMERIC;
  v_ada      BOOLEAN;
  r RECORD;
BEGIN
  SELECT outlet_id, status INTO v_outlet, v_status
    FROM opname WHERE id = p_opname_id FOR UPDATE;

  IF v_outlet IS NULL THEN
    RAISE EXCEPTION 'opname % not found', p_opname_id;
  END IF;
  IF v_status = 'finalized' THEN
    RAISE EXCEPTION 'opname % already finalized', p_opname_id;
  END IF;

  IF v_caller IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.accessible_outlet_ids() AS a(outlet_id)
    WHERE a.outlet_id = v_outlet
  ) THEN
    RAISE EXCEPTION 'not authorized for this outlet';
  END IF;

  FOR r IN
    SELECT bahan_baku_id, qty_fisik, selisih
    FROM opname_item
    WHERE opname_id = p_opname_id
      AND qty_fisik IS NOT NULL
  LOOP
    SELECT sb.saldo, public.saldo_is_gram(sb), TRUE
      INTO v_saldo, v_is_gram, v_ada
    FROM public.stok_balance sb
    WHERE sb.outlet_id = v_outlet
      AND sb.bahan_baku_id = r.bahan_baku_id;

    IF NOT FOUND THEN
      -- Belum punya baris saldo: hitungan fisik langsung jadi saldo pertama.
      v_delta := r.qty_fisik;
    ELSIF v_is_gram THEN
      -- Sudah berskala satuan kecil: perilaku lama, tidak diubah.
      v_delta := r.selisih;
    ELSE
      -- Masih berskala satuan besar: re-baseline ke hitungan fisik,
      -- sekaligus mengonversi barisnya.
      v_delta := r.qty_fisik - COALESCE(v_saldo, 0);
    END IF;

    IF v_delta IS NOT NULL AND v_delta <> 0 THEN
      INSERT INTO ledger_stok (
        outlet_id, bahan_baku_id, tipe, qty, ref_opname_id, created_by, catatan
      ) VALUES (
        v_outlet, r.bahan_baku_id, 'opname_selisih', v_delta,
        p_opname_id, v_caller, 'Auto dari finalize opname'
      );
    END IF;
  END LOOP;

  UPDATE opname SET status = 'finalized', updated_at = NOW() WHERE id = p_opname_id;
END;
$function$;

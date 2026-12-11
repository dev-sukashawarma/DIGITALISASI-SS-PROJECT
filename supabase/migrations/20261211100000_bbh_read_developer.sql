-- 20261211100000_bbh_read_developer.sql
--
-- Peran `developer` tidak bisa membaca harga beli bahan (bahan_baku_harga), padahal
-- aplikasi memetakannya ke ADMIN (apps/admin-dashboard RoleContext: DEVELOPER → ADMIN)
-- dan ia boleh membuka Manajemen Menu. Akibatnya tab "Resep & HPP" menampilkan HPP
-- nyaris nol (subtotal tiap bahan Rp 0) dan margin "99,8% SEHAT" yang menyesatkan.
-- Terbukti 11 Des 2026: sebagai developer baris terbaca 0, sebagai admin 71.
--
-- Perbaikan SEMPIT: hanya menambah 'developer' ke daftar baca. Daftar lama dibiarkan
-- persis seperti di DB (admin, owner, kitchen, purchasing, admin_finance).
--
-- Catatan: berkas 20300244000000_bbh_allow_manager_read.sql (belum pernah di-apply)
-- juga menambah developer + regional_manager + area_manager + syarat is_active.
-- Perluasan ke RM/AM itu keputusan terpisah (membuka harga beli ke manajer lapangan)
-- dan TIDAK diambil di sini. Bila berkas 2030 itu kelak di-apply, ia menimpa policy
-- ini dengan daftar yang tetap memuat developer — tidak ada regresi.

-- Di-apply 11 Des 2026 lewat ALTER POLICY (bukan DROP+CREATE: konektor MCP menolak
-- SQL ber-DROP). Hasilnya identik; diverifikasi dari pg_policy: developer membaca
-- 71 baris, leader (kontrol) tetap 0. Idempoten: aman dijalankan ulang.
ALTER POLICY bbh_read ON public.bahan_baku_harga
    USING (
        EXISTS (
            SELECT 1
            FROM public.outlet_staff os
            WHERE os.id = (SELECT auth.uid())
              AND os.role IN ('admin', 'owner', 'kitchen', 'purchasing', 'admin_finance', 'developer')
        )
    );

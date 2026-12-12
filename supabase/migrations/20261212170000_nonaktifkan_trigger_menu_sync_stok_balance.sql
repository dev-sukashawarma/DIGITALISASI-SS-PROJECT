-- Nonaktifkan trigger mati trg_stok_balance_menu_sync (insiden DB beku 12 Des 2026).
--
-- Sejak 20260716000005_remove_auto_disable, process_menu_sync_queue() hanya
-- `DELETE FROM menu_sync_queue`: tidak ada lagi yang membaca antrean itu.
-- Trigger tetap berjalan di SETIAP perubahan saldo stok_balance: loop resep,
-- INSERT ±20 baris ke menu_sync_queue, lalu menghapus seluruh tabel. Itu
-- penulisan percuma (55.831 insert tercatat) yang juga membuat transaksi antar
-- outlet saling mengunci di tabel yang sama.
--
-- Pembaca menu_sync_queue (dicek 12 Des 2026): hanya trg_queue_menu_sync()
-- dan process_menu_sync_queue(); tidak ada view, cron, atau app. Edge function
-- auto-toggle-menu memanggil process_menu_sync_queue() (cuma DELETE), tetap aman.
-- order_online_menu_sync_queue adalah tabel lain, tidak terkait.
--
-- Fungsi & tabel sengaja dibiarkan (rollback cukup ENABLE TRIGGER):
--   ALTER TABLE public.stok_balance ENABLE TRIGGER trg_stok_balance_menu_sync;

SET lock_timeout = '5s';

ALTER TABLE public.stok_balance DISABLE TRIGGER trg_stok_balance_menu_sync;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.stok_balance'::regclass
      AND tgname = 'trg_stok_balance_menu_sync'
      AND tgenabled = 'D'
  ) THEN
    RAISE EXCEPTION 'trg_stok_balance_menu_sync belum nonaktif';
  END IF;
END $$;

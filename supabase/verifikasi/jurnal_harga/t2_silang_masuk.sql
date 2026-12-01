-- Cek silang independen Jurnal Rekonsiliasi (harga surat jalan), baca saja.
-- Nilai barang masuk via surat jalan = Σ qty diterima × harga_snapshot dokumen,
-- dihitung langsung dari surat_jalan_item (tanpa kode aplikasi).
-- Sampel: Empang, sesi opname 20 Nov 2026 (jendela = tutup opname 19 Nov s/d 20 Nov).
-- Hasil 30 Nov 2026: AYAM 1.980.000 · FOIL 7,6M 421.978 · KENTANG 720.000 · SAOS CABE 244.000
-- -> harus sama dengan masuk_rp Jurnal untuk sesi itu (toleransi Rp 1 per baris SJ).
with masuk as (
  select l.bahan_baku_id, l.ref_shipment_id, sum(l.qty) qty_ledger
  from ledger_stok l
  where l.outlet_id = '550e8400-e29b-41d4-a716-446655440002'
    and l.created_at >= '2026-11-19T23:02:15.131624+07:00' and l.created_at <= '2026-11-20T23:02:19.7857+07:00'
    and l.tipe = 'terima_kiriman' and l.qty > 0
  group by 1, 2)
select b.nama, sum(m.qty_ledger) qty_ledger,
  round(sum((select sum(coalesce(i.qty_terima, i.qty_dikirim) * i.harga_snapshot) from surat_jalan_item i
             where i.surat_jalan_id = m.ref_shipment_id and i.bahan_baku_id = m.bahan_baku_id))) nilai_sj
from masuk m join bahan_baku b on b.id = m.bahan_baku_id
where b.nama in ('AYAM','KENTANG','SAOS CABE','FOIL 7,6M')
group by b.nama order by 1;

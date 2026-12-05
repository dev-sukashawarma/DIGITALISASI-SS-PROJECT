import { useQuery } from '@tanstack/react-query'
import { createSupabaseBrowserClient } from '@suka/auth'
import { tanggalWib } from '@/lib/pembelian/perubahanHarga'
import type { BarisPembelian } from '@/lib/pembelian/ringkasanPembelian'

const supabase = createSupabaseBrowserClient()

const HALAMAN = 1000
const STATUS_DITERIMA = ['diterima_lengkap', 'sebagian_diterima']

/**
 * Semua item PO yang sudah diterima (sumber kedua tab Laporan Pembelian).
 * Seluruh riwayat diambil karena pembanding harga bisa lebih tua dari rentang
 * yang dilihat. Dipaginasi: PostgREST membatasi 1.000 baris per permintaan.
 */
export function useRiwayatPembelian() {
  return useQuery<BarisPembelian[]>({
    queryKey: ['riwayat-pembelian'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const hasil: BarisPembelian[] = []
      for (let dari = 0; ; dari += HALAMAN) {
        const { data, error } = await supabase
          .from('purchase_order_item')
          .select(
            'id, bahan_baku_id, qty_terima, harga_terima, subtotal, ' +
              'bahan_baku(nama, satuan, satuan_diganti_at), ' +
              'purchase_order!inner(id, nomor_po, tanggal_po, created_at, diverifikasi_at, supplier_id, supplier_nama, status)',
          )
          .in('purchase_order.status', STATUS_DITERIMA)
          .not('harga_terima', 'is', null)
          .not('qty_terima', 'is', null)
          .order('id')
          .range(dari, dari + HALAMAN - 1)
        if (error) throw error
        for (const r of (data ?? []) as any[]) {
          const po = r.purchase_order
          const harga = Number(r.harga_terima)
          const qty = Number(r.qty_terima)
          hasil.push({
            id: r.id,
            bahan_baku_id: r.bahan_baku_id,
            nama: r.bahan_baku?.nama ?? r.bahan_baku_id,
            satuan: r.bahan_baku?.satuan ?? '',
            satuan_diganti_at: r.bahan_baku?.satuan_diganti_at ?? null,
            harga_terima: harga,
            qty_terima: qty,
            nilai: r.subtotal != null ? Number(r.subtotal) : qty * harga,
            po_id: po.id,
            nomor_po: po.nomor_po,
            tanggal_po: po.tanggal_po,
            po_created_at: po.created_at,
            tanggal_terima: po.diverifikasi_at ? tanggalWib(new Date(po.diverifikasi_at)) : po.tanggal_po,
            supplier_id: po.supplier_id ?? null,
            supplier_nama: po.supplier_nama ?? null,
          })
        }
        if (!data || data.length < HALAMAN) break
      }
      return hasil
    },
  })
}

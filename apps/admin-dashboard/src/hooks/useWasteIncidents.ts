'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { PeriodFilterValue } from '@/lib/types'
import { isTestOutlet, TEST_OUTLET_ID } from '@/lib/outletFilters'

export const INCIDENTS_PER_PAGE = 25

export interface WasteBatchIngredient {
  id: string
  bahan_baku_id: string
  bahan_nama: string
  qty: number
  qty_kecil: number
  satuan_besar: string
  satuan_kecil: string
  hpp_kecil: number
  nilai: number
  ledger_row_count: number
}

export interface WasteMenuSnapshot {
  menu_item_id?: string | null
  menu_item_name: string
  quantity: number
  subtotal?: number
}

/** Satu insiden waste APPROVED (laporan bahan mandiri ATAU 1 batch pesanan dibatalkan). */
export interface WasteIncidentRow {
  id: string
  outlet_id: string
  outlet_name: string
  bahan_baku_id: string | null
  bahan_nama: string
  reason: string
  qty: number
  qty_kecil: number
  satuan_besar: string
  satuan_kecil: string
  hpp_kecil: number
  nilai: number
  photo_url: string | null
  reporter_name: string | null
  approver_name: string | null
  created_at: string
  updated_at: string
  /** Jumlah baris ledger_stok dengan ref_waste_id = laporan ini (atau total seluruh bahan dalam batch). */
  ledger_row_count: number
  is_batch: boolean
  batch_id: string | null
  ref_order_id: string | null
  order_number: number | null
  sales_channel: string | null
  batch_source: string | null
  batch_notes: string | null
  menu_items_snapshot: WasteMenuSnapshot[]
  unmapped_menus: string[]
  batch_items: WasteBatchIngredient[]
}

/**
 * Daftar insiden waste APPROVED, dipaginasi DI SERVER.
 * `page` 1-indexed. Filter outlet & channel di server (bukan klien) karena
 * memfilter setelah paginasi akan membuat halaman bolong.
 */
export function useWasteIncidents(
  filter: PeriodFilterValue,
  page: number,
  channelFilter: string = 'all'
) {
  const supabase = createClient()
  const safePage = Math.max(1, page)

  const query = useQuery<{ rows: WasteIncidentRow[]; totalCount: number }>({
    queryKey: ['waste_incidents', filter.from, filter.to, filter.outletId, safePage, channelFilter],
    staleTime: 2 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_waste_incidents', {
        p_from: filter.from,
        p_to: filter.to,
        p_outlet_id: filter.outletId === 'all' ? null : filter.outletId,
        p_limit: INCIDENTS_PER_PAGE,
        p_offset: (safePage - 1) * INCIDENTS_PER_PAGE,
        p_channel: channelFilter === 'all' ? null : channelFilter,
      })
      if (error) throw error
      const raw = data ?? []
      const rows: WasteIncidentRow[] = raw
        .filter((r: any) => r.outlet_id !== TEST_OUTLET_ID && !isTestOutlet(r.outlet_id))
        .map((r: any) => ({
          id: r.id as string,
          outlet_id: r.outlet_id as string,
          outlet_name: r.outlet_name as string,
          bahan_baku_id: (r.bahan_baku_id as string) ?? null,
          bahan_nama: r.bahan_nama as string,
          reason: r.reason as string,
          qty: Number(r.qty),
          qty_kecil: Number(r.qty_kecil),
          satuan_besar: (r.satuan_besar as string) ?? '',
          satuan_kecil: (r.satuan_kecil as string) ?? '',
          hpp_kecil: Number(r.hpp_kecil),
          nilai: Number(r.nilai),
          photo_url: (r.photo_url as string) ?? null,
          reporter_name: (r.reporter_name as string) ?? null,
          approver_name: (r.approver_name as string) ?? null,
          created_at: r.created_at as string,
          updated_at: r.updated_at as string,
          ledger_row_count: Number(r.ledger_row_count),
          is_batch: Boolean(r.is_batch),
          batch_id: (r.batch_id as string) ?? null,
          ref_order_id: (r.ref_order_id as string) ?? null,
          order_number: r.order_number != null ? Number(r.order_number) : null,
          sales_channel: (r.sales_channel as string) ?? null,
          batch_source: (r.batch_source as string) ?? null,
          batch_notes: (r.batch_notes as string) ?? null,
          menu_items_snapshot: Array.isArray(r.menu_items_snapshot) ? r.menu_items_snapshot : [],
          unmapped_menus: Array.isArray(r.unmapped_menus) ? r.unmapped_menus : [],
          batch_items: Array.isArray(r.batch_items)
            ? r.batch_items.map((bi: any) => ({
                id: bi.id as string,
                bahan_baku_id: bi.bahan_baku_id as string,
                bahan_nama: bi.bahan_nama as string,
                qty: Number(bi.qty),
                qty_kecil: Number(bi.qty_kecil),
                satuan_besar: (bi.satuan_besar as string) ?? '',
                satuan_kecil: (bi.satuan_kecil as string) ?? '',
                hpp_kecil: Number(bi.hpp_kecil),
                nilai: Number(bi.nilai),
                ledger_row_count: Number(bi.ledger_row_count),
              }))
            : [],
        }))
      // total_count identik di setiap baris (window function sebelum LIMIT).
      const totalCount = raw.length > 0 ? Number(raw[0].total_count) : 0
      return { rows, totalCount }
    },
  })

  return {
    rows: query.data?.rows ?? [],
    totalCount: query.data?.totalCount ?? 0,
    loading: query.isLoading,
    error: query.error ? (query.error as Error).message : null,
  }
}

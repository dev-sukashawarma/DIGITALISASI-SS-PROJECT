import { NextResponse } from 'next/server'
import { SS_ONLINE_LAST_DATE } from '@/lib/ecommerce/cutoffSsOnline'

/**
 * Fase 3 Penutupan Permanen SS Online (efektif 1 Desember 2026).
 * Seluruh data penjualan TikTok Shop & Shopee s.d. 30 November 2026 telah final
 * dan disinkronkan; endpoint import dinonaktifkan permanen (HTTP 410 Gone).
 */
export async function POST() {
  return NextResponse.json(
    {
      error:
        'SS Online telah ditutup permanen per 1 Desember 2026 dan data closing November 2026 telah selesai. Endpoint import e-commerce dinonaktifkan.',
      archived: true,
      last_sales_date: SS_ONLINE_LAST_DATE,
    },
    { status: 410 }
  )
}

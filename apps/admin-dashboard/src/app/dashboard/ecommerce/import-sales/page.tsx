import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Archive, ArrowRight, CheckCircle2, DoorClosed, FileBarChart2 } from 'lucide-react'
import { getVerifiedUserId } from '@suka/auth'
import { createClient } from '@/lib/supabase/server'
import { GUDANG_SS_ONLINE_OUTLET_ID } from '@/lib/outletFilters'

export const dynamic = 'force-dynamic'

function formatTanggalWib(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  })
}

export default async function ImportSalesPage() {
  const supabase = await createClient()

  const userId = await getVerifiedUserId(supabase)
  if (!userId) redirect('/auth/login')

  const [{ count: totalOrders }, { data: earliest }, { data: latest }] = await Promise.all([
    supabase.from('ecommerce_sales').select('id', { count: 'exact', head: true }),
    supabase.from('ecommerce_sales').select('order_date').order('order_date', { ascending: true }).limit(1).maybeSingle(),
    supabase.from('ecommerce_sales').select('order_date').order('order_date', { ascending: false }).limit(1).maybeSingle(),
  ])

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 mb-2">
            <Archive className="w-3.5 h-3.5" />
            <span>Arsip Permanen · Tutup 30 Nov 2026</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Import Penjualan E-Commerce (SS Online)</h1>
          <p className="mt-1 text-sm text-gray-500">
            Unit bisnis SS Online (TikTok Shop &amp; Shopee) telah ditutup permanen per 1 Desember 2026.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 space-y-2">
        <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
          <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0" />
          <span>Formulir Import Dinonaktifkan (HTTP 410 Gone)</span>
        </div>
        <p className="text-sm text-amber-800 leading-relaxed">
          Seluruh data penjualan historis SS Online sampai hari terakhir jualan (<strong>30 November 2026</strong>)
          tetap tersimpan utuh di database dan dapat dibuka kembali pada laporan periode historis (
          <strong>&le; November 2026</strong>). Endpoint <code>/api/ecommerce/import</code> telah dikunci permanen
          agar tidak ada transaksi baru yang masuk sesudah penutupan.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Total Pesanan Arsip</p>
          <p className="mt-1 text-2xl font-extrabold text-gray-900">
            {(totalOrders ?? 0).toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs text-gray-500">TikTok Shop &amp; Shopee</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Transaksi Pertama</p>
          <p className="mt-1 text-lg font-bold text-gray-900">{formatTanggalWib(earliest?.order_date)}</p>
          <p className="mt-1 text-xs text-gray-500">Tersimpan di ecommerce_sales</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Transaksi Terakhir</p>
          <p className="mt-1 text-lg font-bold text-gray-900">{formatTanggalWib(latest?.order_date)}</p>
          <p className="mt-1 text-xs text-gray-500">Batas tutup: 30 November 2026</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/dashboard/reports/pos"
          className="inline-flex items-center gap-2 rounded-xl bg-suka-orange px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95 transition-opacity"
        >
          <FileBarChart2 className="w-4 h-4" />
          <span>Lihat Laporan Historis Penjualan</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          href={`/dashboard/penutupan-outlet/${GUDANG_SS_ONLINE_OUTLET_ID}`}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold text-gray-700 hover:bg-gray-50 transition-colors"
        >
          <DoorClosed className="w-4 h-4" />
          <span>Buka Papan Penutupan GUDANG SS ONLINE</span>
        </Link>
      </div>
    </div>
  )
}

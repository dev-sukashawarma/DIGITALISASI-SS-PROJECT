// @ts-nocheck
'use client'

import React, { useState } from 'react'
import { Truck, Clock, PackageCheck, Search } from 'lucide-react'
import { Spinner } from '@suka/design-system'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { createSupabaseBrowserClient } from '@suka/auth'
import { useQuery } from '@tanstack/react-query'
import { KitchenVerifikasiModal } from '@/components/monitoring/KitchenVerifikasiModal'
import { ambilPoTerbuka } from '@/lib/stok/poTerbuka'
import { progressPerPo, type ItemPoProgress } from '@/lib/stok/progressPo'

const fmtQty = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 })

const supabase = createSupabaseBrowserClient()

type InboundPO = {
  id: string
  created_at?: string | null
  nomor_po: string
  supplier_nama: string
  tanggal_po: string
  status: string
  total_nilai: number
  jumlah_item: number
  jumlah_item_terima: number
}

export default function PenerimaanPOStokPage() {
  const [search, setSearch] = useState('')
  const [selectedPoId, setSelectedPoId] = useState<string | null>(null)

  const { data: inboundPos = [], isLoading, error } = useQuery<InboundPO[]>({
    queryKey: ['stok-inbound-pos'],
    queryFn: () => ambilPoTerbuka<InboundPO>(supabase),
  })

  // Item PO terbuka untuk progress yang jujur: item dihitung lengkap hanya bila
  // diterima + ditolak >= dipesan (bukan sekadar pernah diterima sebagian).
  // Kunci diawali 'stok-inbound-pos' agar ikut di-invalidate modal Terima Barang.
  const poIds = inboundPos.map((p) => p.id)
  const { data: progress } = useQuery({
    queryKey: ['stok-inbound-pos', 'progress', poIds],
    enabled: poIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('purchase_order_item')
        .select('purchase_order_id, qty_pesan, qty_terima, qty_ditolak, satuan_ad_hoc, item_description, bahan_baku(nama, satuan, satuan_tengah, faktor_tengah)')
        .in('purchase_order_id', poIds)
      if (error) throw error
      return progressPerPo((data ?? []) as ItemPoProgress[])
    },
  })

  const filtered = search
    ? inboundPos.filter(
        (p) =>
          p.nomor_po.toLowerCase().includes(search.toLowerCase()) ||
          p.supplier_nama.toLowerCase().includes(search.toLowerCase())
      )
    : inboundPos

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Vendor & Penerimaan"
          subtitle="Verifikasi fisik PO supplier masuk ke gudang"
          actions={<UserAvatarDropdown />}
        >
          <HubTabs hub="vendor" />
        </PageHeader>

        <div className="max-w-5xl mx-auto px-4 sm:px-5 py-4 space-y-4">
          <div className="bg-suka-surface rounded-2xl border border-suka-border/60 shadow-[var(--shadow-card)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <Truck className="size-4 text-suka-orange shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="font-extrabold text-suka-brown text-sm leading-tight">
                    Daftar PO Supplier Tiba ({inboundPos.length})
                  </h2>
                  <p className="text-[11px] text-suka-text-muted">
                    Stok gudang otomatis ter-update saat barang diverifikasi.
                  </p>
                </div>
              </div>
              {inboundPos.length > 0 && (
                <div className="relative min-w-[200px] flex-1 sm:flex-none">
                  <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-suka-text-muted/60" />
                  <input
                    type="text"
                    placeholder="Cari nomor PO / supplier..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs font-semibold text-suka-brown bg-suka-surface-warm border border-suka-border/60 rounded-xl focus:outline-none focus:border-suka-orange"
                  />
                </div>
              )}
            </div>

            {isLoading ? (
              <div className="flex justify-center py-10">
                <Spinner />
              </div>
            ) : error ? (
              <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl text-xs font-bold">
                Gagal memuat data PO: {(error as Error).message}
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-10 border border-dashed border-suka-border rounded-xl bg-suka-surface-warm/40 space-y-1.5">
                <PackageCheck className="size-7 mx-auto text-emerald-600 opacity-80" />
                <p className="text-xs font-extrabold text-suka-brown">
                  Tidak Ada PO Supplier Menunggu Diterima
                </p>
                <p className="text-[11px] text-suka-text-muted max-w-sm mx-auto">
                  Semua pengiriman supplier sudah terverifikasi lengkap atau belum ada PO baru.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filtered.map((po) => (
                  <div
                    key={po.id}
                    className="bg-suka-surface-warm/60 rounded-xl border border-suka-border/60 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-xs text-suka-brown uppercase tracking-tight truncate">
                        {po.nomor_po}
                      </span>
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200 inline-flex items-center gap-1 shrink-0">
                        <Clock className="size-3" /> Inbound
                      </span>
                    </div>

                    <div>
                      <div className="text-xs font-extrabold text-suka-brown truncate">
                        {po.supplier_nama}
                      </div>
                      <div className="text-[11px] text-suka-text-muted font-medium mt-0.5">
                        Tgl PO:{' '}
                        {new Date(po.tanggal_po).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        · {po.jumlah_item} Item
                      </div>
                    </div>

                    {(() => {
                      const pr = progress?.get(po.id)
                      if (!pr || pr.kurang.length === 0) return null
                      const tampil = pr.kurang.slice(0, 3)
                      return (
                        <ul className="space-y-0.5">
                          {tampil.map((k, i) => (
                            <li key={i} className="text-[11px] font-semibold text-amber-700 truncate">
                              {k.nama}: {k.belumTiba ? 'belum tiba' : 'kurang'} {fmtQty(k.sisa)} {k.satuan}
                            </li>
                          ))}
                          {pr.kurang.length > tampil.length && (
                            <li className="text-[11px] text-suka-text-muted">
                              +{pr.kurang.length - tampil.length} item lain belum lengkap
                            </li>
                          )}
                        </ul>
                      )
                    })()}

                    <div className="pt-2 border-t border-suka-border/50 flex items-center justify-between gap-2">
                      <div className="text-[11px] font-semibold text-suka-text-muted">
                        Item lengkap:{' '}
                        <span className="text-suka-brown font-extrabold tabular-nums">
                          {progress?.get(po.id)?.lengkap ?? '…'}/{po.jumlah_item}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedPoId(po.id)}
                        className="px-3 py-1.5 bg-suka-orange hover:bg-orange-600 active:scale-95 text-white text-xs font-bold rounded-lg transition-all inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                      >
                        <PackageCheck className="size-3.5" />
                        Terima Barang
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {selectedPoId && (
        <KitchenVerifikasiModal poId={selectedPoId} onClose={() => setSelectedPoId(null)} />
      )}
    </AppLayout>
  )
}

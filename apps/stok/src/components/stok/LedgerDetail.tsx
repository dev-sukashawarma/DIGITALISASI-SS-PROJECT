'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { Card } from '@suka/design-system'
import { formatCompositeSaldoAdaptive, formatCompositeDeltaAdaptive } from '@/lib/format/compositeUnit'
import { fetchPenentuSkalaLedger } from '@/lib/stok/skalaLedgerBrowser'
import { getWasteReportDetailsForLedger, getStaffNameForLedger } from '@/app/actions/ledgerDetailServer'
import Image from 'next/image'
import { infoCatatanWasteTerserap } from '@/lib/stok/wasteTerserap'

const LABEL_MAP: Record<string, string> = {
  terima_kiriman: 'Terima Kiriman',
  pemakaian: 'Pemakaian',
  waste: 'Waste',
  adjustment: 'Penyesuaian',
  opname_selisih: 'Selisih Opname',
  transfer_keluar: 'Transfer Keluar',
  transfer_masuk: 'Transfer Masuk',
};

export function LedgerDetail({ ledgerId }: { ledgerId: string }) {
  const [l, setL] = useState<any | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setError(null)
    const supabase = createClient()
    const load = async () => {
      try {
        const { data, error: err } = await supabase
          .from('ledger_stok')
          .select('*, bahan_baku(nama, satuan, satuan_kecil, faktor_tampilan)')
          .eq('id', ledgerId)
          .maybeSingle()
        if (err) throw err
        if (!data) throw new Error('Data ledger tidak ditemukan atau Anda tidak memiliki akses.')
        
        let finalData: any = { ...data };

        const skala = await fetchPenentuSkalaLedger(supabase, [data.outlet_id], [data.bahan_baku_id])
        finalData.saldo_is_gram = !skala.barisSkalaBesar(data.outlet_id, data.bahan_baku_id, data.created_at)

        if (data.ref_waste_id) {
          const wasteReport = await getWasteReportDetailsForLedger(data.ref_waste_id)
          
          if (wasteReport) {
            finalData.waste_photo_url = wasteReport.photo_url;
            finalData.waste_qty = wasteReport.qty;
            finalData.waste_created_at = wasteReport.created_at;
            finalData.waste_updated_at = wasteReport.updated_at;
            
            const reportedBy = wasteReport.reported_by_staff as any;
            finalData.waste_reporter_name = Array.isArray(reportedBy) 
              ? reportedBy[0]?.name 
              : reportedBy?.name;
              
            const approvedBy = wasteReport.approved_by_staff as any;
            finalData.waste_approver_name = Array.isArray(approvedBy)
              ? approvedBy[0]?.name
              : approvedBy?.name;
          }
        } 
        
        // Fetch generic creator for non-waste transactions or if reporter is missing
        if (data.created_by) {
          const staffName = await getStaffNameForLedger(data.created_by)
          finalData.generic_creator_name = staffName ? staffName : 'Sistem';
        } else {
          finalData.generic_creator_name = 'Sistem';
        }

        setL(finalData);
      } catch (err: any) {
        setError(`Gagal muat ledger: ${err.message || err}`)
      }
    }
    load()
  }, [ledgerId])

  if (error) return <p className="text-xs font-bold text-suka-danger bg-suka-danger-soft border border-suka-danger/20 p-4 rounded-xl">{error}</p>
  if (!l) return <div className="text-center py-8 text-xs font-bold text-suka-text-muted/50 animate-pulse">Memuat Detail...</div>

  const isPositive = l.qty > 0;
  // Waste yang sudah terhitung di opname: ledger qty 0 (stok tak dipotong lagi). Tampilkan jumlah
  // waste dari laporannya, bukan "0", dan jelaskan kenapa stok tidak berubah.
  const wasteTerserap = infoCatatanWasteTerserap({ single_tipe: l.tipe, single_qty: l.qty, single_catatan: l.catatan })
  const qtyWaste: number | null = wasteTerserap && l.waste_qty != null && Number.isFinite(Number(l.waste_qty)) ? Number(l.waste_qty) : null;
  const unit = l.bahan_baku?.satuan || '';
  const satuanKecil = l.bahan_baku?.satuan_kecil ?? null;
  const faktorTampilan = l.bahan_baku?.faktor_tampilan ?? null;

  const getTipeBadge = (tipe: string) => {
    let style = 'bg-suka-surface-muted text-suka-brown border-suka-border/40';
    if (tipe === 'terima_kiriman' || tipe === 'transfer_masuk') {
      style = 'bg-[#93f997]/15 text-suka-success-deep border-[#93f997]/25';
    } else if (tipe === 'waste' || tipe === 'pemakaian') {
      style = 'bg-suka-danger-soft text-suka-danger border-suka-danger/10';
    } else if (tipe === 'transfer_keluar') {
      style = 'bg-suka-surface-peach text-suka-amber-deep border-suka-surface-peach/10';
    }
    return (
      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider border ${style}`}>
        {LABEL_MAP[tipe] || tipe}
      </span>
    );
  };

  return (
    <Card className="p-6 border border-suka-border/45 rounded-2xl shadow-[0px_4px_12px_rgba(144,77,0,0.03)] space-y-5 bg-white">
      <div className="flex justify-between items-center border-b border-suka-border/20 pb-4">
        <div>
          <span className="text-xs font-black text-suka-text-muted/50 uppercase tracking-widest leading-none">ID LOG</span>
          <p className="text-xs font-mono font-bold text-gray-500 mt-1.5 leading-none truncate max-w-[150px] lg:max-w-xs">{l.id}</p>
        </div>
        {getTipeBadge(l.tipe)}
      </div>

      <div className="space-y-4">
        {l.ref_waste_id ? (
          <>
            <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
              <span className="text-xs font-bold text-suka-text-muted/70">Waktu Dilaporkan</span>
              <span className="text-xs font-semibold text-suka-text">
                {l.waste_created_at ? new Date(l.waste_created_at).toLocaleString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }) : '-'}
              </span>
            </div>
            <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
              <span className="text-xs font-bold text-suka-text-muted/70">Dilaporkan Oleh</span>
              <span className="text-xs font-semibold text-suka-text">{l.waste_reporter_name || 'Tidak Diketahui'}</span>
            </div>
            
            <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
              <span className="text-xs font-bold text-suka-text-muted/70">Waktu Disetujui</span>
              <span className="text-xs font-semibold text-suka-text">
                {l.waste_updated_at ? new Date(l.waste_updated_at).toLocaleString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }) : '-'}
              </span>
            </div>
            <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
              <span className="text-xs font-bold text-suka-text-muted/70">Disetujui Oleh</span>
              <span className="text-xs font-semibold text-suka-text">{l.waste_approver_name || l.generic_creator_name || 'Sistem'}</span>
            </div>
          </>
        ) : (
          <>
            <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
              <span className="text-xs font-bold text-suka-text-muted/70">Waktu Transaksi</span>
              <span className="text-xs font-semibold text-suka-text">
                {new Date(l.created_at).toLocaleString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
              <span className="text-xs font-bold text-suka-text-muted/70">Dibuat Oleh</span>
              <span className="text-xs font-semibold text-suka-text">{l.generic_creator_name || 'Sistem'}</span>
            </div>
          </>
        )}

        <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
          <span className="text-xs font-bold text-suka-text-muted/70">Bahan Baku</span>
          <span className="text-xs font-extrabold text-suka-brown uppercase">
            {l.bahan_baku?.nama || 'Memuat...'}
          </span>
        </div>

        <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
          <span className="text-xs font-bold text-suka-text-muted/70">{qtyWaste != null ? 'Jumlah Waste' : 'Jumlah Perubahan'}</span>
          <span className={`text-sm font-bold ${isPositive ? 'text-suka-success' : 'text-suka-danger'}`}>
            {qtyWaste != null
              ? formatCompositeDeltaAdaptive(-qtyWaste, false, unit, satuanKecil, faktorTampilan)
              : formatCompositeDeltaAdaptive(l.qty, l.saldo_is_gram, unit, satuanKecil, faktorTampilan)}
          </span>
        </div>

        {qtyWaste != null && wasteTerserap && (
          <div className="flex justify-between items-center gap-4 border-b border-suka-border/10 pb-3.5">
            <span className="text-xs font-bold text-suka-text-muted/70">Perubahan Stok</span>
            <span className="text-xs font-semibold text-sky-700 text-right">
              Tidak ada: sudah terhitung di opname {new Date(wasteTerserap.opnameTanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          </div>
        )}

        <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
          <span className="text-xs font-bold text-suka-text-muted/70">Mutasi Saldo</span>
          <span className="text-xs font-semibold text-suka-text">
            {formatCompositeSaldoAdaptive(l.saldo_sebelum, l.saldo_is_gram, unit, satuanKecil, faktorTampilan)} → <span className="font-bold">{formatCompositeSaldoAdaptive(l.saldo_sesudah, l.saldo_is_gram, unit, satuanKecil, faktorTampilan)}</span>
          </span>
        </div>

        {l.catatan && (
          <div className="flex flex-col gap-1.5 border-b border-suka-border/10 pb-3.5">
            <span className="text-xs font-bold text-suka-text-muted/70">Catatan</span>
            <span className="text-xs font-medium text-gray-600 bg-suka-surface-warm/50 p-2.5 rounded-lg border border-suka-border/20">
              {l.catatan.replace(/\|ID\|[^|)]+/g, '').replace(/\|NOTE\|[^|)]+/g, '').replace(/\s+\)/g, ')').trim()}
            </span>
          </div>
        )}

        {l.waste_photo_url && (
          <div className="flex flex-col gap-1.5 border-b border-suka-border/10 pb-3.5">
            <span className="text-xs font-bold text-suka-text-muted/70">Foto Lampiran</span>
            <div className="mt-2 w-full max-w-sm h-64 relative rounded-xl overflow-hidden border border-suka-border/30 shadow-sm bg-suka-surface-muted">
              <Image 
                src={l.waste_photo_url} 
                alt="Foto Lampiran Waste" 
                fill 
                className="object-contain"
                sizes="(max-width: 768px) 100vw, 384px"
              />
            </div>
          </div>
        )}

        {l.ref_shipment_id && (
          <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
            <span className="text-xs font-bold text-suka-text-muted/70">Referensi Kiriman</span>
            <span className="text-xs font-mono font-bold text-gray-500 truncate max-w-[150px]">{l.ref_shipment_id}</span>
          </div>
        )}

        {l.ref_opname_id && (
          <div className="flex justify-between items-center border-b border-suka-border/10 pb-3.5">
            <span className="text-xs font-bold text-suka-text-muted/70">Referensi Opname</span>
            <span className="text-xs font-mono font-bold text-gray-500 truncate max-w-[150px]">{l.ref_opname_id}</span>
          </div>
        )}
      </div>
    </Card>
  )
}

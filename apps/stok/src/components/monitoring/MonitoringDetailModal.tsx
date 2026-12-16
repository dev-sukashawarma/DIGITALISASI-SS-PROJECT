'use client';

import React, { useEffect, useState } from 'react';
import { StatusBadge } from './StatusBadge';
import { fetchItemDetail } from '@/lib/queries/monitoring';
import type { MonitoringItem, DetailItem } from '@/lib/types/monitoring';
import { formatCompositeSaldoAdaptive, formatCompositeDeltaAdaptive, formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit';
import { WasteModal } from '../stok/WasteModal';
import { useQuery } from '@tanstack/react-query';
import { fetchPendingWasteReports } from '@/app/actions/waste';
import { useAuth } from '@suka/auth';

interface MonitoringDetailModalProps {
  item: MonitoringItem;
  onClose: () => void;
  isOpen: boolean;
}

export function MonitoringDetailModal({ item, onClose, isOpen }: MonitoringDetailModalProps) {
  const { outletStaff } = useAuth();
  const isOwner = outletStaff?.role === 'owner';
  const [detail, setDetail] = useState<DetailItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isWasteModalOpen, setIsWasteModalOpen] = useState(false);

  const { data: pendingWaste, refetch: refetchWaste } = useQuery({
    queryKey: ['waste_pending', item.outlet_id],
    queryFn: () => fetchPendingWasteReports(item.outlet_id),
    enabled: isOpen,
  });

  const isWastePending = pendingWaste?.some(w => w.bahan_baku_id === item.bahan_baku_id);

  useEffect(() => {
    if (!isOpen) return;

    setIsLoading(true);
    setError(null);

    fetchItemDetail(item.outlet_id, item.bahan_baku_id)
      .then(setDetail)
      .catch((err) => setError(err?.message || 'Failed to load details'))
      .finally(() => setIsLoading(false));
  }, [isOpen, item.outlet_id, item.bahan_baku_id]);

  if (!isOpen) return null;

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 bg-black/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-suka-surface-warm rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto border border-suka-border/35 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="sticky top-0 bg-gradient-to-r from-suka-brown to-suka-warning p-5 text-white flex justify-between items-center border-b border-suka-brown/10 z-10">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold uppercase tracking-tight">{item.item_name}</h2>
              {isWastePending && (
                <span className="bg-yellow-100 text-yellow-800 text-xs font-bold px-1.5 py-0.5 rounded border border-yellow-200">
                  WASTE PENDING
                </span>
              )}
            </div>
            <p className="text-xs font-semibold opacity-85 mt-0.5 uppercase tracking-wider">{item.outlet_name}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white text-xl transition-all active:scale-90"
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5 flex-1">
          {isLoading ? (
            <div className="text-center py-8 text-sm font-semibold text-suka-text-muted/75 animate-pulse">Loading details...</div>
          ) : error ? (
            <div className="bg-suka-danger-soft text-suka-danger p-4 rounded-xl border border-suka-danger/25 text-xs font-bold">
              Error: {error}
            </div>
          ) : detail ? (
            <>
              {/* Unit Info */}
              {(detail.satuan_kecil || detail.satuan_tengah) && (
                <div className="bg-suka-surface-warm border border-suka-border/50 p-2.5 rounded-xl text-suka-text-muted text-xs font-semibold flex items-center gap-2 shadow-sm">
                  <span className="text-sm">ℹ️</span>
                  <span>
                    Keterangan: 1 <span className="capitalize">{detail.satuan}</span> 
                    {detail.satuan_tengah && detail.faktor_tengah ? ` = ${detail.faktor_tengah} ` : ''}
                    {detail.satuan_tengah && detail.faktor_tengah ? <span className="capitalize">{detail.satuan_tengah}</span> : ''}
                    {detail.satuan_kecil && detail.faktor_tampilan ? ` = ${detail.faktor_tampilan} ` : ''}
                    {detail.satuan_kecil && detail.faktor_tampilan ? <span className="capitalize">{detail.satuan_kecil}</span> : ''}
                    {detail.satuan_tengah && detail.faktor_tengah && detail.satuan_kecil && detail.faktor_tampilan && (
                      <span className="ml-1 text-suka-text-muted/80">
                        (1 <span className="capitalize">{detail.satuan_tengah}</span> = {detail.faktor_tampilan / detail.faktor_tengah} <span className="capitalize">{detail.satuan_kecil}</span>)
                      </span>
                    )}
                  </span>
                </div>
              )}

              {/* Current Status */}
              <div className="grid grid-cols-2 gap-4 bg-white p-4 rounded-xl border border-suka-border/40 shadow-sm">
                <div>
                  <p className="text-xs font-bold text-suka-text-muted/70 uppercase tracking-wider">Stok Aktual</p>
                  <p className="text-2xl font-black text-suka-amber-deep mt-1">
                    {formatCompositeSaldoAdaptive(detail.current_qty, detail.saldo_is_gram, detail.satuan ?? '', detail.satuan_kecil, detail.faktor_tampilan)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-suka-text-muted/70 uppercase tracking-wider">Threshold</p>
                  <p className="text-2xl font-black text-suka-text-muted mt-1">
                    {detail.threshold} <span className="text-xs font-bold text-suka-text-muted/50 capitalize">{detail.satuan}</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-suka-text-muted/70 uppercase tracking-wider">Status Stok</p>
                  <div className="mt-1.5">
                    <StatusBadge status={detail.status} isFlagged={detail.is_flagged} />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-bold text-suka-text-muted/70 uppercase tracking-wider">Opname Terakhir</p>
                  <p className="text-sm font-bold text-suka-text-muted mt-1.5">
                    {detail.last_opname_date
                      ? new Date(detail.last_opname_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
                      : 'Never'}
                  </p>
                </div>
              </div>

              {/* Discrepancy Details */}
              {detail.discrepancy_details && (() => {
                let parsedRaw: { f?: string; s?: string; d?: string; t?: string } | null = null;
                let manualCatatan: string | null = null;

                if (detail.discrepancy_details.catatan) {
                  const rawCatatan = detail.discrepancy_details.catatan;
                  if (rawCatatan.startsWith('[RAW]')) {
                    try {
                      parsedRaw = JSON.parse(rawCatatan.replace(/^\[RAW\]\s*/, ''));
                    } catch {
                      manualCatatan = rawCatatan;
                    }
                  } else {
                    manualCatatan = rawCatatan;
                  }
                }

                const formatDiscrepancyQty = (qty: number) => {
                  return formatTriUnitSaldoFromGram(
                    qty,
                    detail.satuan ?? '',
                    detail.satuan_tengah,
                    detail.faktor_tengah,
                    detail.satuan_kecil,
                    detail.faktor_tampilan
                  );
                };

                const formattedPemakaian = detail.discrepancy_details.pemakaian_bom
                  ? formatDiscrepancyQty(detail.discrepancy_details.pemakaian_bom)
                  : null;
                const formattedSystem = parsedRaw?.s || formatDiscrepancyQty(detail.discrepancy_details.qty_system);
                const formattedFisik = parsedRaw?.f || formatDiscrepancyQty(detail.discrepancy_details.qty_fisik);
                const deltaQty = detail.discrepancy_details.qty_fisik - detail.discrepancy_details.qty_system;
                const formattedDelta = parsedRaw?.d || formatDiscrepancyQty(deltaQty);

                return (
                  <div className="bg-suka-surface-peach/20 border border-suka-orange/35 p-4 rounded-xl space-y-2.5">
                    <h3 className="font-bold text-xs text-suka-warning uppercase tracking-wider flex items-center gap-1.5">
                      <span>⚠️</span> Flagged Discrepancy
                    </h3>
                    <dl className="space-y-1.5 text-xs text-suka-text-muted font-medium">
                      <div className="flex justify-between border-b border-suka-orange/15 pb-1">
                        <dt className="text-suka-text-muted/70">Jenis Selisih:</dt>
                        <dd className="font-bold text-suka-warning capitalize">{detail.discrepancy_details.type.replace('_', ' ')}</dd>
                      </div>
                      {formattedPemakaian && (
                        <div className="flex justify-between border-b border-suka-orange/15 pb-1 bg-amber-500/10 px-1.5 py-0.5 rounded">
                          <dt className="text-suka-brown font-semibold flex items-center gap-1">
                            <span>🍽️</span> Terpakai Penjualan (BOM):
                          </dt>
                          <dd className="font-bold text-suka-warning">
                            {formattedPemakaian}
                          </dd>
                        </div>
                      )}
                      <div className="flex justify-between border-b border-suka-orange/15 pb-1">
                        <dt className="text-suka-text-muted/70">Stok Sistem:</dt>
                        <dd className="font-bold text-suka-text">
                          {formattedSystem}
                        </dd>
                      </div>
                      <div className="flex justify-between border-b border-suka-orange/15 pb-1">
                        <dt className="text-suka-text-muted/70">Stok Fisik:</dt>
                        <dd className="font-bold text-suka-danger">
                          {formattedFisik}
                        </dd>
                      </div>
                      <div className="flex justify-between border-b border-suka-orange/15 pb-1">
                        <dt className="text-suka-text-muted/70">Selisih:</dt>
                        <dd className={`font-black ${deltaQty < 0 ? 'text-suka-danger' : 'text-suka-success-deep'}`}>
                          {deltaQty > 0 && !formattedDelta.startsWith('+') && !formattedDelta.startsWith('-') ? `+${formattedDelta}` : formattedDelta}
                        </dd>
                      </div>
                      {parsedRaw?.t && (
                        <div className="flex justify-between border-b border-suka-orange/15 pb-1">
                          <dt className="text-suka-success font-bold">🎯 Target Kitchen:</dt>
                          <dd className="font-bold text-suka-success">
                            {parsedRaw.t}
                          </dd>
                        </div>
                      )}
                      {manualCatatan && (
                        <div className="pt-1">
                          <dt className="text-suka-text-muted/70 font-semibold mb-1">Catatan Opname:</dt>
                          <dd className="font-bold text-suka-text bg-white/60 p-2 rounded-lg border border-suka-orange/15 italic">
                            {manualCatatan}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                );
              })()}

              {/* Recent Ledger */}
              {detail.recent_ledger && detail.recent_ledger.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-bold text-xs text-suka-text-muted/80 uppercase tracking-wider">Recent Movements</h3>
                  <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1 no-scrollbar">
                    {detail.recent_ledger.map((ledger, idx) => (
                      <div
                        key={idx}
                        className="flex justify-between items-start p-3 bg-white border border-suka-border/30 rounded-xl shadow-xs"
                      >
                        <div className="flex-1 space-y-0.5">
                          <p className="font-bold text-xs text-suka-text capitalize">{ledger.type.replace('_', ' ')}</p>
                          {ledger.notes && (
                            <p className="text-xs text-suka-text-muted/80 italic">{ledger.notes}</p>
                          )}
                          <p className="text-xs text-suka-text-muted/60 font-semibold pt-1">
                            {new Date(ledger.created_at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}
                          </p>
                        </div>
                        <p className={`font-black text-sm ml-4 whitespace-nowrap ${ledger.qty > 0 ? 'text-suka-success-deep' : 'text-suka-danger'}`}>
                          {formatCompositeDeltaAdaptive(ledger.qty, ledger.saldo_is_gram ?? detail.saldo_is_gram, detail.satuan ?? '', detail.satuan_kecil, detail.faktor_tampilan)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Last Updated */}
              <div className="border-t border-suka-border/20 pt-4 text-xs text-suka-text-muted/60 font-bold uppercase tracking-wider">
                <p>Last updated: {new Date(detail.last_updated).toLocaleString('id-ID')}</p>
              </div>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className={`bg-suka-surface-muted/50 p-4 border-t border-suka-border/25 flex ${isOwner ? 'justify-end' : 'justify-between'} rounded-b-2xl`}>
          {!isOwner && (
            <button
              onClick={() => setIsWasteModalOpen(true)}
              className="px-4 py-2 border border-suka-orange text-suka-warning bg-suka-surface-peach/30 rounded-xl text-xs font-bold hover:bg-suka-surface-peach/50 active:scale-95 transition-all shadow-xs cursor-pointer"
            >
              🗑️ Lapor Waste
            </button>
          )}
          <button
            onClick={onClose}
            className="px-4 py-2 border border-suka-border/50 text-suka-text-muted bg-white rounded-xl text-xs font-bold hover:bg-suka-surface-muted active:scale-95 transition-all shadow-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>

      {isWasteModalOpen && (
        <WasteModal
          outletId={item.outlet_id}
          bahanBaku={{
            id: item.bahan_baku_id,
            nama: item.item_name,
            satuan: item.satuan || ''
          } as any}
          onClose={() => setIsWasteModalOpen(false)}
          onSuccess={() => {
            setIsWasteModalOpen(false);
            refetchWaste();
          }}
        />
      )}
    </div>
  );
}

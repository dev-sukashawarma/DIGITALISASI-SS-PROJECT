'use client'

import { useState } from 'react'
import { CheckCircle2, AlertCircle, RefreshCw, X, StopCircle, ChevronDown, ChevronUp } from 'lucide-react'

export interface SyncFailedItem {
  id: string
  title: string
  error?: string
}

export interface SyncProgressState {
  isRunning: boolean
  isCancelled?: boolean
  total: number
  processed: number
  updated: number
  failed: number
  currentTitle?: string
  failedItems: SyncFailedItem[]
}

interface SyncProgressBannerProps {
  progress: SyncProgressState
  onCancel: () => void
  onDismiss: () => void
}

export default function SyncProgressBanner({
  progress,
  onCancel,
  onDismiss,
}: SyncProgressBannerProps) {
  const [showFailed, setShowFailed] = useState(false)

  const percent =
    progress.total > 0 ? Math.min(100, Math.round((progress.processed / progress.total) * 100)) : 0
  const remaining = Math.max(0, progress.total - progress.processed)
  const hasFailures = progress.failed > 0

  const containerStyle = progress.isRunning
    ? 'bg-[#FAF8F5] border-[#D9480F]/30 text-[#1A1715]'
    : progress.isCancelled
      ? 'bg-amber-50 border-amber-200 text-amber-900'
      : hasFailures && progress.updated === 0
        ? 'bg-red-50 border-red-200 text-red-900'
        : hasFailures
          ? 'bg-amber-50 border-amber-200 text-amber-900'
          : 'bg-emerald-50 border-emerald-200 text-emerald-900'

  const barColor = progress.isRunning
    ? 'bg-[#D9480F]'
    : progress.isCancelled
      ? 'bg-amber-500'
      : hasFailures && progress.updated === 0
        ? 'bg-red-500'
        : hasFailures
          ? 'bg-amber-500'
          : 'bg-emerald-500'

  const statusText = progress.isRunning
    ? 'Menyinkronkan seluruh video...'
    : progress.isCancelled
      ? 'Sinkronisasi dihentikan (hasil yang sudah selesai tetap tersimpan)'
      : `Sinkronisasi selesai: ${progress.updated.toLocaleString('id-ID')} berhasil, ${progress.failed.toLocaleString('id-ID')} gagal/privat`

  return (
    <div className={`p-4 rounded-2xl border space-y-2.5 text-xs sm:text-sm animate-in fade-in duration-200 ${containerStyle}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {progress.isRunning ? (
            <RefreshCw className="w-4 h-4 text-[#D9480F] animate-spin shrink-0" />
          ) : hasFailures || progress.isCancelled ? (
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span className="font-bold truncate">{statusText}</span>
          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/80 border border-black/10 shrink-0">
            {percent}%
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {progress.isRunning ? (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-red-50 text-red-600 border border-red-200 text-xs font-bold transition-colors cursor-pointer"
            >
              <StopCircle className="w-3.5 h-3.5" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onDismiss}
              className="p-1 hover:bg-black/5 rounded-lg transition-colors cursor-pointer text-stone-500"
              aria-label="Tutup banner sync"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2.5 rounded-full bg-black/10 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Live Counters */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs font-medium text-stone-600">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-mono font-bold text-stone-800">
            {progress.processed.toLocaleString('id-ID')} / {progress.total.toLocaleString('id-ID')} video
          </span>
          <span className="text-emerald-700 font-semibold">
            Berhasil: {progress.updated.toLocaleString('id-ID')}
          </span>
          <span className={progress.failed > 0 ? 'text-red-700 font-semibold' : 'text-stone-500'}>
            Gagal/Privat: {progress.failed.toLocaleString('id-ID')}
          </span>
          {progress.isRunning && (
            <span className="text-stone-500">
              Sisa: {remaining.toLocaleString('id-ID')}
            </span>
          )}
        </div>

        {progress.isRunning && progress.currentTitle && (
          <span className="text-[11px] text-stone-500 truncate max-w-xs sm:max-w-sm">
            Memproses: <strong className="text-stone-700">{progress.currentTitle}</strong>
          </span>
        )}
      </div>

      {/* Collapsible Failed Items */}
      {progress.failedItems.length > 0 && (
        <div className="pt-1 border-t border-black/5">
          <button
            type="button"
            onClick={() => setShowFailed((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-700 hover:text-[#D9480F] cursor-pointer"
          >
            {showFailed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>
              {showFailed ? 'Sembunyikan' : 'Lihat'} daftar gagal/privat ({progress.failedItems.length})
            </span>
          </button>

          {showFailed && (
            <ul className="mt-2 max-h-40 overflow-y-auto space-y-1 rounded-xl bg-white/80 border border-black/5 p-2.5 text-[11px]">
              {progress.failedItems.slice(0, 50).map((item, idx) => (
                <li key={`${item.id}-${idx}`} className="flex items-start justify-between gap-2 text-stone-700">
                  <span className="font-semibold truncate">{item.title}</span>
                  <span className="text-red-600 shrink-0 max-w-[55%] truncate" title={item.error}>
                    {item.error || 'Gagal'}
                  </span>
                </li>
              ))}
              {progress.failedItems.length > 50 && (
                <li className="text-stone-400 italic">
                  ...dan {progress.failedItems.length - 50} item gagal lainnya
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

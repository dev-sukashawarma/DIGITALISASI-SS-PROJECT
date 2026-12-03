'use client'

import React, { useState } from 'react'
import { ExternalLink, ImageOff, Loader2 } from 'lucide-react'
import { AppModal } from '@/components/common/AppModal'

interface WastePhotoModalProps {
  photoUrl: string | null
  title: string
  subtitle?: string
  onClose: () => void
}

export function WastePhotoModal({ photoUrl, title, subtitle, onClose }: WastePhotoModalProps) {
  const [imageError, setImageError] = useState(false)
  const [loading, setLoading] = useState(true)

  return (
    <AppModal
      open={true}
      onClose={onClose}
      size="lg"
      title={
        <div className="space-y-1">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-suka-amber-ink bg-suka-surface-peach px-2.5 py-0.5 rounded-full">
            Foto Bukti Fisik
          </span>
          <div className="truncate">{title}</div>
        </div>
      }
      subtitle={subtitle}
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          {photoUrl && !imageError ? (
            <a
              href={photoUrl}
              target="_blank"
              rel="noreferrer"
              className="min-h-11 px-3 inline-flex items-center gap-1.5 text-xs font-bold text-suka-orange hover:text-suka-orange-dark transition-colors rounded-xl"
            >
              <span>Buka Ukuran Asli</span>
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-11 px-4 py-2 bg-suka-surface-muted hover:bg-suka-border/40 text-suka-brown font-bold text-xs rounded-xl transition-colors cursor-pointer border border-suka-border/60"
          >
            Tutup
          </button>
        </div>
      }
    >
      <div className="flex items-center justify-center bg-suka-surface-warm rounded-xl p-3 min-h-[240px]">
        {!photoUrl || imageError ? (
          <div className="flex flex-col items-center justify-center p-8 text-center text-suka-text-muted">
            <div className="size-12 rounded-2xl bg-suka-surface-muted border border-suka-border/50 flex items-center justify-center mb-2">
              <ImageOff className="size-6 text-suka-text-muted/60" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-suka-brown">Foto Tidak Tersedia</p>
            <p className="text-xs text-suka-text-muted mt-1">
              Laporan ini tidak memiliki URL bukti foto yang valid.
            </p>
          </div>
        ) : (
          <div className="relative w-full flex items-center justify-center">
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center bg-suka-surface/80 rounded-xl min-h-[200px]">
                <Loader2 className="size-8 animate-spin text-suka-orange" aria-hidden="true" />
              </div>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoUrl}
              alt={title}
              loading="lazy"
              onLoad={() => setLoading(false)}
              onError={() => {
                setLoading(false)
                setImageError(true)
              }}
              className="max-h-[60vh] w-auto max-w-full rounded-xl object-contain border border-suka-border/50 shadow-xs"
            />
          </div>
        )}
      </div>
    </AppModal>
  )
}

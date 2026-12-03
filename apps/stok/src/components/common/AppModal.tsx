'use client'

import React from 'react'
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react'
import { X } from 'lucide-react'
import { cn } from '@suka/design-system'

export interface AppModalProps {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  subtitle?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  /** 'dialog' = centered modal, 'sheet' = mobile bottom sheet & centered on desktop */
  variant?: 'dialog' | 'sheet'
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  hideCloseButton?: boolean
  panelClassName?: string
  bodyClassName?: string
  /** Prevent dismissing via backdrop/Escape during critical busy operations */
  disableDismiss?: boolean
}

const SIZE_CLASSES: Record<NonNullable<AppModalProps['size']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
  '2xl': 'max-w-4xl',
}

export function AppModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  variant = 'dialog',
  size = 'md',
  hideCloseButton = false,
  panelClassName,
  bodyClassName,
  disableDismiss = false,
}: AppModalProps) {
  const handleClose = () => {
    if (!disableDismiss) onClose()
  }

  return (
    <Dialog open={open} onClose={handleClose} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-suka-ink/45 backdrop-blur-xs transition-opacity duration-200 data-[closed]:opacity-0"
      />

      <div
        className={cn(
          'fixed inset-0 z-10 flex w-screen overflow-y-auto',
          variant === 'sheet'
            ? 'items-end justify-center sm:items-center sm:p-4'
            : 'items-center justify-center p-4'
        )}
      >
        <DialogPanel
          transition
          data-slot="app-modal-panel"
          className={cn(
            'relative w-full bg-suka-surface border border-suka-border/60 shadow-[var(--shadow-elevated)] text-suka-text transition-all duration-200 data-[closed]:opacity-0',
            variant === 'sheet'
              ? 'rounded-t-3xl sm:rounded-2xl max-h-[90vh] flex flex-col data-[closed]:translate-y-4 sm:data-[closed]:translate-y-0 sm:data-[closed]:scale-95 pb-safe sm:pb-0'
              : 'rounded-2xl max-h-[90vh] flex flex-col data-[closed]:scale-95',
            SIZE_CLASSES[size],
            panelClassName
          )}
        >
          {variant === 'sheet' && (
            <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-12 h-1.5 rounded-full bg-suka-brown/20" aria-hidden="true" />
            </div>
          )}

          {(title || !hideCloseButton) && (
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-suka-border-subtle shrink-0">
              <div className="min-w-0 flex-1">
                {title && (
                  <DialogTitle className="text-base font-extrabold text-suka-brown leading-snug tracking-tight">
                    {title}
                  </DialogTitle>
                )}
                {subtitle && (
                  <p className="text-xs text-suka-text-muted mt-0.5 leading-normal">{subtitle}</p>
                )}
              </div>

              {!hideCloseButton && (
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={disableDismiss}
                  aria-label="Tutup dialog"
                  className="size-11 -mr-2 -mt-2 rounded-xl flex items-center justify-center text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <div className={cn('px-5 py-4 overflow-y-auto flex-1', bodyClassName)}>{children}</div>

          {footer && (
            <div className="px-5 py-3.5 border-t border-suka-border-subtle bg-suka-surface-warm/60 rounded-b-2xl flex items-center justify-end gap-2.5 shrink-0">
              {footer}
            </div>
          )}
        </DialogPanel>
      </div>
    </Dialog>
  )
}

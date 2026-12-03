'use client'

import React, { useEffect, useState } from 'react'
import { AlertTriangle, HelpCircle } from 'lucide-react'
import { AppModal } from './AppModal'

export interface ConfirmDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  title: string
  description: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'primary' | 'danger' | 'warning'
  busy?: boolean
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  tone = 'primary',
  busy = false,
}: ConfirmDialogProps) {
  const toneClasses =
    tone === 'danger'
      ? 'bg-suka-danger hover:bg-red-800 text-white'
      : tone === 'warning'
      ? 'bg-amber-600 hover:bg-amber-700 text-white'
      : 'bg-suka-brown hover:bg-suka-brown-dark text-white'

  const iconBg =
    tone === 'danger'
      ? 'bg-suka-danger-soft text-suka-danger'
      : tone === 'warning'
      ? 'bg-amber-100 text-amber-700'
      : 'bg-suka-surface-tint text-suka-orange'

  return (
    <AppModal
      open={open}
      onClose={onClose}
      size="sm"
      disableDismiss={busy}
      title={
        <span className="flex items-center gap-2.5">
          <span className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
            {tone === 'primary' ? (
              <HelpCircle className="size-5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="size-5" aria-hidden="true" />
            )}
          </span>
          <span>{title}</span>
        </span>
      }
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-11 px-4 py-2 rounded-xl border border-suka-border bg-suka-surface hover:bg-suka-surface-muted text-suka-text-muted text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`min-h-11 px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${toneClasses}`}
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="text-sm text-suka-text-muted leading-relaxed whitespace-pre-line">
        {description}
      </div>
    </AppModal>
  )
}

export interface PromptDialogProps {
  open: boolean
  onClose: () => void
  onSubmit: (value: string) => void | Promise<void>
  title: string
  description?: React.ReactNode
  label: string
  placeholder?: string
  defaultValue?: string
  inputType?: 'text' | 'number'
  inputMode?: 'text' | 'decimal' | 'numeric'
  required?: boolean
  validate?: (value: string) => string | null
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  busy?: boolean
}

export function PromptDialog({
  open,
  onClose,
  onSubmit,
  title,
  description,
  label,
  placeholder,
  defaultValue = '',
  inputType = 'text',
  inputMode,
  required = true,
  validate,
  confirmLabel = 'Simpan',
  cancelLabel = 'Batal',
  tone = 'primary',
  busy = false,
}: PromptDialogProps) {
  const [value, setValue] = useState(defaultValue)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setValue(defaultValue)
      setError(null)
    }
  }, [open, defaultValue])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = value.trim()
    if (required && !trimmed) {
      setError('Isian tidak boleh kosong.')
      return
    }
    if (validate) {
      const msg = validate(trimmed)
      if (msg) {
        setError(msg)
        return
      }
    }
    setError(null)
    onSubmit(trimmed)
  }

  const submitClass =
    tone === 'danger'
      ? 'bg-suka-danger hover:bg-red-800 text-white'
      : 'bg-suka-brown hover:bg-suka-brown-dark text-white'

  return (
    <AppModal
      open={open}
      onClose={onClose}
      size="sm"
      disableDismiss={busy}
      title={title}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {description && (
          <p className="text-sm text-suka-text-muted leading-relaxed">{description}</p>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="prompt-dialog-input"
            className="block text-xs font-bold text-suka-brown"
          >
            {label}
          </label>
          <input
            id="prompt-dialog-input"
            type={inputType}
            inputMode={inputMode}
            step={inputType === 'number' ? 'any' : undefined}
            autoFocus
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              if (error) setError(null)
            }}
            placeholder={placeholder}
            className="w-full min-h-11 px-3.5 py-2.5 rounded-xl border border-suka-border bg-suka-surface text-sm text-suka-text placeholder:text-suka-text-muted/50 focus:border-suka-orange"
          />
          {error && (
            <p role="alert" className="text-xs font-semibold text-suka-danger">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-11 px-4 py-2 rounded-xl border border-suka-border bg-suka-surface hover:bg-suka-surface-muted text-suka-text-muted text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className={`min-h-11 px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${submitClass}`}
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </form>
    </AppModal>
  )
}

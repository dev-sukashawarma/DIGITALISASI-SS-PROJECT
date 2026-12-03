'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@suka/design-system'

export interface PageHeaderProps {
  title: string
  subtitle?: string
  eyebrow?: string
  backHref?: string
  backLabel?: string
  actions?: React.ReactNode
  sticky?: boolean
  className?: string
  children?: React.ReactNode
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  backHref,
  backLabel = 'Kembali',
  actions,
  sticky = true,
  className,
  children,
}: PageHeaderProps) {
  return (
    <header
      data-slot="page-header"
      className={cn(
        'bg-suka-surface/95 backdrop-blur-md border-b border-suka-brown/10 px-4 sm:px-6 py-3.5 shadow-[var(--shadow-card)]',
        sticky && 'sticky top-0 z-20',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {backHref && (
            <Link
              href={backHref}
              aria-label={backLabel}
              title={backLabel}
              className="size-11 rounded-xl bg-suka-surface-warm border border-suka-border/60 text-suka-brown hover:bg-suka-cream hover:border-suka-orange flex items-center justify-center transition-colors shrink-0"
            >
              <ArrowLeft className="size-5" aria-hidden="true" />
            </Link>
          )}
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-xs font-bold text-suka-orange uppercase tracking-wider truncate">
                {eyebrow}
              </p>
            )}
            <h1 className="text-lg sm:text-xl font-extrabold text-suka-brown leading-snug tracking-tight truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-suka-text-muted mt-0.5 leading-normal truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>
        )}
      </div>

      {children && <div className="mt-3 pt-3 border-t border-suka-brown/10">{children}</div>}
    </header>
  )
}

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
        'bg-suka-surface/95 backdrop-blur-md border-b border-suka-brown/10 px-4 sm:px-5 py-2.5 shadow-[var(--shadow-card)]',
        sticky && 'sticky top-0 z-20',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {backHref && (
            <Link
              href={backHref}
              aria-label={backLabel}
              title={backLabel}
              className="size-9 rounded-lg bg-suka-surface-warm border border-suka-border/60 text-suka-brown hover:bg-suka-cream hover:border-suka-orange flex items-center justify-center transition-colors shrink-0"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
          )}
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-[10px] font-bold text-suka-orange uppercase tracking-wider leading-tight truncate">
                {eyebrow}
              </p>
            )}
            <div className="flex items-baseline gap-2 min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-suka-brown leading-tight tracking-tight truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden md:block text-xs text-suka-text-muted leading-tight truncate">
                  · {subtitle}
                </p>
              )}
            </div>
            {subtitle && (
              <p className="md:hidden text-[11px] text-suka-text-muted mt-0.5 leading-tight truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">{actions}</div>
        )}
      </div>

      {children && (
        <div className="-mx-4 sm:-mx-5 px-4 sm:px-5 mt-2 pt-1.5 border-t border-suka-brown/8">
          {children}
        </div>
      )}
    </header>
  )
}

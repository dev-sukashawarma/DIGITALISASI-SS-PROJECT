'use client'

import React from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

interface Props {
  children: React.ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-screen bg-suka-canvas p-4">
          <div className="bg-suka-surface border border-suka-border rounded-2xl p-6 max-w-md w-full shadow-[var(--shadow-card)] space-y-4">
            <div className="flex items-start gap-3">
              <div className="size-11 rounded-xl bg-suka-danger-soft text-suka-danger flex items-center justify-center shrink-0">
                <AlertTriangle className="size-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-suka-brown">Terjadi Kendala Tampilan</h1>
                <p className="text-sm text-suka-text-muted mt-1 leading-relaxed">
                  Halaman tidak dapat ditampilkan untuk sementara. Muat ulang halaman untuk melanjutkan pekerjaan Anda.
                </p>
              </div>
            </div>
            {this.state.error?.message && (
              <details className="rounded-xl bg-suka-surface-warm border border-suka-border-subtle p-3 text-xs text-suka-text-muted">
                <summary className="font-bold cursor-pointer select-none">Detail teknis</summary>
                <p className="mt-2 font-mono text-suka-danger break-all">
                  {this.state.error.message}
                </p>
              </details>
            )}
            <button
              type="button"
              className="w-full min-h-11 px-4 py-2.5 bg-suka-brown hover:bg-suka-brown-dark text-white rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Muat Ulang Halaman</span>
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

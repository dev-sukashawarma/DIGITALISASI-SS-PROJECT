'use client'

import Link from 'next/link'
import { Tag, TrendingUp } from 'lucide-react'
import { Button } from '@suka/design-system'
import { useAuth } from '@suka/auth'

export const Header = () => {
  const { outletStaff, signOut } = useAuth()

  const handleLogout = async () => {
    await signOut()
    const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://app.sukashawarma.com'
    let url = portalUrl
    if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
      url = 'http://localhost:3010'
    }
    window.location.href = url
  }

  const isKitchen =
    outletStaff?.role === 'kitchen' ||
    outletStaff?.role === 'admin' ||
    outletStaff?.role === 'owner' ||
    outletStaff?.role === 'developer'

  return (
    <header className="border-b border-suka-border-subtle bg-suka-surface px-6 py-4 flex justify-between items-center">
      <div>
        <h1 className="text-xl font-extrabold text-suka-brown">Stok Bahan Baku</h1>
        {outletStaff && <p className="text-sm text-suka-text-muted">{outletStaff.name}</p>}
      </div>
      <div className="flex items-center gap-3">
        <Link
          href="/stok/harga-bahan"
          className="min-h-11 px-3.5 py-2 bg-suka-surface-muted hover:bg-suka-surface-peach text-suka-brown border border-suka-border rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5"
        >
          <Tag className="size-4 text-suka-orange" aria-hidden="true" />
          <span>Master Harga Bahan</span>
        </Link>
        {isKitchen && (
          <Link
            href="/stok/laporan-penjualan"
            className="min-h-11 px-3.5 py-2 bg-suka-surface-muted hover:bg-suka-surface-peach text-suka-brown border border-suka-border rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5"
          >
            <TrendingUp className="size-4 text-suka-orange" aria-hidden="true" />
            <span>Laporan Penjualan</span>
          </Link>
        )}
        <Button variant="secondary" size="sm" onClick={handleLogout}>
          Keluar
        </Button>
      </div>
    </header>
  )
}

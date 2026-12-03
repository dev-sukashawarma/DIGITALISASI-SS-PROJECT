'use client'

import React, { useState, useRef, useEffect } from 'react'
import { useAuth } from '@suka/auth'
import { Store, LogOut, RefreshCw, Shield, ChevronDown, MapPin } from 'lucide-react'

interface UserAvatarDropdownProps {
  className?: string
  showName?: boolean
}

export function UserAvatarDropdown({ className = '', showName = false }: UserAvatarDropdownProps) {
  const { outletStaff, signOut } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Close when clicked outside or Escape pressed
  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://app.sukashawarma.com'
  let resolvedPortalUrl = portalUrl
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    resolvedPortalUrl = 'http://localhost:3010'
  }

  const handleLogout = async () => {
    setIsOpen(false)
    await signOut()
    window.location.href = resolvedPortalUrl
  }

  const getRoleLabel = (role?: string) => {
    switch (role) {
      case 'kitchen':
        return 'Central Kitchen'
      case 'purchasing':
        return 'Purchasing'
      case 'spv':
        return 'Supervisor'
      case 'admin':
        return 'Admin Pusat'
      case 'owner':
        return 'Owner'
      case 'regional_manager':
        return 'Regional Manager'
      case 'area_manager':
      case 'leader':
        return 'Area Leader'
      case 'mitra':
        return 'Mitra'
      case 'admin_finance':
        return 'Finance'
      case 'developer':
        return 'Developer'
      default:
        return 'Outlet Staff'
    }
  }

  const initials = outletStaff?.name
    ? outletStaff.name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'U'

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Menu Pengguna"
        className="min-h-11 min-w-11 flex items-center justify-center gap-2 px-2 py-1.5 rounded-xl hover:bg-suka-surface-muted transition-colors cursor-pointer active:scale-95 border border-transparent hover:border-suka-border/60"
      >
        <div className="size-8 rounded-full bg-suka-orange text-white font-extrabold text-xs flex items-center justify-center shadow-2xs shrink-0">
          {initials}
        </div>
        {showName && outletStaff && (
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-extrabold text-suka-brown truncate max-w-[120px] leading-tight">
              {outletStaff.name}
            </span>
            <span className="text-xs font-semibold text-suka-orange leading-tight">
              {getRoleLabel(outletStaff.role)}
            </span>
          </div>
        )}
        <ChevronDown className="size-4 text-suka-text-muted shrink-0" aria-hidden="true" />
      </button>

      {/* Floating Menu Popover */}
      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-64 bg-suka-surface rounded-2xl shadow-[var(--shadow-elevated)] border border-suka-border/60 p-2 z-50 animate-scale-in"
        >
          {/* User Info Header */}
          <div className="p-3 bg-suka-surface-warm rounded-xl border border-suka-border-subtle mb-2">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-full bg-suka-orange text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-suka-brown truncate leading-tight">
                  {outletStaff?.name || 'Pengguna'}
                </div>
                <div className="text-xs font-semibold text-suka-text-muted truncate mt-0.5 flex items-center gap-1">
                  <Shield className="size-3.5 text-suka-orange shrink-0" aria-hidden="true" />
                  <span>{getRoleLabel(outletStaff?.role)}</span>
                </div>
              </div>
            </div>
            {outletStaff?.outlets?.name && (
              <div className="mt-2 pt-2 border-t border-suka-border-subtle text-xs font-bold text-suka-brown truncate flex items-center gap-1.5">
                <MapPin className="size-3.5 text-suka-orange shrink-0" aria-hidden="true" />
                <span className="truncate">{outletStaff.outlets.name}</span>
              </div>
            )}
          </div>

          {/* Menu Actions */}
          <div className="space-y-1">
            <a
              role="menuitem"
              href={resolvedPortalUrl}
              className="min-h-11 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-suka-brown hover:bg-suka-surface-muted transition-colors"
            >
              <Store className="size-4 text-suka-orange shrink-0" aria-hidden="true" />
              <span>Portal Aplikasi Utama</span>
            </a>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsOpen(false)
                window.location.reload()
              }}
              className="w-full min-h-11 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-suka-brown hover:bg-suka-surface-muted transition-colors cursor-pointer text-left"
            >
              <RefreshCw className="size-4 text-suka-text-muted shrink-0" aria-hidden="true" />
              <span>Muat Ulang Halaman</span>
            </button>
          </div>

          {/* Logout Action */}
          <div className="mt-1 pt-1 border-t border-suka-border-subtle">
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="w-full min-h-11 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold text-suka-danger hover:bg-red-50 transition-colors cursor-pointer text-left"
            >
              <LogOut className="size-4 text-suka-danger shrink-0" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

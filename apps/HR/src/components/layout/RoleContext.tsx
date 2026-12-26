'use client'

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react'
import { useAuth } from '@suka/auth'
import { createClient } from '@/lib/supabase'
import { punyaIzinGaji } from '@/lib/izinGaji'

type Role = 'ADMIN_HR' | 'OWNER' | 'ADMIN' | 'DEVELOPER'
const PERAN_HR: Role[] = ['OWNER', 'ADMIN', 'ADMIN_HR', 'DEVELOPER']

function keLaluPortal() {
  const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://sso.sukashawarma.com'
  let url = portalUrl
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    url = 'http://localhost:3010'
  }
  window.location.href = url
}

interface RoleContextType {
  role: Role
  outletId: string | null
  staffName: string
  /** Boleh melihat & mengubah data gaji (payroll, kasbon, staff_financials). */
  bolehLihatGaji: boolean
  /** false selama izin gaji masih dimuat dari DB. */
  izinGajiSiap: boolean
}

const RoleContext = createContext<RoleContextType | undefined>(undefined)

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const { outletStaff, loading } = useAuth()
  // Peran dihitung langsung dari outletStaff (sudah terisi dari initialStaff yang
  // diambil layout server) — dulu menunggu getSession() + useEffect dulu, sehingga
  // seluruh cangkang & query halaman baru mulai setelah beberapa render/round-trip.
  const role = useMemo<Role | null>(() => {
    if (!outletStaff?.role) return null
    if (outletStaff.status && outletStaff.status !== 'active') return null
    const mapped = outletStaff.role.toUpperCase() as Role
    return PERAN_HR.includes(mapped) ? mapped : null
  }, [outletStaff?.role, outletStaff?.status])
  const outletId = outletStaff?.outlet_id ?? null
  // Server & render pertama klien sama-sama spinner (tanpa risiko hydration mismatch);
  // langsung setelah hydrate, cangkang dirender tanpa menunggu getSession().
  const [terpasang, setTerpasang] = useState(false)
  useEffect(() => setTerpasang(true), [])
  const [bolehLihatGaji, setBolehLihatGaji] = useState(false)
  const [izinGajiSiap, setIzinGajiSiap] = useState(false)

  useEffect(() => {
    if (!outletStaff?.id || !outletStaff.role) return
    let batal = false
    const supabase = createClient()
    supabase
      .from('outlet_staff')
      .select('boleh_lihat_gaji')
      .eq('id', outletStaff.id)
      .maybeSingle()
      .then(({ data }) => {
        if (batal) return
        setIzinGajiSiap(true)
        setBolehLihatGaji(
          punyaIzinGaji({
            role: outletStaff.role,
            status: outletStaff.status,
            boleh_lihat_gaji: (data as { boleh_lihat_gaji?: boolean } | null)?.boleh_lihat_gaji ?? false,
          }),
        )
      })
    return () => {
      batal = true
    }
  }, [outletStaff?.id, outletStaff?.role, outletStaff?.status])

  useEffect(() => {
    if (loading) return
    // Profil tidak ada, peran bukan HR, atau akun nonaktif → kembali ke Portal.
    if (outletStaff === null || (outletStaff?.role && !role)) keLaluPortal()
  }, [outletStaff, loading, role])

  if (!terpasang || !role) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#FDF9F3]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-suka-orange border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-bold text-suka-brown tracking-wide animate-pulse">Memuat HR Workspace...</p>
        </div>
      </div>
    )
  }

  return (
    <RoleContext.Provider value={{ role, outletId, staffName: outletStaff?.name || 'Staff', bolehLihatGaji, izinGajiSiap }}>
      {children}
    </RoleContext.Provider>
  )
}

export function useRole() {
  const context = useContext(RoleContext)
  if (context === undefined) {
    throw new Error('useRole must be used within a RoleProvider')
  }
  return context
}

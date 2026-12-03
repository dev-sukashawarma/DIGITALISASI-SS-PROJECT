'use client'

import React from 'react'
import { useAuth } from '@suka/auth'
import { AppLayout } from '@/components/layout/AppLayout'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { canViewJurnalMutasi } from '@/lib/stok/navAccess'
import { SiklusBahanDashboard } from '@/components/stok/SiklusBahanDashboard'
import { Loader2, ShieldAlert } from 'lucide-react'

export default function SiklusBahanPage() {
  const { outletStaff } = useAuth()

  if (!outletStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fff8f1]">
        <div className="text-center space-y-4">
          <Loader2 className="w-10 h-10 animate-spin text-[#701604] mx-auto" />
          <p className="text-[#701604] font-bold uppercase tracking-wider text-xs">Memuat Data Karyawan...</p>
        </div>
      </div>
    )
  }

  const allowed = canViewJurnalMutasi(outletStaff.role)

  return (
    <AppLayout>
      <div className="min-h-screen bg-[#fff8f1] text-[#1e1b15] pb-24">
        <header className="bg-white/95 backdrop-blur-md border-b border-suka-brown/10 px-4 sm:px-6 py-4 flex items-center justify-between shadow-2xs sticky top-0 z-20">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-suka-brown tracking-tight truncate">
              Siklus &amp; Audit Bahan (End-to-End)
            </h1>
            <p className="text-[10px] text-suka-brown/60 font-bold uppercase tracking-wider mt-0.5">
              PO &amp; Vendor → Gudang HQ → Kirim Outlet → Pakai POS &amp; Waste → Sisa Stok &amp; Saran PO
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <UserAvatarDropdown />
          </div>
        </header>

        <main className="max-w-[1380px] mx-auto px-4 sm:px-6 mt-6">
          {!allowed ? (
            <div className="bg-white border border-red-200 rounded-2xl p-8 text-center max-w-md mx-auto mt-12 space-y-2 shadow-xs">
              <ShieldAlert className="w-10 h-10 text-[#ba1a1a] mx-auto" />
              <h2 className="font-black text-sm text-[#701604] uppercase">Akses Terbatas</h2>
              <p className="text-xs text-[#544437]/80">
                Halaman Siklus &amp; Audit Bahan khusus untuk Manajemen Pusat (Owner, Admin, Finance, Purchasing, Kitchen, SPV, RM, HR).
              </p>
            </div>
          ) : (
            <SiklusBahanDashboard />
          )}
        </main>
      </div>
    </AppLayout>
  )
}

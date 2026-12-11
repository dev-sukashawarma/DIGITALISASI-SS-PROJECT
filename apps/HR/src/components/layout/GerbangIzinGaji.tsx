'use client'

import { Lock } from 'lucide-react'
import { useRole } from './RoleContext'

/**
 * Penjaga halaman berisi data gaji (defense-in-depth; DB tetap gerbang utama lewat
 * can_read_payroll/can_write_payroll). Dipasang lewat layout.tsx tiap rute gaji.
 */
export function GerbangIzinGaji({ children }: { children: React.ReactNode }) {
  const { bolehLihatGaji, izinGajiSiap } = useRole()
  if (bolehLihatGaji) return <>{children}</>
  if (!izinGajiSiap) {
    return (
      <div className="flex justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-suka-orange border-t-transparent" />
      </div>
    )
  }
  return (
    <div className="mx-auto mt-16 max-w-md rounded-3xl border border-suka-orange/20 bg-white p-8 text-center shadow-sm">
      <Lock className="mx-auto mb-3 text-suka-orange" size={28} />
      <p className="font-bold text-suka-brown">Anda tidak punya izin melihat data gaji.</p>
      <p className="mt-1 text-sm text-suka-gray-500">Hubungi admin bila Anda memerlukan akses ini.</p>
    </div>
  )
}

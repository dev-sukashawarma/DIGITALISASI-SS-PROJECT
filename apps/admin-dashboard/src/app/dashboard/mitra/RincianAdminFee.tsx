'use client'

import { Clock, Info } from 'lucide-react'
import type { RincianPotongan, RincianPotonganPlatform } from '@/lib/mitra/rincianPotongan'

const formatRp = (num: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(num || 0)

export function formatPlatformLabel(plat: string): string {
  if (plat === 'gofood') return 'GoFood'
  if (plat === 'grabfood') return 'GrabFood'
  if (plat === 'shopeefood') return 'ShopeeFood'
  if (plat === 'tiktokgo') return 'TikTok Go'
  return plat
}

const WARNA_PLATFORM: Record<string, string> = {
  gofood: 'bg-emerald-500',
  grabfood: 'bg-green-600',
  shopeefood: 'bg-orange-500',
  tiktokgo: 'bg-slate-800',
}

function Baris({ label, nilai, tebal = false }: { label: string; nilai: number; tebal?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-3 py-1.5 text-xs ${tebal ? 'font-bold text-[#2A1D16]' : 'text-[#6E5A4E]'}`}>
      <span>{label}</span>
      <span className={`tabular-nums shrink-0 ${tebal ? '' : 'font-semibold text-red-600'}`}>{formatRp(nilai)}</span>
    </div>
  )
}

function BlokPlatform({ p, menyusul }: { p: RincianPotonganPlatform; menyusul: boolean }) {
  return (
    <div data-testid={`potongan-${p.platform}`} className="rounded-2xl border border-amber-200/70 bg-[#FAF7F2] p-4">
      <div className="flex items-start justify-between gap-3 mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${WARNA_PLATFORM[p.platform] ?? 'bg-gray-400'}`} aria-hidden />
          <h4 className="text-sm font-bold text-[#2A1D16]">{formatPlatformLabel(p.platform)}</h4>
        </div>
        <span className="text-xs text-[#8C7566] text-right">
          Omzet {formatRp(p.omzet)}{p.orderCount > 0 ? ` · ${p.orderCount.toLocaleString('id-ID')} order` : ''}
        </span>
      </div>
      <div className="divide-y divide-dashed divide-amber-200/80">
        {p.komisi !== 0 && <Baris label="Admin fee aplikasi" nilai={p.komisi} />}
        {p.promoMerchant !== 0 && <Baris label="Promo ditanggung outlet" nilai={p.promoMerchant} />}
        {p.tanpaRincian !== 0 && <Baris label="Potongan (belum terinci)" nilai={p.tanpaRincian} />}
        <Baris label={`Total potongan ${formatPlatformLabel(p.platform)}`} nilai={p.total} tebal />
      </div>
      {menyusul && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-800 bg-amber-100/70 rounded-lg px-2.5 py-1.5">
          <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden />
          <span>Admin fee menyusul — laporan aplikasi untuk sebagian hari belum masuk, angka bisa bertambah.</span>
        </p>
      )}
    </div>
  )
}

interface RincianAdminFeeProps {
  rincian?: RincianPotongan
  /** Total yang tampil di kartu; dipakai bila rincian belum tersedia. */
  total: number
  /** Platform yang settlement-nya belum lengkap (dataStatus.missingSettlements). */
  missingPlatforms: Set<string>
  /** Hanya Food Apps: tanpa TikTok GO & diskon kasir. */
  hanyaFoodApps?: boolean
}

export function RincianAdminFee({ rincian, total, missingPlatforms, hanyaFoodApps = false }: RincianAdminFeeProps) {
  if (!rincian) {
    return (
      <div className="space-y-3 text-xs">
        <p className="flex items-start gap-2 rounded-xl bg-gray-50 p-3 text-[#6E5A4E]">
          <Info className="w-4 h-4 shrink-0 text-amber-600" aria-hidden />
          Rincian per aplikasi belum tersedia untuk periode ini.
        </p>
        <div data-testid="total-potongan" className="flex justify-between rounded-xl bg-amber-50 border border-amber-200 p-3.5 font-bold">
          <span>Total</span><span className="tabular-nums">{formatRp(total)}</span>
        </div>
      </div>
    )
  }

  const platforms = hanyaFoodApps ? rincian.platforms.filter(p => p.platform !== 'tiktokgo') : rincian.platforms
  const kasir = hanyaFoodApps ? 0 : rincian.kasir
  const selisih = hanyaFoodApps ? 0 : rincian.selisih
  const totalTampil = hanyaFoodApps
    ? platforms.reduce((s, p) => s + p.total, 0) + rincian.foodAppsTanpaPlatform
    : rincian.total
  const kosong = platforms.length === 0 && rincian.foodAppsTanpaPlatform === 0 && kasir === 0 && Math.abs(selisih) < 1

  return (
    <div className="space-y-3">
      {kosong && (
        <p className="rounded-xl bg-gray-50 p-4 text-center text-xs text-[#8C7566]">
          Belum ada potongan aplikasi pada periode ini.
        </p>
      )}

      {platforms.map(p => (
        // Potongan yang seluruhnya dari tutup buku (tanpaRincian) sudah final — tak ada yang menyusul.
        <BlokPlatform key={p.platform} p={p} menyusul={missingPlatforms.has(p.platform) && p.tanpaRincian < p.total} />
      ))}

      {rincian.foodAppsTanpaPlatform !== 0 && (
        <div className="rounded-2xl border border-amber-200/70 bg-[#FAF7F2] p-4">
          <Baris label="Food Apps (gabungan)" nilai={rincian.foodAppsTanpaPlatform} tebal />
          <p className="text-xs text-[#8C7566] mt-1 leading-relaxed">
            Potongan Food Apps ini belum terinci per aplikasi — misalnya untuk bulan yang sudah tutup buku, yang hanya mencatat totalnya. Jumlahnya tetap sama dengan laporan.
          </p>
        </div>
      )}

      {(kasir !== 0 || Math.abs(selisih) >= 1) && (
        <div className="rounded-2xl border border-amber-200/70 bg-white px-4 py-2 divide-y divide-dashed divide-amber-200/80">
          {kasir !== 0 && <Baris label="Diskon kasir (POS)" nilai={kasir} />}
          {Math.abs(selisih) >= 1 && <Baris label="Penyesuaian lainnya" nilai={selisih} />}
        </div>
      )}

      <div data-testid="total-potongan" className="flex items-center justify-between rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-sm font-bold text-amber-950">
        <span>{hanyaFoodApps ? 'Total potongan Food Apps' : 'Total Admin Fee & Potongan'}</span>
        <span className="tabular-nums">{formatRp(totalTampil)}</span>
      </div>
    </div>
  )
}

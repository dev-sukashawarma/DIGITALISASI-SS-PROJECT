'use client'

import { useState } from 'react'
import { ChevronDown, Clock, Info } from 'lucide-react'
import type { RincianPotongan, RincianPotonganHarian, RincianPotonganPlatform } from '@/lib/mitra/rincianPotongan'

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

const formatTanggal = (tgl: string) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' })
    .format(new Date(`${tgl}T12:00:00+07:00`))

/** Tabel per hari seperti laporan settlement aplikasi. */
function TabelHarian({ p, harian, hariMenyusul }: { p: RincianPotonganPlatform; harian: RincianPotonganHarian[]; hariMenyusul: Set<string> }) {
  const jumlah = harian.reduce(
    (s, h) => ({ omzet: s.omzet + h.omzet, order: s.order + h.orderCount, total: s.total + h.total }),
    { omzet: 0, order: 0, total: 0 },
  )
  const tanpaTanggal = p.total - jumlah.total
  return (
    <div data-testid={`harian-${p.platform}`} className="mt-2 -mx-1 overflow-x-auto">
      <table className="w-full text-[11px] tabular-nums">
        <thead>
          <tr className="text-[10px] uppercase tracking-wide text-[#8C7566] border-b border-amber-200">
            <th scope="col" className="text-left font-semibold py-1.5 px-1">Tanggal</th>
            <th scope="col" className="text-right font-semibold py-1.5 px-1">Omzet</th>
            <th scope="col" className="text-right font-semibold py-1.5 px-1">Potongan</th>
            <th scope="col" className="text-right font-semibold py-1.5 px-1">Diterima</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-dashed divide-amber-200/80">
          {harian.map(h => {
            const menyusul = hariMenyusul.has(h.tanggal)
            return (
              <tr key={h.tanggal} className={menyusul ? 'bg-amber-100/50' : undefined}>
                <td className="py-1.5 px-1 align-top text-left">
                  <div className="font-semibold text-[#2A1D16] whitespace-nowrap">{formatTanggal(h.tanggal)}</div>
                  <div className="text-[10px] text-[#8C7566]">
                    {h.orderCount > 0 ? `${h.orderCount.toLocaleString('id-ID')} order` : ''}
                    {menyusul && (
                      <span className="ml-1 inline-flex items-center gap-0.5 rounded bg-amber-200/80 px-1 text-amber-900 font-semibold">
                        <Clock className="w-2.5 h-2.5" aria-hidden /> menyusul
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-1.5 px-1 align-top text-right text-[#2A1D16]"><span>{formatRp(h.omzet)}</span></td>
                <td className="py-1.5 px-1 align-top text-right">
                  <div className="font-semibold text-red-600"><span>{formatRp(h.total)}</span></div>
                  {(h.komisi !== 0 || h.promoMerchant !== 0) && (
                    <div className="text-[10px] text-[#8C7566] whitespace-nowrap">
                      fee {formatRp(h.komisi)}{h.promoMerchant !== 0 ? ` · promo ${formatRp(h.promoMerchant)}` : ''}
                    </div>
                  )}
                </td>
                <td className="py-1.5 px-1 align-top text-right font-semibold text-emerald-700"><span>{formatRp(h.omzet - h.total)}</span></td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr className="border-t border-amber-300 font-bold text-[#2A1D16]">
            <td className="py-1.5 px-1 text-left">
              Total{jumlah.order > 0 && <div className="text-[10px] font-normal text-[#8C7566]">{jumlah.order.toLocaleString('id-ID')} order</div>}
            </td>
            <td className="py-1.5 px-1 text-right align-top"><span>{formatRp(jumlah.omzet)}</span></td>
            <td className="py-1.5 px-1 text-right align-top text-red-600"><span>{formatRp(jumlah.total)}</span></td>
            <td className="py-1.5 px-1 text-right align-top text-emerald-700"><span>{formatRp(jumlah.omzet - jumlah.total)}</span></td>
          </tr>
        </tfoot>
      </table>
      {Math.abs(tanpaTanggal) >= 1 && (
        <p className="mt-1.5 px-1 text-[10px] text-[#8C7566] leading-relaxed">
          Ditambah {formatRp(tanpaTanggal)} potongan dari bulan yang sudah tutup buku — tidak terinci per hari.
        </p>
      )}
    </div>
  )
}

function BlokPlatform({ p, menyusul, hariMenyusul }: { p: RincianPotonganPlatform; menyusul: boolean; hariMenyusul: Set<string> }) {
  const [bukaHarian, setBukaHarian] = useState(false)
  const harian = p.harian ?? []
  const label = formatPlatformLabel(p.platform)
  return (
    <div data-testid={`potongan-${p.platform}`} className="rounded-2xl border border-amber-200/70 bg-[#FAF7F2] p-4">
      <div className="flex items-start justify-between gap-3 mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${WARNA_PLATFORM[p.platform] ?? 'bg-gray-400'}`} aria-hidden />
          <h4 className="text-sm font-bold text-[#2A1D16]">{label}</h4>
        </div>
        {p.orderCount > 0 && (
          <span className="text-xs text-[#8C7566] text-right">{p.orderCount.toLocaleString('id-ID')} order</span>
        )}
      </div>
      <div className="divide-y divide-dashed divide-amber-200/80">
        <div className="flex items-center justify-between gap-3 py-1.5 text-xs text-[#6E5A4E]">
          <span>Omzet dari {label}</span>
          <span className="tabular-nums shrink-0 font-semibold text-[#2A1D16]">{formatRp(p.omzet)}</span>
        </div>
        {p.komisi !== 0 && <Baris label="Admin fee aplikasi" nilai={p.komisi} />}
        {p.promoMerchant !== 0 && <Baris label="Promo ditanggung outlet" nilai={p.promoMerchant} />}
        {p.tanpaRincian !== 0 && <Baris label="Potongan (belum terinci)" nilai={p.tanpaRincian} />}
        <Baris label={`Total potongan ${label}`} nilai={p.total} tebal />
        <div className="flex items-center justify-between gap-3 py-1.5 text-xs font-bold text-emerald-800">
          <span>Diterima bersih dari {label}</span>
          <span className="tabular-nums shrink-0">{formatRp(p.omzet - p.total)}</span>
        </div>
      </div>
      {harian.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setBukaHarian(v => !v)}
            aria-expanded={bukaHarian}
            className="mt-2 w-full flex items-center justify-center gap-1 rounded-lg border border-amber-200 bg-white py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50"
          >
            {bukaHarian ? 'Tutup rincian per hari' : `Lihat per hari (${harian.length} hari)`}
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${bukaHarian ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          {bukaHarian && <TabelHarian p={p} harian={harian} hariMenyusul={hariMenyusul} />}
        </>
      )}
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
  /** Hari yang laporannya belum masuk, kunci `platform|YYYY-MM-DD`. */
  missingHarian?: Set<string>
  /** Hanya Food Apps: tanpa TikTok GO & diskon kasir. */
  hanyaFoodApps?: boolean
}

export function RincianAdminFee({ rincian, total, missingPlatforms, missingHarian, hanyaFoodApps = false }: RincianAdminFeeProps) {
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
        <BlokPlatform
          key={p.platform}
          p={p}
          menyusul={missingPlatforms.has(p.platform) && p.tanpaRincian < p.total}
          hariMenyusul={new Set([...(missingHarian ?? [])].filter(k => k.startsWith(`${p.platform}|`)).map(k => k.slice(p.platform.length + 1)))}
        />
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

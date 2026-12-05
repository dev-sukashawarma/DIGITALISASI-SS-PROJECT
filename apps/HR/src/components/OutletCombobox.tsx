'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Store, Search, Check, ChevronDown } from 'lucide-react'
import { isTestOutlet } from '@/lib/outletFiltersPenjualan'
import {
  SS_ONLINE_STATUS_TUTUP,
  keteranganTutup,
  outletTampilDiPeriode,
  type StatusTutupOutlet,
} from '@/lib/outletTutup'

export function cleanOutletName(name: string) {
  const upper = (name || '').toUpperCase().replace(/^🛒\s*/, '').trim()
  return upper.replace(/^SUKA\s+SHAWARMA\s+/i, '').replace(/^MITRA\s+SUKA\s+/i, 'MITRA ')
}

export function isExcludedOutlet(o: { id?: string; name?: string; type?: string }) {
  if (isTestOutlet(o)) return true
  const nameLower = (o.name || '').toLowerCase()
  const typeLower = (o.type || '').toLowerCase()
  if (typeLower === 'system' || nameLower.includes('global outlet')) return true
  if (typeLower === 'office' || nameLower.includes('gudang') || nameLower.includes('kantor')) return true
  if (typeLower === 'marketplace' || nameLower === 'shopee' || nameLower === 'tiktok shop') return true
  return false
}

/** Gudang = jenis `gudang` atau nama memuat "gudang" (GUDANG PUSAT (HQ) berjenis
 *  `office`, bukan `gudang`). Hanya ditampilkan bila `includeGudang`. */
export function isGudangOutlet(o: { id?: string; name?: string; type?: string }) {
  if (isTestOutlet(o)) return false
  return (o.type || '').toLowerCase() === 'gudang' || (o.name || '').toLowerCase().includes('gudang')
}

export function isMitraOutlet(o: { id?: string; name?: string; type?: string }) {
  // Status mitra hanya dari jenis outlet, bukan nama (2026-11-13).
  return (o.type || '').toLowerCase() === 'mitra'
}

export function OutletCombobox({
  value, outlets, onChange, className, includeAll = true, placeholder = 'Pilih outlet', periodeMulai, includeGudang = false
}: {
  value: string
  outlets: ({ id: string; name: string; type?: string } & StatusTutupOutlet)[]
  onChange: (id: string) => void
  className?: string
  includeAll?: boolean
  placeholder?: string
  /** Awal periode (YYYY-MM-DD). Bila diisi, outlet yang sudah tutup sebelum
   *  bulan periode ini disembunyikan, dan pilihan yang tersembunyi direset ke
   *  "Semua Outlet". Lihat lib/outletTutup.ts. */
  periodeMulai?: string | null
  /** Tampilkan grup "Gudang" (mis. laporan waste, tempat gudang juga
   *  memegang stok). Bawaan false: laporan penjualan tak punya gudang. */
  includeGudang?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  // 1. Top Options: Semua Outlet & SS ONLINE (tampil hanya untuk periode <= Nov 2026)
  const topOptions = useMemo(() => {
    const list: { id: string; name: string; tutup?: string | null }[] = []
    if (includeAll) {
      list.push({ id: 'all', name: 'Semua Outlet' })
    }
    const ssOnline = outlets.find(o => o.id === 'ss-online')
    if (ssOnline) {
      const statusSsOnline = ssOnline.nonaktif_at ? ssOnline : SS_ONLINE_STATUS_TUTUP
      if (outletTampilDiPeriode(statusSsOnline, periodeMulai)) {
        list.push({ id: 'ss-online', name: 'SS ONLINE', tutup: keteranganTutup(statusSsOnline) })
      }
    }
    return list
  }, [includeAll, outlets, periodeMulai])

  // 2. Outlet Mitra
  const mitraOptions = useMemo(() => {
    return outlets
      .filter((o) => !isExcludedOutlet(o) && o.id !== 'all' && o.id !== 'ss-online' && isMitraOutlet(o) && outletTampilDiPeriode(o, periodeMulai))
      .map((o) => ({ id: o.id, name: cleanOutletName(o.name), tutup: keteranganTutup(o) }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [outlets, periodeMulai])

  // 3. Outlet Internal
  const internalOptions = useMemo(() => {
    return outlets
      .filter((o) => !isExcludedOutlet(o) && o.id !== 'all' && o.id !== 'ss-online' && !isMitraOutlet(o) && outletTampilDiPeriode(o, periodeMulai))
      .map((o) => ({ id: o.id, name: cleanOutletName(o.name), tutup: keteranganTutup(o) }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [outlets, periodeMulai])

  // 4. Gudang (opsional)
  const gudangOptions = useMemo(() => {
    if (!includeGudang) return []
    return outlets
      .filter((o) => isGudangOutlet(o) && outletTampilDiPeriode(o, periodeMulai))
      .map((o) => ({ id: o.id, name: (o.name || '').toUpperCase(), tutup: keteranganTutup(o) }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [includeGudang, outlets, periodeMulai])

  // Pilihan outlet yang tutup sebelum periode ini → kembali ke Semua Outlet.
  useEffect(() => {
    if (!periodeMulai || value === 'all') return
    if (value === 'ss-online') {
      const ssOnline = outlets.find((o) => o.id === 'ss-online')
      const statusSsOnline = ssOnline?.nonaktif_at ? ssOnline : SS_ONLINE_STATUS_TUTUP
      if (!outletTampilDiPeriode(statusSsOnline, periodeMulai)) onChange('all')
      return
    }
    const terpilih = outlets.find((o) => o.id === value)
    if (terpilih && !outletTampilDiPeriode(terpilih, periodeMulai)) onChange('all')
  }, [periodeMulai, value, outlets, onChange])

  // Filter based on search query
  const q = query.trim().toLowerCase()
  const filteredTop = useMemo(() => {
    if (!q) return topOptions
    return topOptions.filter(o => o.name.toLowerCase().includes(q))
  }, [topOptions, q])

  const filteredMitra = useMemo(() => {
    if (!q) return mitraOptions
    return mitraOptions.filter(o => o.name.toLowerCase().includes(q))
  }, [mitraOptions, q])

  const filteredInternal = useMemo(() => {
    if (!q) return internalOptions
    return internalOptions.filter(o => o.name.toLowerCase().includes(q))
  }, [internalOptions, q])

  const filteredGudang = useMemo(() => {
    if (!q) return gudangOptions
    return gudangOptions.filter(o => o.name.toLowerCase().includes(q))
  }, [gudangOptions, q])

  // Determine Selected Label
  const selectedLabel = useMemo(() => {
    if (value === 'all') {
      if (includeAll) return 'Semua Outlet'
      if (outlets && outlets.length === 1) return cleanOutletName(outlets[0].name)
      return 'Semua Outlet'
    }
    if (value === 'ss-online') {
      const foundTop = topOptions.find((o) => o.id === 'ss-online')
      return foundTop?.tutup ? `SS ONLINE · ${foundTop.tutup}` : 'SS ONLINE'
    }
    const found = [...mitraOptions, ...internalOptions, ...gudangOptions].find((o) => o.id === value)
    if (found) return found.tutup ? `${found.name} · ${found.tutup}` : found.name
    if (outlets && outlets.length === 1) return cleanOutletName(outlets[0].name)
    return placeholder
  }, [value, includeAll, outlets, topOptions, mitraOptions, internalOptions, gudangOptions, placeholder])

  useEffect(() => {
    if (!open) return
    searchRef.current?.focus()
    const onClickOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className={`relative w-full sm:w-auto ${className || ''}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full sm:w-auto flex items-center gap-2 pl-9 pr-8 py-2.5 sm:py-2 bg-suka-cream/30 border border-suka-gray-200 focus:border-suka-orange focus:ring-2 focus:ring-suka-orange/10 rounded-xl text-xs font-bold text-suka-brown outline-none cursor-pointer transition-all relative min-w-[150px] sm:min-w-[180px]"
      >
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-suka-brown/50">
          <Store className="w-4 h-4" />
        </span>
        <span className="truncate text-left flex-1">{selectedLabel}</span>
        <ChevronDown className={`absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-suka-brown/40 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-20 mt-1.5 w-full sm:w-64 left-0 bg-white border border-suka-gray-200 rounded-xl shadow-lg shadow-suka-brown/10 overflow-hidden">
          <div className="relative p-2 border-b border-suka-gray-100">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-suka-brown/40" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari outlet..."
              className="w-full pl-7 pr-2 py-1.5 text-xs font-semibold text-suka-brown bg-suka-cream/40 rounded-lg outline-none focus:ring-2 focus:ring-suka-orange/15 placeholder:text-suka-brown/30 placeholder:font-medium"
            />
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {/* Top Options (Semua Outlet & SS ONLINE) */}
            {filteredTop.map((o) => {
              const isActive = o.id === value
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(o.id)
                      setOpen(false)
                      setQuery('')
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold text-left transition-colors ${
                      isActive ? 'bg-suka-orange/10 text-suka-orange' : 'text-suka-brown hover:bg-suka-cream/60'
                    }`}
                  >
                    <span className="truncate">{o.name}</span>
                    {o.tutup && (
                      <span className="ml-auto shrink-0 rounded-md bg-suka-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-suka-gray-500">
                        {o.tutup}
                      </span>
                    )}
                    {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                </li>
              )
            })}

            {/* Separator / Header: Outlet Mitra */}
            {filteredMitra.length > 0 && (
              <li>
                <div className="px-3 pt-2.5 pb-1 text-[10px] font-extrabold text-suka-brown/50 uppercase tracking-wider border-t border-suka-gray-100 flex items-center justify-between">
                  <span>Outlet Mitra</span>
                  <span className="text-[9px] font-semibold text-suka-gray-400">({filteredMitra.length})</span>
                </div>
                <ul>
                  {filteredMitra.map((o) => {
                    const isActive = o.id === value
                    return (
                      <li key={o.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onChange(o.id)
                            setOpen(false)
                            setQuery('')
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold text-left transition-colors ${
                            isActive ? 'bg-suka-orange/10 text-suka-orange' : 'text-suka-brown hover:bg-suka-cream/60'
                          }`}
                        >
                          <span className="truncate">{o.name}</span>
                          {o.tutup && (
                            <span className="ml-auto shrink-0 rounded-md bg-suka-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-suka-gray-500">
                              {o.tutup}
                            </span>
                          )}
                          {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            )}

            {/* Separator / Header: Outlet Internal */}
            {filteredInternal.length > 0 && (
              <li>
                <div className="px-3 pt-2.5 pb-1 text-[10px] font-extrabold text-suka-brown/50 uppercase tracking-wider border-t border-suka-gray-100 flex items-center justify-between">
                  <span>Outlet Internal</span>
                  <span className="text-[9px] font-semibold text-suka-gray-400">({filteredInternal.length})</span>
                </div>
                <ul>
                  {filteredInternal.map((o) => {
                    const isActive = o.id === value
                    return (
                      <li key={o.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onChange(o.id)
                            setOpen(false)
                            setQuery('')
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold text-left transition-colors ${
                            isActive ? 'bg-suka-orange/10 text-suka-orange' : 'text-suka-brown hover:bg-suka-cream/60'
                          }`}
                        >
                          <span className="truncate">{o.name}</span>
                          {o.tutup && (
                            <span className="ml-auto shrink-0 rounded-md bg-suka-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-suka-gray-500">
                              {o.tutup}
                            </span>
                          )}
                          {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            )}

            {/* Separator / Header: Gudang */}
            {filteredGudang.length > 0 && (
              <li>
                <div className="px-3 pt-2.5 pb-1 text-[10px] font-extrabold text-suka-brown/50 uppercase tracking-wider border-t border-suka-gray-100 flex items-center justify-between">
                  <span>Gudang</span>
                  <span className="text-[9px] font-semibold text-suka-gray-400">({filteredGudang.length})</span>
                </div>
                <ul>
                  {filteredGudang.map((o) => {
                    const isActive = o.id === value
                    return (
                      <li key={o.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onChange(o.id)
                            setOpen(false)
                            setQuery('')
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold text-left transition-colors ${
                            isActive ? 'bg-suka-orange/10 text-suka-orange' : 'text-suka-brown hover:bg-suka-cream/60'
                          }`}
                        >
                          <span className="truncate">{o.name}</span>
                          {o.tutup && (
                            <span className="ml-auto shrink-0 rounded-md bg-suka-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-suka-gray-500">
                              {o.tutup}
                            </span>
                          )}
                          {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            )}

            {filteredTop.length === 0 && filteredMitra.length === 0 && filteredInternal.length === 0 && filteredGudang.length === 0 && (
              <li className="px-3 py-4 text-xs text-suka-brown/40 font-medium italic text-center">
                Outlet tidak ditemukan
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}


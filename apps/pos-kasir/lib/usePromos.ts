'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { calculateItemPrice, calculateGlobalDiscount, isPromoEligible, isMenuExcludedFromPromo, promoBerlakuDiKanal } from './promo-calculator'
import { db } from '@/lib/db'

export type OutletPromo = {
  id: string
  promo_name?: string | null
  outlet_id: string
  scope: 'global' | 'item'
  menu_item_id: string | null
  discount_type: 'percentage' | 'nominal' | 'buy_one_get_one'
  discount_value: number
  is_active: boolean
  min_purchase?: number | null
  usage_limit?: number | null
  current_usage?: number
  quota_scope?: 'global' | 'per_outlet'
  /** Promo terjadwal: belum berlaku sebelum waktu ini. NULL = berlaku sejak diaktifkan. */
  start_date?: string | null
  end_date?: string | null
  apply_to_food_apps?: boolean
  /** Berlaku di kasir offline. null/undefined = true (promo lama). */
  apply_to_offline?: boolean | null
  /** Harga promo dibulatkan ke atas ke kelipatan ini. null = tidak dibulatkan. */
  pembulatan_harga?: number | null
  /** Pembulatan per Food App ({"gofood":100,"grabfood":0,…}); kunci tidak ada = ikut pembulatan_harga. */
  pembulatan_per_kanal?: Partial<Record<'gofood' | 'grabfood' | 'shopeefood' | 'tiktok_go', number | null>> | null
  /** Saklar per Food App. null/undefined = ikut apply_to_food_apps (promo lama). */
  apply_to_gofood?: boolean | null
  apply_to_grabfood?: boolean | null
  apply_to_shopeefood?: boolean | null
  apply_to_tiktok_go?: boolean | null
  buy_quantity?: number
  get_quantity?: number
  /** Menu yang dikecualikan dari promo global. Kosong = semua menu ikut. */
  excluded_menu_item_ids?: string[] | null
}

export function usePromos(outletId: string | undefined) {
  const [promos, setPromos] = useState<OutletPromo[]>([])
  const [loading, setLoading] = useState(true)
  // Tick setiap 5 detik → memaksa re-render sehingga isPromoEligible dievaluasi
  // ulang tepat saat start_date/end_date tercapai tanpa menunggu polling berikutnya.
  const [now, setNow] = useState<number>(() => Date.now())

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(tick)
  }, [])

  useEffect(() => {
    if (!outletId) {
      setPromos([])
      setLoading(false)
      return
    }

    async function load(isSilent = false) {
      try {
        if (!isSilent) setLoading(true)
        const supabase = createClient()
        const { data, error } = await supabase
          .from('outlet_promos')
          .select('*')
          .eq('outlet_id', outletId)
          .eq('is_active', true)

        if (error) throw error
        setPromos(data || [])
        // Cache promo ke IndexedDB untuk dipakai saat offline
        await db.app_state.put({ key: `promos:${outletId}`, value: data || [], synced_at: Date.now() }).catch(() => {})
      } catch (err) {
        console.warn('Failed to load promos, fallback ke cache IndexedDB:', err)
        const cached = await db.app_state.get(`promos:${outletId}`).catch(() => undefined)
        if (cached?.value) setPromos(cached.value)
      } finally {
        setLoading(false)
      }
    }

    load()

    const supabase = createClient()
    const uniqueId = Math.random().toString(36).substring(7)
    const channel = supabase
      .channel(`promos-realtime-${outletId}-${uniqueId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'outlet_promos', filter: `outlet_id=eq.${outletId}` },
        () => load(true)
      )
      .subscribe()

    // Fallback polling bila realtime (sudah difilter per outlet) sesaat
    // terputus. Dulu 5 detik — query DB + tulis IndexedDB tiap 5 detik per
    // kasir. Jadwal mulai/selesai promo TIDAK bergantung polling ini: sudah
    // ditangani ticker `now` (5 detik) di atas. Dilewati saat tab tersembunyi
    // (saat terlihat lagi, handleVisibility langsung memuat ulang).
    const interval = setInterval(() => {
      if (document.hidden) return
      load(true)
    }, 60_000)

    // Re-fetch segera saat tab kembali aktif (misalnya kasir alt-tab lalu balik).
    const handleVisibility = () => { if (!document.hidden) load(true) }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      supabase.removeChannel(channel)
      clearInterval(interval)
    }
  }, [outletId])

  // ─── Derived: hanya promo yang BENAR-BENAR sedang berjalan ─────────────────
  // Menggunakan `now` dari state sehingga komponen konsumen re-render
  // secara otomatis setiap 5 detik — bukan hanya saat data baru datang.
  // globalPromo/itemPromos dipakai label "Diskon (…)", ajakan min. belanja, dan
  // lencana di kasir/kiosk — semuanya konteks offline, jadi promo khusus
  // Food Apps disaring di sini. Harga tetap dihitung per kanal di calcItemPrice.
  const offlinePromos = promos.filter(p => promoBerlakuDiKanal(p))
  const activeGlobalPromo = offlinePromos.find(p => p.scope === 'global' && isPromoEligible(p, now)) ?? null
  const activeItemPromos  = offlinePromos.filter(p => p.scope === 'item' && isPromoEligible(p, now))

  const calcItemPrice = (
    originalPrice: number,
    menuId: string,
    cartBaseSubtotal?: number,
    salesSource?: string,
    channelPrices?: Record<string, number> | null,
    opts?: { ignoreFoodAppRule?: boolean }
  ): number => {
    return calculateItemPrice(originalPrice, menuId, promos, cartBaseSubtotal, salesSource, channelPrices, now, opts)
  }

  const calcGlobalDiscount = (subtotal: number): number => {
    return calculateGlobalDiscount(subtotal, promos)
  }

  /**
   * Promo yang sedang AKTIF, di dalam jendela jadwal, dan berlaku di kanal
   * `salesSource` (kosong = kasir offline).
   */
  const getPromoForMenu = (menuId: string, salesSource?: string | null): OutletPromo | null => {
    const kanal = promos.filter(p => promoBerlakuDiKanal(p, salesSource) && isPromoEligible(p, now))
    const global = kanal.find(p => p.scope === 'global')
    if (global && !isMenuExcludedFromPromo(global, menuId)) return global
    return kanal.find(p => p.scope === 'item' && p.menu_item_id === menuId) ?? null
  }

  /**
   * Promo yang is_active=true tapi start_date masih di depan (belum mulai).
   * Dipakai untuk badge "Terjadwal" di kartu menu kasir — bukan untuk kalkulasi harga.
   */
  const getScheduledPromoForMenu = (menuId: string): OutletPromo | null => {
    const isScheduled = (p: OutletPromo) => {
      if (!p.is_active) return false
      if (!p.start_date) return false
      const start = new Date(p.start_date).getTime()
      // Jika sudah lewat end_date juga bukan "terjadwal"
      if (p.end_date) {
        const end = new Date(p.end_date).getTime()
        if (!isNaN(end) && end < now) return false
      }
      return !isNaN(start) && start > now
    }

    const globalSched = offlinePromos.find(p => p.scope === 'global' && isScheduled(p) && !isMenuExcludedFromPromo(p, menuId))
    if (globalSched) return globalSched

    return offlinePromos.find(p => p.scope === 'item' && p.menu_item_id === menuId && isScheduled(p)) ?? null
  }

  return {
    promos,
    loading,
    /** Promo global yang SEDANG BERJALAN (lolos jadwal & kuota). */
    globalPromo: activeGlobalPromo,
    /** Promo per-item yang SEDANG BERJALAN (lolos jadwal & kuota). */
    itemPromos: activeItemPromos,
    calculateItemPrice: calcItemPrice,
    calculateGlobalDiscount: calcGlobalDiscount,
    getPromoForMenu,
    getScheduledPromoForMenu,
  }
}

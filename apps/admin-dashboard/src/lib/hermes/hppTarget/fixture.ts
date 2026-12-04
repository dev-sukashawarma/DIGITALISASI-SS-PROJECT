import type { ItemHppLayar } from '@/lib/hpp/layarHpp'
import type { KonteksHppTarget } from './tipe'

const dasar = {
  categoryOrder: 1,
  sortOrder: 0,
  channelPrices: {},
  channelHpp: {},
  isAvailable: true,
  isAvailableOnline: false,
  availableOnlineChannels: null,
  isPackage: false,
  isPartial: false,
  updatedAt: null,
  updatedBy: null,
}

export const itemHppPalsu: ItemHppLayar[] = [
  { ...dasar, id: 'm1', name: 'Original Ayam Jumbo', category: 'Shawarma', categoryId: 'shawarma', price: 35_000, hppOverride: 20_000, hpp: 18_000 },
  { ...dasar, id: 'm2', name: 'Original Sapi Sedang', category: 'Shawarma', categoryId: 'shawarma', price: 25_000, hppOverride: null, hpp: 12_000 },
  {
    ...dasar, id: 'm3', name: 'Shawarma Duo Combo', category: 'Paket', categoryId: 'paket', price: 50_000, hppOverride: null, hpp: 29_000,
    isPackage: true, isPartial: true,
  },
  { ...dasar, id: 'm4', name: 'Menu Arsip Online', category: 'SS Online', categoryId: 'ecommerce', price: 20_000, hppOverride: 10_000, hpp: null },
  { ...dasar, id: 'm5', name: 'Menu Mati', category: 'Shawarma', categoryId: 'shawarma', price: 20_000, hppOverride: 10_000, hpp: null, isAvailable: false },
]

export const hppTargetPalsu: KonteksHppTarget = {
  hariIni: '2026-12-04',
  itemHpp: async () => itemHppPalsu,
  papanTarget: async (dari, sampai) => {
    const hari = []
    for (let d = Number(dari.slice(8)); d <= Number(sampai.slice(8)); d++) {
      const tanggal = `${sampai.slice(0, 8)}${String(d).padStart(2, '0')}`
      hari.push({
        tanggal,
        baris: [
          { outlet_id: 'o1', outlet_name: 'SUKA SHAWARMA EMPANG', target_amount: 5_000_000, omzet_today: 6_000_000, date_value: tanggal, pct: 120 },
          { outlet_id: 'o2', outlet_name: 'MITRA CIBINONG', target_amount: 4_000_000, omzet_today: 2_000_000, date_value: tanggal, pct: 50 },
        ],
      })
    }
    return hari
  },
}

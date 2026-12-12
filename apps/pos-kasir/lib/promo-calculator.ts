export type PromoScope = 'global' | 'item';
export type PromoType = 'percentage' | 'nominal' | 'buy_one_get_one';

export interface BasePromo {
  id?: string;
  promo_name?: string | null;
  scope: PromoScope;
  menu_item_id: string | null;
  discount_type: PromoType;
  discount_value: number;
  is_active: boolean;
  min_purchase?: number | null;
  usage_limit?: number | null;
  current_usage?: number;
  quota_scope?: 'global' | 'per_outlet';
  /** Promo terjadwal: belum berlaku sebelum waktu ini. NULL = berlaku sejak diaktifkan. */
  start_date?: string | null;
  end_date?: string | null;
  /** Promo harian (Happy Hour): hanya berlaku dalam rentang jam ini setiap harinya. Format 'HH:mm:ss' */
  daily_start_time?: string | null;
  daily_end_time?: string | null;
  apply_to_food_apps?: boolean;
  /**
   * Berlaku di kasir offline (walk-in, kiosk, order manual non-food-app).
   * Kolom baru (Des 2026); undefined/null = true agar promo lama & cache
   * IndexedDB yang belum punya kolom ini tetap berperilaku seperti dulu.
   */
  apply_to_offline?: boolean | null;
  /**
   * Saklar per Food App (Des 2026). null/undefined = ikut apply_to_food_apps
   * (perilaku lama, promo dari editor marcom, cache IndexedDB lama).
   */
  apply_to_gofood?: boolean | null;
  apply_to_grabfood?: boolean | null;
  apply_to_shopeefood?: boolean | null;
  apply_to_tiktok_go?: boolean | null;
  /**
   * Harga promo dibulatkan KE ATAS ke kelipatan ini (100/500/1000), tidak
   * pernah melebihi harga acuan. null/undefined = tidak dibulatkan (promo lama).
   */
  pembulatan_harga?: number | null;
  /**
   * Pembulatan per Food App (12 Des 2026), mis. {"gofood":100,"grabfood":0,
   * "shopeefood":500}. Kunci = kolom saklar tanpa "apply_to_"; 0 = tidak
   * dibulatkan; kunci tidak ada / null = ikut pembulatan_harga.
   */
  pembulatan_per_kanal?: Partial<Record<'gofood' | 'grabfood' | 'shopeefood' | 'tiktok_go', number | null>> | null;
  buy_quantity?: number;
  get_quantity?: number;
  /**
   * Menu yang dikecualikan dari promo GLOBAL. Kosong/null = semua menu ikut.
   * Menu yang dikecualikan jatuh ke promo per-menu bila ada.
   */
  excluded_menu_item_ids?: string[] | null;
}

/** Menu ini dikecualikan admin dari promo tersebut? (hanya bermakna untuk scope global) */
export function isMenuExcludedFromPromo(promo: Pick<BasePromo, 'excluded_menu_item_ids'>, menuId: string): boolean {
  const list = promo.excluded_menu_item_ids;
  return Array.isArray(list) && list.length > 0 && list.includes(menuId);
}

/**
 * Bulatkan harga promo ke atas ke kelipatan `kelipatan`, dibatasi harga acuan.
 * Sama dengan admin-dashboard lib/hargaPromoPerKanal.ts → bulatkanHargaPromo.
 */
export function bulatkanHargaPromo(harga: number, acuan: number, kelipatan?: number | null): number {
  const k = Number(kelipatan) || 0;
  if (k <= 0 || harga <= 0) return harga;
  return Math.min(acuan, Math.ceil(harga / k) * k);
}

export function isScheduledPromo(promo: BasePromo): boolean {
  return Boolean(promo.start_date || promo.end_date || promo.daily_start_time || promo.daily_end_time);
}

const FOOD_APP_CHANNELS = ['gofood', 'grabfood', 'shopeefood', 'tiktok', 'tiktokgo', 'tiktok_go'];
const TIKTOK_GO_CHANNELS = ['tiktok', 'tiktokgo', 'tiktok_go'];

type KolomFoodApp = 'apply_to_gofood' | 'apply_to_grabfood' | 'apply_to_shopeefood' | 'apply_to_tiktok_go';

/** Kolom saklar promo untuk kanal Food App tsb (null bila bukan Food App). */
function kolomFoodApp(salesSource?: string | null): KolomFoodApp | null {
  const ch = (salesSource || '').toLowerCase();
  if (ch === 'gofood') return 'apply_to_gofood';
  if (ch === 'grabfood') return 'apply_to_grabfood';
  if (ch === 'shopeefood') return 'apply_to_shopeefood';
  if (TIKTOK_GO_CHANNELS.includes(ch)) return 'apply_to_tiktok_go';
  return null;
}

/**
 * Kelipatan pembulatan harga promo untuk kanal ini. Food App memakai entrinya
 * di pembulatan_per_kanal bila ada (0 = tidak dibulatkan); kanal lain dan
 * promo lama memakai pembulatan_harga. Sama dengan admin-dashboard
 * lib/hargaPromoPerKanal.ts → pembulatanKanal dan POS native Promo.roundingFor.
 */
export function pembulatanUntukKanal(
  promo: Pick<BasePromo, 'pembulatan_harga' | 'pembulatan_per_kanal'>,
  salesSource?: string | null
): number | null {
  const kolom = kolomFoodApp(salesSource);
  const peta = promo.pembulatan_per_kanal;
  if (kolom && peta && typeof peta === 'object') {
    const kunci = kolom.replace('apply_to_', '') as keyof NonNullable<BasePromo['pembulatan_per_kanal']>;
    if (Object.prototype.hasOwnProperty.call(peta, kunci) && peta[kunci] !== null && peta[kunci] !== undefined) {
      return Number(peta[kunci]) || 0;
    }
  }
  return promo.pembulatan_harga ?? null;
}

export function isFoodAppChannel(salesSource?: string | null): boolean {
  return salesSource ? FOOD_APP_CHANNELS.includes(salesSource.toLowerCase()) : false;
}


/**
 * Promo ini boleh dipakai di kanal penjualan tsb?
 * - Food App (GoFood, GrabFood, ShopeeFood, TikTok Go) → kolom saklarnya
 *   sendiri (apply_to_gofood, …); null/undefined = ikut apply_to_food_apps.
 * - Selain itu (walk-in, kiosk, order manual offline) → apply_to_offline
 *   (null/undefined dianggap true: perilaku lama, promo selalu berlaku di kasir).
 * Dipakai kalkulator harga DAN route server yang mencatat promo terpakai,
 * supaya kuota tidak terpotong oleh promo yang tidak berlaku di kanal itu.
 */
export function promoBerlakuDiKanal(
  promo: Pick<BasePromo, 'apply_to_food_apps' | 'apply_to_offline' | KolomFoodApp>,
  salesSource?: string | null
): boolean {
  const kolom = kolomFoodApp(salesSource);
  if (kolom) {
    const v = promo[kolom];
    return v === null || v === undefined ? Boolean(promo.apply_to_food_apps) : v;
  }
  if (isFoodAppChannel(salesSource)) return Boolean(promo.apply_to_food_apps);
  return promo.apply_to_offline !== false;
}

function parseTimeStr(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const parts = timeStr.split(':');
  if (parts.length < 2) return null;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const s = parts.length > 2 ? parseInt(parts[2], 10) : 0;
  if (isNaN(h) || isNaN(m)) return null;
  return (h * 60 * 60 + m * 60 + s) * 1000;
}

/**
 * Promo sedang berada di dalam jendela jadwalnya?
 *
 * start_date/end_date bertipe timestamptz (instant absolut), jadi perbandingan
 * ini benar tanpa peduli zona waktu perangkat kasir ?" perangkat yang diset
 * WITA tidak akan menyalakan promo satu jam lebih awal.
 */
export function isPromoScheduleRunning(promo: BasePromo, now: number = Date.now()): boolean {
  if (promo.start_date) {
    const start = new Date(promo.start_date).getTime();
    if (isNaN(start) || start > now) return false;
  }
  if (promo.end_date) {
    const end = new Date(promo.end_date).getTime();
    if (isNaN(end) || end <= now) return false;
  }

  // Cek jam operasional harian (Happy Hour)
  const dailyStart = parseTimeStr(promo.daily_start_time);
  const dailyEnd = parseTimeStr(promo.daily_end_time);
  
  if (dailyStart !== null && dailyEnd !== null) {
    // WIB adalah UTC + 7 jam. Kita hitung sisa milidetik dari tengah malam WIB.
    const WIB_OFFSET = 7 * 60 * 60 * 1000;
    const DAY_MS = 24 * 60 * 60 * 1000;
    
    const nowTimeInDay = (now + WIB_OFFSET) % DAY_MS;

    if (dailyStart <= dailyEnd) {
      if (nowTimeInDay < dailyStart || nowTimeInDay >= dailyEnd) {
        return false;
      }
    } else {
      // Promo melewati tengah malam (misal 22:00 - 02:00)
      if (nowTimeInDay < dailyStart && nowTimeInDay >= dailyEnd) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Promo layak dipakai: aktif, di dalam jadwal, kuota belum habis.
 * min_purchase dicek terpisah karena bergantung isi keranjang.
 */
export function isPromoEligible(promo: BasePromo, now: number = Date.now()): boolean {
  if (!promo.is_active) return false;
  if (!isPromoScheduleRunning(promo, now)) return false;
  if (promo.usage_limit && (promo.current_usage || 0) >= promo.usage_limit) return false;
  return true;
}

/**
 * Harga acuan (list price) sebelum promo. Untuk channel yang punya harga
 * sendiri (mis. GoFood di-markup untuk nutupi komisi), acuannya harga channel
 * — BUKAN harga menu biasa, supaya markup channel tidak salah tercatat
 * sebagai diskon negatif.
 */
export function resolveBasePrice(
  originalPrice: number,
  salesSource?: string,
  channelPrices?: Record<string, number> | null
): number {
  if (salesSource && channelPrices && channelPrices[salesSource.toLowerCase()] !== undefined) {
    return channelPrices[salesSource.toLowerCase()];
  }
  return originalPrice;
}

export function calculateItemPrice(
  originalPrice: number,
  menuId: string,
  promos: BasePromo[],
  cartBaseSubtotal?: number,
  salesSource?: string,
  channelPrices?: Record<string, number> | null,
  now: number = Date.now(),
  // Tidak dipakai lagi (dipertahankan agar pemanggil lama tetap kompatibel).
  // Sejak 11 Des 2026 (keputusan owner) promo POS yang menyala untuk sebuah Food
  // App memotong harga item Food Apps seperti di kasir offline: harga promo masuk
  // unit_price/total_amount, potongannya dicatat di discount_amount. Subsidi
  // aplikasi (promo_subsidy) tetap terpisah dan tidak memotong total_amount.
  _opts?: { ignoreFoodAppRule?: boolean }
): number {
  const basePrice = resolveBasePrice(originalPrice, salesSource, channelPrices);

  // Hanya promo yang berlaku di kanal ini (mis. promo khusus Food Apps tidak
  // memotong harga di kasir offline).
  const kanalPromos = promos.filter(p => promoBerlakuDiKanal(p, salesSource));

  // Gunakan isPromoEligible (bukan sekadar .is_active) agar jadwal & kuota
  // diperiksa di titik yang sama — mencegah promo aktif sebelum start_date.
  // Buy X Get Y semua menu tidak memotong harga unit (hadiahnya baris Rp 0
  // terpisah). Tanpa penyaring ini nilai 0,01 terbaca sebagai diskon 0,01%:
  // Rp 23.000 jadi Rp 22.998. Padanan CalculateCartUseCase di POS native.
  const globalPromo = kanalPromos.find(p => p.scope === 'global' && p.discount_type !== 'buy_one_get_one' && isPromoEligible(p, now));
  const itemPromos = kanalPromos.filter(p => p.scope === 'item' && isPromoEligible(p, now));

  // Global promo berlaku untuk semua item KECUALI yang dikecualikan admin,
  // asalkan di dalam jadwal & kuota. Menu yang dikecualikan jatuh ke promo per item.
  if (globalPromo && !isMenuExcludedFromPromo(globalPromo, menuId)) {
    if (!isPromoEligible(globalPromo, now)) {
      // Belum mulai / sudah lewat / kuota habis → jatuh ke promo per item.
    } else {
      let apply = true;
      if (globalPromo.min_purchase && globalPromo.min_purchase > 0) {
        if (cartBaseSubtotal !== undefined && cartBaseSubtotal < globalPromo.min_purchase) {
          apply = false; // Not reached min purchase
        }
      }
      
      if (apply) {
        if (globalPromo.discount_type === 'nominal') {
          return bulatkanHargaPromo(Math.max(0, Math.round(basePrice - globalPromo.discount_value)), basePrice, pembulatanUntukKanal(globalPromo, salesSource));
        } else {
          return bulatkanHargaPromo(Math.max(0, Math.round(basePrice * (1 - globalPromo.discount_value / 100))), basePrice, pembulatanUntukKanal(globalPromo, salesSource));
        }
      }
    }
  }

  const promo = itemPromos.find(p => p.menu_item_id === menuId);
  if (!promo) return basePrice;
  // Buy X Get Y menambahkan line hadiah di jalur checkout/POS; harga unit
  // berbayar tidak pernah didiskon oleh kalkulator harga.
  if (promo.discount_type === 'buy_one_get_one') return basePrice;
  // Kanal (Food Apps / TikTok Go / kasir) sudah disaring lewat kanalPromos.

  // isPromoEligible sudah dipanggil saat membangun itemPromos di atas,
  // sehingga promo di sini pasti sudah lolos jadwal & kuota.
  // Guard ini dipertahankan sebagai lapisan defensif.
  if (!isPromoEligible(promo, now)) {
    return basePrice;
  }

  if (promo.min_purchase && promo.min_purchase > 0) {
    if (cartBaseSubtotal !== undefined && cartBaseSubtotal < promo.min_purchase) {
      return basePrice; // Not reached min purchase
    }
  }

  if (promo.discount_type === 'nominal') {
    return bulatkanHargaPromo(Math.max(0, Math.round(basePrice - promo.discount_value)), basePrice, pembulatanUntukKanal(promo, salesSource));
  } else {
    return bulatkanHargaPromo(Math.max(0, Math.round(basePrice * (1 - promo.discount_value / 100))), basePrice, pembulatanUntukKanal(promo, salesSource));
  }
}

export function calculateGlobalDiscount(
  subtotal: number,
  promos: BasePromo[]
): number {
  return 0; // Global promos are now applied directly per-item in calculateItemPrice
}

/**
 * Selisih antara harga acuan dan harga jual setelah promo, dikali quantity.
 * Dipakai route pembuatan order untuk MENCATAT diskon per-item ke
 * orders.discount_amount — sebelumnya diskon ini dibakar ke unit_price dan
 * hilang, sehingga "Omzet Kotor" di laporan understated.
 */
export function calculateItemDiscount(
  originalPrice: number,
  unitPrice: number,
  quantity: number,
  opts?: { isGiveaway?: boolean }
): number {
  // Endorse/giveaway digratiskan sepenuhnya — bukan potongan penjualan, jadi
  // tidak ikut Total Potongan (keputusan owner 2026-07-31).
  if (opts?.isGiveaway) return 0;
  return Math.max(0, (originalPrice - unitPrice) * quantity);
}

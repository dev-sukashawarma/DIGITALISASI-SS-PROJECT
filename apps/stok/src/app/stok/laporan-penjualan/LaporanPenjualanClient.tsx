'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShoppingBag,
  Banknote,
  Calendar,
  Clock,
  Search,
  Store,
  Flame,
  UtensilsCrossed,
  ArrowLeft,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Select } from '@suka/design-system';
import { toast } from 'sonner';
import { refreshLaporanPenjualan } from '@/app/actions/laporanPenjualan';

type DateRange = 'today' | 'yesterday' | '7days' | '30days' | 'all' | 'custom';

const RANGE_LABELS: Record<DateRange, string> = {
  today: 'Hari Ini',
  yesterday: 'Kemarin',
  '7days': '7 Hari Terakhir',
  '30days': '30 Hari Terakhir',
  all: 'Semua Waktu',
  custom: 'Kustom Tanggal',
};

const getTodayWib = () => {
  const d = new Date();
  const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
  const wib = new Date(utc + (3600000 * 7));
  const y = wib.getFullYear();
  const m = String(wib.getMonth() + 1).padStart(2, '0');
  const day = String(wib.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatDateIndo = (dStr: string) => {
  if (!dStr) return '';
  try {
    const parts = dStr.split('-');
    if (parts.length !== 3) return dStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return `${parseInt(parts[2], 10)} ${months[parseInt(parts[1], 10) - 1]} ${parts[0]}`;
  } catch (_) {
    return dStr;
  }
};

const formatRupiah = (amount: number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

interface LaporanPenjualanClientProps {
  analytics: {
    totalRevenue: number;
    netRevenue: number;
    totalDeductions: number;
    totalOrders: number;
    totalItemsSold: number;
    avgOrderValue: number;
    canceledCount: number;
    peakHour: number | null;
    hourly: number[];
    hourlyRevenue: number[];
    hourlyPorsi: number[];
    channelStats: Record<string, { label: string; count: number; revenue: number; porsi: number; pesananTakDihitung?: number }>;
    bestSellers: Array<{ name: string; qty: number; revenue: number; orderCount: number; fromPackage?: string | null }>;
    outletVolumeList: Array<{
      outletId: string;
      outletName: string;
      category: 'mitra' | 'internal';
      totalRevenue: number;
      totalOrders: number;
      itemsSold: number;
      items: Record<string, number>;
    }>;
  };
  outlets: Array<{
    id: string;
    name: string;
    cleanName: string;
    category: 'mitra' | 'internal';
    tutup?: boolean;
  }>;
  /** Jumlah outlet di pemilih yang belum tutup. */
  jumlahOutletAktif?: number;
  initialFilters: {
    range: string;
    customStart: string;
    customEnd: string;
    channelFilter: string;
    outletFilter: string;
  };
  staffName?: string;
  /** Rentang tanggal WIB yang benar-benar ditampilkan — dipakai tombol Refresh. */
  dateRange?: { from: string; to: string };
}

export default function LaporanPenjualanClient({
  analytics,
  outlets,
  initialFilters,
  staffName = 'Admin Kitchen',
  jumlahOutletAktif,
  dateRange,
}: LaporanPenjualanClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [menuSearch, setMenuSearch] = useState('');
  const [outletSearch, setOutletSearch] = useState('');
  const [outletCategoryTab, setOutletCategoryTab] = useState<'all' | 'internal' | 'mitra'>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Sync state dengan URL query params
  const range = (searchParams.get('range') || initialFilters.range) as DateRange;
  const customStart = searchParams.get('customStart') || initialFilters.customStart;
  const customEnd = searchParams.get('customEnd') || initialFilters.customEnd;
  const channelFilter = searchParams.get('channel') || initialFilters.channelFilter;
  const outletFilter = searchParams.get('outlet_id') || initialFilters.outletFilter;

  const updateFilters = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== 'all') {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const updateCustomRange = (start: string, end: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('range', 'custom');
    if (start) params.set('customStart', start);
    if (end) params.set('customEnd', end);
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    // Data hari lampau disimpan dalam cache ringkasan harian (1 jam); tombol ini
    // membuangnya untuk rentang yang sedang dilihat agar dihitung ulang dari database.
    if (dateRange) {
      try {
        await refreshLaporanPenjualan(dateRange.from, dateRange.to);
      } catch (err) {
        console.error('Gagal membuang cache laporan:', err);
      }
    }
    router.refresh();
    setTimeout(() => setIsRefreshing(false), 800);
  };

  // Pengelompokan outlet Internal & Mitra untuk Dropdown
  const internalOutlets = useMemo(() => outlets.filter(o => o.category === 'internal'), [outlets]);
  const mitraOutlets = useMemo(() => outlets.filter(o => o.category === 'mitra'), [outlets]);

  const defaultDate = dateRange?.from || getTodayWib();
  const [localStart, setLocalStart] = useState(customStart || defaultDate);
  const [localEnd, setLocalEnd] = useState(customEnd || dateRange?.to || defaultDate);

  useEffect(() => {
    if (customStart) setLocalStart(customStart);
    if (customEnd) setLocalEnd(customEnd);
  }, [customStart, customEnd]);

  const handleApplyCustom = () => {
    if (!localStart || !localEnd) return;
    if (localEnd < localStart) {
      toast.error('Tanggal akhir tidak boleh lebih awal dari tanggal awal');
      return;
    }
    updateCustomRange(localStart, localEnd);
  };

  // Filter menu items berdasarkan search
  const filteredBestSellers = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return analytics.bestSellers;
    return analytics.bestSellers.filter(item => 
      item.name.toLowerCase().includes(q) || (item.fromPackage && item.fromPackage.toLowerCase().includes(q))
    );
  }, [analytics.bestSellers, menuSearch]);

  // Filter outlet volume berdasarkan kategori & search
  const filteredOutletVolumes = useMemo(() => {
    let list = analytics.outletVolumeList;
    if (outletCategoryTab !== 'all') {
      list = list.filter(o => o.category === outletCategoryTab);
    }
    const q = outletSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(o => o.outletName.toLowerCase().includes(q));
  }, [analytics.outletVolumeList, outletCategoryTab, outletSearch]);

  // Max porsi item for relative percentage
  const maxItemQty = analytics.bestSellers[0]?.qty || 1;
  const maxHourlyCount = Math.max(...analytics.hourly, 1);

  // Channel configuration
  const CHANNEL_CONFIG: Record<string, { label: string; bg: string; text: string; bar: string; icon: string }> = {
    offline: { label: 'Offline (Kasir + PreOrder WA)', bg: 'bg-emerald-50', text: 'text-emerald-700', bar: 'bg-emerald-500', icon: '🏪' },
    website: { label: 'Website', bg: 'bg-sky-50', text: 'text-sky-700', bar: 'bg-sky-500', icon: '🌐' },
    gofood: { label: 'GoFood', bg: 'bg-red-50', text: 'text-red-700', bar: 'bg-red-500', icon: '🛵' },
    grabfood: { label: 'GrabFood', bg: 'bg-emerald-50', text: 'text-green-700', bar: 'bg-green-600', icon: '🟢' },
    shopeefood: { label: 'ShopeeFood', bg: 'bg-orange-50', text: 'text-orange-700', bar: 'bg-orange-500', icon: '🛒' },
    tiktok: { label: 'TikTok GO', bg: 'bg-gray-100', text: 'text-gray-900', bar: 'bg-gray-800', icon: '🎵' },
    endorse: { label: 'Endorse', bg: 'bg-pink-50', text: 'text-pink-700', bar: 'bg-pink-500', icon: '🎁' },
    lainnya: { label: 'Lainnya', bg: 'bg-amber-50', text: 'text-amber-700', bar: 'bg-amber-500', icon: '📦' },
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-suka-surface-warm text-suka-text pb-28">
      {/* ── Top Header Bar ── */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-suka-border/40 shadow-xs px-4 sm:px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="w-9 h-9 rounded-xl bg-suka-surface-muted hover:bg-suka-surface-peach text-suka-brown flex items-center justify-center transition-all border border-suka-border/50 active:scale-95 shrink-0"
              title="Kembali ke Dashboard Stok"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-black text-suka-brown tracking-tight flex items-center gap-2">
                  <span>📈</span> Laporan Penjualan Semua Outlet
                </h1>
                <span className="text-xs font-black uppercase tracking-wider bg-suka-surface-peach text-suka-brown px-2 py-0.5 rounded-md border border-suka-orange/30">
                  👨‍🍳 {staffName}
                </span>
              </div>
              <p className="text-xs font-semibold text-suka-text-muted/70 mt-0.5">
                Pantau volume porsi, omzet kotor, & tren permintaan menu untuk produksi dapur.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end md:self-auto">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-suka-surface-muted border border-suka-border text-suka-text-muted rounded-xl text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
              title="Perbarui Data Transaksi"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-suka-orange' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── Main Container ── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-5 space-y-6">
        {/* ── Control & Filter Bar ── */}
        <div className="bg-white border border-suka-border/60 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
          {/* Row 1: Date Presets & Outlet Filter */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Date Preset Buttons & Custom Date Range */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(['today', 'yesterday', '7days', '30days'] as DateRange[]).map((r) => (
                <button
                  key={r}
                  onClick={() => updateFilters('range', r)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                    range === r
                      ? 'bg-suka-orange text-white shadow-sm ring-2 ring-suka-orange/20'
                      : 'bg-suka-surface-muted text-suka-text-muted hover:bg-suka-surface-peach hover:text-suka-brown'
                  }`}
                >
                  {RANGE_LABELS[r]}
                </button>
              ))}

              {/* Custom Date Trigger Button */}
              <button
                type="button"
                onClick={() => {
                  const fallback = dateRange?.from || getTodayWib();
                  const s = customStart || fallback;
                  const e = customEnd || dateRange?.to || fallback;
                  setLocalStart(s);
                  setLocalEnd(e);
                  if (range !== 'custom') {
                    updateCustomRange(s, e);
                  }
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                  range === 'custom'
                    ? 'bg-suka-orange text-white shadow-sm ring-2 ring-suka-orange/20'
                    : 'bg-suka-surface-muted text-suka-text-muted hover:bg-suka-surface-peach'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  {range === 'custom' && customStart && customEnd
                    ? customStart === customEnd
                      ? `${formatDateIndo(customStart)}`
                      : `${formatDateIndo(customStart)} - ${formatDateIndo(customEnd)}`
                    : 'Kustom Tanggal'}
                </span>
              </button>
            </div>

            {/* Outlet Filter Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-suka-text-muted uppercase tracking-wider flex items-center gap-1 shrink-0">
                <Store className="w-3.5 h-3.5 text-suka-orange" /> Outlet:
              </span>
              <Select
                value={outletFilter}
                onChange={(val) => updateFilters('outlet_id', val)}
                aria-label="Filter Outlet Laporan Penjualan"
                searchPlaceholder="Cari outlet..."
                className="w-full sm:w-64"
                triggerClassName="bg-suka-surface-muted border-suka-border text-suka-text"
                options={[{ value: 'all', label: `Semua Outlet Aktif (${jumlahOutletAktif ?? outlets.filter((o) => !o.tutup).length})` }]}
                groups={[
                  ...(internalOutlets.length > 0
                    ? [
                        {
                          label: 'OUTLET INTERNAL (PUSAT)',
                          options: internalOutlets.map((o) => ({
                            value: o.id,
                            label: o.cleanName,
                          })),
                        },
                      ]
                    : []),
                  ...(mitraOutlets.length > 0
                    ? [
                        {
                          label: 'OUTLET MITRA',
                          options: mitraOutlets.map((o) => ({
                            value: o.id,
                            label: o.cleanName,
                          })),
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          </div>

          {/* Row 2: Custom Date Inline Bar (directly inline, no modal) */}
          {range === 'custom' && (
            <div className="flex flex-wrap items-center gap-3 p-3 bg-suka-surface-muted rounded-xl border border-suka-border animate-fade-in">
              <span className="text-xs font-black text-suka-brown flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-suka-orange" />
                <span>Pilih Tanggal:</span>
              </span>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-suka-text-muted">Dari:</label>
                <input
                  type="date"
                  value={localStart}
                  onChange={(e) => setLocalStart(e.target.value)}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker();
                    } catch (_) {}
                  }}
                  className="bg-white border border-suka-border text-xs font-bold text-suka-text px-3 py-1.5 rounded-lg outline-none cursor-pointer focus:ring-2 focus:ring-suka-orange"
                />
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-suka-text-muted">Sampai:</label>
                <input
                  type="date"
                  value={localEnd}
                  min={localStart}
                  onChange={(e) => setLocalEnd(e.target.value)}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker();
                    } catch (_) {}
                  }}
                  className="bg-white border border-suka-border text-xs font-bold text-suka-text px-3 py-1.5 rounded-lg outline-none cursor-pointer focus:ring-2 focus:ring-suka-orange"
                />
              </div>

              <button
                type="button"
                onClick={handleApplyCustom}
                disabled={!localStart || !localEnd || localEnd < localStart}
                className="px-4 py-1.5 bg-suka-orange hover:bg-[#d97c2e] disabled:bg-gray-200 disabled:text-gray-400 text-white rounded-lg text-xs font-black shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                Terapkan
              </button>

              {/* Quick shortcut pills */}
              <div className="flex items-center gap-1.5 sm:ml-auto">
                <span className="text-xs text-suka-text-muted/70 font-bold mr-1">Cepat:</span>
                <button
                  type="button"
                  onClick={() => {
                    const t = getTodayWib();
                    setLocalStart(t);
                    setLocalEnd(t);
                    updateCustomRange(t, t);
                  }}
                  className="px-2 py-1 text-xs font-bold rounded-md bg-white hover:bg-suka-surface-peach text-suka-brown border border-suka-border/60 cursor-pointer transition-colors"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = getTodayWib();
                    const startStr = `${t.slice(0, 7)}-01`;
                    setLocalStart(startStr);
                    setLocalEnd(t);
                    updateCustomRange(startStr, t);
                  }}
                  className="px-2 py-1 text-xs font-bold rounded-md bg-white hover:bg-suka-surface-peach text-suka-brown border border-suka-border/60 cursor-pointer transition-colors"
                >
                  Bulan Ini
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = getTodayWib();
                    const curYear = parseInt(t.slice(0, 4), 10);
                    const curMonth = parseInt(t.slice(5, 7), 10);
                    const prevMonthDate = new Date(curYear, curMonth - 2, 1);
                    const lastDayPrevMonth = new Date(curYear, curMonth - 1, 0);
                    const y = prevMonthDate.getFullYear();
                    const m = String(prevMonthDate.getMonth() + 1).padStart(2, '0');
                    const startStr = `${y}-${m}-01`;
                    const endStr = `${y}-${m}-${String(lastDayPrevMonth.getDate()).padStart(2, '0')}`;
                    setLocalStart(startStr);
                    setLocalEnd(endStr);
                    updateCustomRange(startStr, endStr);
                  }}
                  className="px-2 py-1 text-xs font-bold rounded-md bg-white hover:bg-suka-surface-peach text-suka-brown border border-suka-border/60 cursor-pointer transition-colors"
                >
                  Bulan Lalu
                </button>
              </div>
            </div>
          )}

          {/* Row 3: Channel Filter Pills */}
          <div className="flex items-center gap-2 pt-2 border-t border-suka-border/40 overflow-x-auto pb-1 scrollbar-none">
            <span className="text-xs font-black text-suka-text-muted uppercase tracking-wider shrink-0 flex items-center gap-1 mr-1">
              <SlidersHorizontal className="w-3.5 h-3.5 text-suka-orange" /> Channel:
            </span>
            {[
              { id: 'all', label: 'Semua Channel' },
              { id: 'offline', label: 'Offline / Kasir' },
              { id: 'website', label: 'Website' },
              { id: 'food_apps', label: 'Semua Food Apps' },
              { id: 'gofood', label: 'GoFood' },
              { id: 'grabfood', label: 'GrabFood' },
              { id: 'shopeefood', label: 'ShopeeFood' },
              { id: 'tiktok', label: 'TikTok GO' },
              { id: 'endorse', label: 'Endorse' },
            ].map((ch) => (
              <button
                key={ch.id}
                onClick={() => updateFilters('channel', ch.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  channelFilter === ch.id
                    ? 'bg-suka-brown text-white shadow-xs'
                    : 'bg-suka-surface-muted/70 text-suka-text-muted hover:bg-suka-surface-peach hover:text-suka-brown'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── 4 Top KPI Cards ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Omzet Kotor */}
          <div className="bg-gradient-to-br from-suka-orange to-[#e68329] p-5 rounded-2xl text-white shadow-md flex flex-col justify-between relative overflow-hidden">
            <div className="absolute -right-4 -top-4 w-20 h-20 bg-white/10 rounded-full pointer-events-none" />
            <div>
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center mb-3">
                <Banknote className="w-5 h-5 text-white" />
              </div>
              <p className="text-xs font-black text-white/85 uppercase tracking-wider">Total Omzet Kotor</p>
              <h3 className="text-2xl sm:text-3xl font-black mt-1 tracking-tight">
                {formatRupiah(analytics.totalRevenue)}
              </h3>
            </div>
            <div className="mt-3 pt-3 border-t border-white/20 text-xs font-bold text-white/90 space-y-0.5">
              <div className="flex justify-between">
                <span>Net (Diterima):</span>
                <span>{formatRupiah(analytics.netRevenue)}</span>
              </div>
              {analytics.totalDeductions > 0 && (
                <div className="flex justify-between text-white/75 text-xs">
                  <span>Diskon / Subsidi:</span>
                  <span>- {formatRupiah(analytics.totalDeductions)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Card 2: Total Porsi Terjual */}
          <div className="bg-white border border-suka-border/70 p-5 rounded-2xl shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center mb-3">
                <UtensilsCrossed className="w-5 h-5 text-emerald-600" />
              </div>
              <p className="text-xs font-black text-suka-text-muted/70 uppercase tracking-wider">Total Menu Terjual</p>
              <h3 className="text-2xl sm:text-3xl font-black text-suka-text mt-1 tracking-tight">
                {analytics.totalItemsSold.toLocaleString('id-ID')} <span className="text-sm font-bold text-suka-text-muted">Porsi</span>
              </h3>
            </div>
            <p className="text-xs font-bold text-emerald-600 mt-3 pt-3 border-t border-suka-border/30 flex items-center gap-1">
              <span>🍲</span> Total item diproduksi dapur
            </p>
          </div>

          {/* Card 3: Total Transaksi Selesai */}
          <div className="bg-white border border-suka-border/70 p-5 rounded-2xl shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center mb-3">
                <ShoppingBag className="w-5 h-5 text-blue-600" />
              </div>
              <p className="text-xs font-black text-suka-text-muted/70 uppercase tracking-wider">Pesanan Selesai</p>
              <h3 className="text-2xl sm:text-3xl font-black text-suka-text mt-1 tracking-tight">
                {analytics.totalOrders.toLocaleString('id-ID')} <span className="text-sm font-bold text-suka-text-muted">Order</span>
              </h3>
            </div>
            <p className="text-xs font-bold text-suka-text-muted/70 mt-3 pt-3 border-t border-suka-border/30">
              Rata-rata/order: <span className="font-black text-suka-brown">{formatRupiah(analytics.avgOrderValue)}</span>
            </p>
          </div>

          {/* Card 4: Jam Tersibuk Dapur */}
          <div className="bg-white border border-suka-border/70 p-5 rounded-2xl shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 bg-purple-50 rounded-xl flex items-center justify-center mb-3">
                <Clock className="w-5 h-5 text-purple-600" />
              </div>
              <p className="text-xs font-black text-suka-text-muted/70 uppercase tracking-wider">Jam Puncak Dapur</p>
              <h3 className="text-2xl sm:text-3xl font-black text-suka-brown mt-1 tracking-tight">
                {analytics.peakHour !== null ? `${String(analytics.peakHour).padStart(2, '0')}:00 WIB` : '—'}
              </h3>
            </div>
            <p className="text-xs font-bold text-purple-700 mt-3 pt-3 border-t border-suka-border/30 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-orange-500" /> Jam lonjakan pesanan tertinggi
            </p>
          </div>
        </div>

        {/* ── Mid Section: Channel Breakdown & Hourly Trend ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Kolom 1: Distribusi Channel Penjualan */}
          <div className="bg-white border border-suka-border/60 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-black text-base text-suka-brown flex items-center gap-2">
                  <span>📊</span> Distribusi Channel Penjualan
                </h2>
                <p className="text-xs font-semibold text-suka-text-muted/70">Porsi & omzet per saluran penjualan</p>
              </div>
            </div>

            <div className="space-y-3.5 pt-1">
              {Object.entries(analytics.channelStats)
                .filter(([_, data]) => data.count > 0 || data.porsi > 0 || analytics.totalOrders === 0)
                .sort((a, b) => b[1].revenue - a[1].revenue)
                .map(([chKey, data]) => {
                  const cfg = CHANNEL_CONFIG[chKey] || CHANNEL_CONFIG.lainnya;
                  const revPercent = analytics.totalRevenue > 0 ? (data.revenue / analytics.totalRevenue) * 100 : 0;
                  const porsiPercent = analytics.totalItemsSold > 0 ? (data.porsi / analytics.totalItemsSold) * 100 : 0;

                  return (
                    <div key={chKey} className="p-3.5 bg-suka-surface-muted/50 rounded-xl border border-suka-border/30 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{cfg.icon}</span>
                          <div>
                            <p className="text-xs font-black text-suka-text">{cfg.label}</p>
                            <p className="text-xs font-bold text-suka-text-muted/70">
                              {data.pesananTakDihitung
                                ? `${data.pesananTakDihitung} Pesanan (bukan transaksi)`
                                : `${data.count} Transaksi`} • <span className="text-suka-brown font-black">{data.porsi} Porsi ({porsiPercent.toFixed(1)}%)</span>
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-black text-suka-brown">{formatRupiah(data.revenue)}</p>
                          <p className="text-xs font-bold text-suka-text-muted/70">{revPercent.toFixed(1)}% Omzet</p>
                        </div>
                      </div>

                      {/* Visual Progress Bar */}
                      <div className="w-full bg-suka-border/30 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${cfg.bar} rounded-full transition-all duration-500`}
                          style={{ width: `${Math.max(revPercent, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}

              {analytics.totalOrders === 0 && (
                <div className="text-center py-8 text-xs font-bold text-suka-text-muted/50 italic">
                  Tidak ada transaksi pada filter periode ini.
                </div>
              )}
            </div>
          </div>

          {/* Kolom 2: Grafik Jam Sibuk (Hourly Trend) */}
          <div className="bg-white border border-suka-border/60 rounded-2xl p-5 shadow-xs space-y-4">
            <div>
              <h2 className="font-black text-base text-suka-brown flex items-center gap-2">
                <span>⏰</span> Pola Waktu Pemesanan (WIB)
              </h2>
              <p className="text-xs font-semibold text-suka-text-muted/70">Distribusi jumlah pesanan per jam untuk persiapan dapur</p>
            </div>

            {/* Custom Interactive SVG / HTML5 Bar Chart */}
            <div className="pt-2">
              <div className="h-48 flex items-end gap-1 sm:gap-1.5 px-2 border-b border-suka-border/60 pb-1">
                {analytics.hourly.slice(7, 24).map((count, idx) => {
                  const hour = idx + 7;
                  const heightPercent = maxHourlyCount > 0 ? (count / maxHourlyCount) * 100 : 0;
                  const isPeak = analytics.peakHour === hour && count > 0;
                  const porsi = analytics.hourlyPorsi[hour] || 0;

                  return (
                    <div
                      key={hour}
                      className="flex-1 flex flex-col items-center justify-end h-full group relative cursor-pointer"
                    >
                      {/* Tooltip on hover */}
                      <div className="absolute bottom-full mb-2 hidden group-hover:flex flex-col items-center z-30 pointer-events-none">
                        <div className="bg-suka-text text-white text-xs rounded-lg py-1.5 px-2.5 shadow-lg whitespace-nowrap font-bold">
                          <p className="text-suka-surface-peach font-black">{String(hour).padStart(2, '0')}:00 WIB</p>
                          <p>{count} Order</p>
                          <p className="text-suka-orange">{porsi} Porsi Menu</p>
                        </div>
                        <div className="w-2 h-2 bg-suka-text rotate-45 -mt-1" />
                      </div>

                      {/* Count label above peak bar */}
                      {isPeak && (
                        <span className="text-xs font-black text-suka-danger mb-1 leading-none">
                          🔥
                        </span>
                      )}

                      {/* The Bar */}
                      <div
                        className={`w-full rounded-t-md transition-all duration-300 ${
                          isPeak
                            ? 'bg-suka-danger shadow-xs'
                            : count > 0
                            ? 'bg-suka-orange hover:bg-[#e68329]'
                            : 'bg-suka-border/30'
                        }`}
                        style={{ height: `${Math.max(heightPercent, count > 0 ? 8 : 2)}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Hour X-Axis Labels */}
              <div className="flex items-center justify-between text-xs font-bold text-suka-text-muted/60 pt-2 px-2">
                <span>07:00</span>
                <span>10:00</span>
                <span>12:00 (Siang)</span>
                <span>15:00</span>
                <span>18:00 (Malam)</span>
                <span>21:00</span>
                <span>23:00</span>
              </div>
            </div>

            <div className="p-3 bg-suka-surface-muted rounded-xl border border-suka-border/40 text-xs font-semibold text-suka-text-muted flex items-center justify-between">
              <span>💡 Puncak beban masak:</span>
              <span className="font-black text-suka-brown">
                {analytics.peakHour !== null
                  ? `Pukul ${String(analytics.peakHour).padStart(2, '0')}:00 WIB (${analytics.hourly[analytics.peakHour]} Order, ${analytics.hourlyPorsi[analytics.peakHour]} Porsi)`
                  : 'Belum ada data'}
              </span>
            </div>
          </div>
        </div>

        {/* ── Bottom Section: Best Sellers Demand & Outlet Breakdown ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Kolom 1 & 2: Menu Terlaris (2 Kolom Lebar) */}
          <div className="lg:col-span-2 bg-white border border-suka-border/60 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-black text-base text-suka-brown flex items-center gap-2">
                  <span>🍳</span> Menu & Item Terjual ({analytics.bestSellers.length})
                </h2>
                <p className="text-xs font-semibold text-suka-text-muted/70">Daftar item untuk perhitungan kebutuhan bahan baku</p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-suka-text-muted/50 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Cari nama menu..."
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-suka-surface-muted border border-suka-border rounded-xl text-xs font-bold text-suka-text outline-none focus:ring-2 focus:ring-suka-orange"
                />
              </div>
            </div>

            {/* List Menu Items */}
            <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
              {filteredBestSellers.map((item, index) => {
                const percentage = maxItemQty > 0 ? (item.qty / maxItemQty) * 100 : 0;
                const totalPorsiPercent = analytics.totalItemsSold > 0 ? (item.qty / analytics.totalItemsSold) * 100 : 0;
                const isTop3 = index < 3 && !menuSearch;

                return (
                  <div
                    key={item.fromPackage ? `${item.name}-pkg-${item.fromPackage}` : item.name}
                    className="p-3.5 bg-suka-surface-muted/40 hover:bg-suka-surface-muted rounded-xl border border-suka-border/30 transition-all space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                            isTop3
                              ? 'bg-suka-orange text-white shadow-xs'
                              : 'bg-suka-border/50 text-suka-text-muted'
                          }`}
                        >
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-black text-suka-text truncate">{item.name}</p>
                            {item.fromPackage && (
                              <span className="inline-flex items-center gap-1 text-xs font-black px-2 py-0.5 rounded-md bg-suka-surface-peach text-suka-brown border border-suka-orange/40 shrink-0">
                                <span>📦</span> Dari {item.fromPackage}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-suka-text-muted/70">
                            {item.fromPackage ? (
                              <>
                                <span className="text-emerald-700 font-black">Termasuk Paket</span> • {totalPorsiPercent.toFixed(1)}% total dapur
                              </>
                            ) : (
                              <>
                                {formatRupiah(item.revenue)} • {totalPorsiPercent.toFixed(1)}% total dapur
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="inline-block bg-suka-surface-peach text-suka-brown border border-suka-orange/40 px-2.5 py-1 rounded-lg text-xs font-black">
                          {item.qty.toLocaleString('id-ID')} Porsi
                        </span>
                      </div>
                    </div>

                    {/* Progress relative to #1 best seller */}
                    <div className="w-full bg-suka-border/20 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-suka-orange h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(percentage, 3)}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              {filteredBestSellers.length === 0 && (
                <div className="text-center py-12 text-xs font-bold text-suka-text-muted/50 italic">
                  Tidak ada menu yang sesuai dengan pencarian.
                </div>
              )}
            </div>
          </div>

          {/* Kolom 3: Performa Penjualan per Outlet */}
          <div className="bg-white border border-suka-border/60 rounded-2xl p-5 shadow-xs space-y-4 flex flex-col">
            <div>
              <h2 className="font-black text-base text-suka-brown flex items-center gap-2">
                <span>🏢</span> Volume per Outlet
              </h2>
              <p className="text-xs font-semibold text-suka-text-muted/70">Peringkat konsumsi porsi per outlet</p>
            </div>

            {/* Separasi / Tab Kategori Outlet */}
            <div className="flex items-center bg-suka-surface-muted p-1 rounded-xl border border-suka-border/50 text-xs font-black">
              <button
                onClick={() => setOutletCategoryTab('all')}
                className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                  outletCategoryTab === 'all'
                    ? 'bg-white text-suka-brown shadow-xs'
                    : 'text-suka-text-muted hover:text-suka-brown'
                }`}
              >
                Semua ({analytics.outletVolumeList.length})
              </button>
              <button
                onClick={() => setOutletCategoryTab('internal')}
                className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                  outletCategoryTab === 'internal'
                    ? 'bg-suka-orange text-white shadow-xs'
                    : 'text-suka-text-muted hover:text-suka-brown'
                }`}
              >
                🏢 Internal
              </button>
              <button
                onClick={() => setOutletCategoryTab('mitra')}
                className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                  outletCategoryTab === 'mitra'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-suka-text-muted hover:text-suka-brown'
                }`}
              >
                🤝 Mitra
              </button>
            </div>

            {/* Search Outlet */}
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 text-suka-text-muted/50 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari nama outlet..."
                value={outletSearch}
                onChange={(e) => setOutletSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-suka-surface-muted border border-suka-border rounded-xl text-xs font-bold text-suka-text outline-none focus:ring-2 focus:ring-suka-orange"
              />
            </div>

            {/* List Outlets */}
            <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1 flex-1">
              {filteredOutletVolumes.map((outlet, idx) => {
                const isMitra = outlet.category === 'mitra';

                return (
                  <div
                    key={outlet.outletId}
                    className="p-3 bg-suka-surface-muted/50 hover:bg-suka-surface-muted rounded-xl border border-suka-border/30 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-suka-border/50 text-suka-text-muted flex items-center justify-center text-xs font-black shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-black text-suka-text truncate">{outlet.outletName}</p>
                          <span
                            className={`text-xs font-black px-1.5 py-0.5 rounded shrink-0 uppercase ${
                              isMitra
                                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                : 'bg-suka-surface-peach text-suka-brown border border-suka-orange/30'
                            }`}
                          >
                            {isMitra ? 'Mitra' : 'Internal'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-suka-text-muted/70 mt-0.5">
                          {outlet.totalOrders} Order • {formatRupiah(outlet.totalRevenue)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-black text-suka-brown">
                        {outlet.itemsSold.toLocaleString('id-ID')} <span className="text-xs text-suka-text-muted font-bold">porsi</span>
                      </span>
                    </div>
                  </div>
                );
              })}

              {filteredOutletVolumes.length === 0 && (
                <div className="text-center py-8 text-xs font-bold text-suka-text-muted/50 italic">
                  Tidak ada outlet ditemukan.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

          </div>
    </AppLayout>
  );
}

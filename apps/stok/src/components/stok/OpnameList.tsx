'use client';

import { opnameTidakDiterapkan, LABEL_TIDAK_DITERAPKAN } from '@/lib/stok/opnameTidakDiterapkan'
import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { Opname } from '@/types/stok';
import { getTodayWIB } from '@/lib/stok/opnameDate';
import {
  formatLabelPeriodeOpname,
  type ModeFilterWaktuOpname,
  type RentangTanggalOpname,
} from '@/lib/stok/periodeOpname';
import { fetchRekapOpnameHqPdfAction } from '@/app/actions/opnameHqReport';
import { exportOpnameHqRekapToPdf } from '@/lib/export/exportOpnameHqPdf';
import { toast } from 'sonner';
import {
  Search,
  Calendar,
  User,
  Package,
  Scale,
  FileText,
  Clock,
  AlertTriangle,
  Inbox,
  FileDown,
  Loader2,
  CalendarRange,
} from 'lucide-react';

const TIPE_LABEL: Record<string, string> = {
  harian: 'Harian',
  mingguan: 'Mingguan',
  ad_hoc: 'Ad Hoc',
};

const FILTER_LABELS: Record<string, string> = {
  all: 'Semua',
  finalized: 'Selesai',
  pending_approval: 'Menunggu Leader',
  rejected: 'Ditolak',
  draft: 'Draft',
};

const TIME_MODE_LABELS: Array<{ key: ModeFilterWaktuOpname; label: string }> = [
  { key: 'bulan_ini', label: 'Bulan Ini' },
  { key: 'bulan_lalu', label: 'Bulan Lalu' },
  { key: 'custom', label: 'Custom' },
];

export interface OpnameListProps {
  items: Opname[];
  loading?: boolean;
  timeMode?: ModeFilterWaktuOpname;
  dateRange?: RentangTanggalOpname;
  onTimeModeChange?: (mode: ModeFilterWaktuOpname) => void;
  onCustomRangeChange?: (range: RentangTanggalOpname) => void;
  isHq?: boolean;
  canExportPdf?: boolean;
}

export function OpnameList({
  items,
  loading = false,
  timeMode = 'bulan_ini',
  dateRange,
  onTimeModeChange,
  onCustomRangeChange,
  isHq = false,
  canExportPdf = false,
}: OpnameListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [exportingPdf, setExportingPdf] = useState(false);

  const draftCount = useMemo(() => items.filter((o) => o.status === 'draft').length, [items]);
  const pendingCount = useMemo(() => items.filter((o) => o.status === 'pending_approval').length, [items]);
  const finalToday = useMemo(() => {
    // opname.tanggal = tanggal WIB; toISOString() memberi tanggal UTC (salah 00:00–07:00 WIB).
    const todayStr = getTodayWIB();
    return items.filter((o) => o.status === 'finalized' && o.tanggal === todayStr).length;
  }, [items]);

  // Format Date to Localized String
  const formatOpnameDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  // Filter items based on search and status
  const filteredItems = useMemo(() => {
    return items.filter((o) => {
      const formattedDate = formatOpnameDate(o.tanggal);
      const matchesSearch =
        o.tanggal.toLowerCase().includes(searchTerm.toLowerCase()) ||
        o.tipe.toLowerCase().includes(searchTerm.toLowerCase()) ||
        formattedDate.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (o.notes || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (o.outlet_staff?.name || '').toLowerCase().includes(searchTerm.toLowerCase());

      let matchesFilter = false;
      if (activeFilter === 'all') {
        matchesFilter = true;
      } else if (activeFilter === 'finalized') {
        matchesFilter = o.status === 'finalized';
      } else if (activeFilter === 'draft') {
        matchesFilter = o.status === 'draft';
      } else if (activeFilter === 'pending_approval') {
        matchesFilter = o.status === 'pending_approval';
      } else if (activeFilter === 'rejected') {
        matchesFilter = o.status === 'rejected';
      }

      return matchesSearch && matchesFilter;
    });
  }, [items, searchTerm, activeFilter]);

  const periodeLabel = useMemo(() => {
    if (!dateRange) return '';
    return formatLabelPeriodeOpname(timeMode, dateRange);
  }, [timeMode, dateRange]);

  const handleExportPdfHq = async () => {
    if (!dateRange || exportingPdf) return;
    if (filteredItems.length === 0) {
      toast.error('Tidak ada data opname pada periode & filter ini untuk diekspor.');
      return;
    }

    setExportingPdf(true);
    try {
      const res = await fetchRekapOpnameHqPdfAction({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        statusFilter: activeFilter,
        searchTerm: searchTerm.trim() || undefined,
        periodeLabel,
      });

      if (res.error || !res.data) {
        toast.error(res.error || 'Gagal menyiapkan data laporan PDF HQ');
        return;
      }

      if (res.data.sessions.length === 0) {
        toast.error('Tidak ada sesi opname HQ yang cocok untuk diekspor.');
        return;
      }

      await exportOpnameHqRekapToPdf(res.data);
      toast.success(`PDF Rekap Opname HQ (${res.data.sessions.length} sesi) berhasil diunduh.`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal membuat dokumen PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Stats Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3 bg-[#93f997]/15 border border-[#93f997]/30 rounded-2xl shadow-sm flex flex-col justify-center">
          <span className="text-xs font-bold uppercase tracking-wider text-suka-success-deep">
            Selesai Hari Ini
          </span>
          <span className="text-lg font-black text-suka-success-deep mt-1">
            {finalToday} <span className="text-xs font-bold opacity-75">laporan</span>
          </span>
        </div>
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl shadow-sm flex flex-col justify-center">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
            Menunggu Leader
          </span>
          <span className="text-lg font-black text-amber-700 mt-1">
            {pendingCount} <span className="text-xs font-bold text-amber-600/70">opname</span>
          </span>
        </div>
        <div className="p-3 bg-suka-surface-peach/35 border border-suka-orange/35 rounded-2xl shadow-sm flex flex-col justify-center">
          <span className="text-xs font-bold uppercase tracking-wider text-suka-amber-deep">
            Draft Tertunda
          </span>
          <span className="text-lg font-black text-suka-amber-deep mt-1">
            {draftCount} <span className="text-xs font-bold opacity-75">draft</span>
          </span>
        </div>
      </div>

      {/* Filter Waktu & Export PDF HQ */}
      {dateRange && onTimeModeChange && (
        <div className="bg-white rounded-2xl border border-suka-border/45 p-3.5 shadow-[0px_4px_12px_rgba(144,77,0,0.03)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wider text-suka-brown">
                <CalendarRange className="w-3.5 h-3.5 text-suka-orange" />
                Periode:
              </span>
              <div className="inline-flex items-center gap-1 p-0.5 bg-suka-surface-muted rounded-xl border border-suka-border/40">
                {TIME_MODE_LABELS.map(({ key, label }) => {
                  const active = timeMode === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onTimeModeChange(key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                        active
                          ? 'bg-suka-brown text-white shadow-xs'
                          : 'text-suka-text-muted/80 hover:text-suka-brown'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-semibold text-suka-text-muted/70 hidden sm:inline">
                {periodeLabel}
              </span>
            </div>

            {isHq && canExportPdf && (
              <button
                type="button"
                onClick={handleExportPdfHq}
                disabled={exportingPdf || loading || filteredItems.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-suka-brown hover:bg-[#581002] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black uppercase tracking-wider transition-all shadow-xs active:scale-95 cursor-pointer"
                title="Ekspor rekap & analisa kemungkinan selisih Gudang Pusat (HQ) ke PDF"
              >
                {exportingPdf ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Menyiapkan PDF...</span>
                  </>
                ) : (
                  <>
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Export PDF HQ ({filteredItems.length})</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Custom Date Inputs */}
          {timeMode === 'custom' && onCustomRangeChange && (
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-suka-border/25">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-wider text-suka-text-muted/65">
                  Dari Tanggal
                </span>
                <input
                  type="date"
                  value={dateRange.startDate}
                  max={dateRange.endDate}
                  onChange={(e) =>
                    onCustomRangeChange({
                      startDate: e.target.value,
                      endDate: dateRange.endDate,
                    })
                  }
                  className="px-3 py-1.5 rounded-xl border border-suka-border/50 bg-suka-surface-warm/50 text-xs font-bold text-suka-text focus:outline-none focus:ring-1 focus:ring-suka-orange focus:border-suka-orange"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-wider text-suka-text-muted/65">
                  Sampai Tanggal
                </span>
                <input
                  type="date"
                  value={dateRange.endDate}
                  min={dateRange.startDate}
                  onChange={(e) =>
                    onCustomRangeChange({
                      startDate: dateRange.startDate,
                      endDate: e.target.value,
                    })
                  }
                  className="px-3 py-1.5 rounded-xl border border-suka-border/50 bg-suka-surface-warm/50 text-xs font-bold text-suka-text focus:outline-none focus:ring-1 focus:ring-suka-orange focus:border-suka-orange"
                />
              </label>
            </div>
          )}

          {/* Periode label on mobile */}
          <p className="text-xs font-semibold text-suka-text-muted/65 sm:hidden">
            Menampilkan: <strong className="text-suka-brown">{periodeLabel}</strong>
          </p>
        </div>
      )}

      {/* Search and Status Filters */}
      <div className="space-y-3">
        {/* Search */}
        <div className="relative">
          <input
            type="text"
            className="w-full px-4 py-2.5 pl-9 rounded-xl border border-suka-border/40 bg-white focus:outline-none focus:ring-1 focus:ring-suka-orange focus:border-suka-orange text-xs text-suka-text placeholder-suka-text-muted/45 font-medium transition-all shadow-sm"
            placeholder="Cari berdasarkan tanggal, tipe, staf, atau catatan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-suka-text-muted/50" />
        </div>

        {/* Status Filter Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 no-scrollbar">
          {Object.entries(FILTER_LABELS).map(([key, label]) => {
            const isActive = activeFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all border whitespace-nowrap cursor-pointer shadow-sm ${
                  isActive
                    ? 'bg-suka-brown border-suka-brown text-white shadow-sm'
                    : 'bg-white border-suka-border/40 text-suka-text-muted/80 hover:bg-suka-surface-warm/50'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Opname List Cards */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-center bg-white/70 rounded-2xl border border-suka-border/30">
          <Loader2 className="w-9 h-9 animate-spin text-suka-orange mx-auto" />
          <p className="text-suka-brown/70 font-bold uppercase tracking-wider text-xs mt-3 animate-pulse">
            Memuat riwayat opname...
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((o) => {
            const formattedDate = formatOpnameDate(o.tanggal);

            const totalCounted = o.opname_item?.filter((item) => item.qty_fisik !== null).length || 0;
            const discrepancyCount =
              o.opname_item?.filter((item) => item.qty_fisik !== null && item.selisih !== 0).length || 0;
            const flaggedCount =
              o.opname_item?.filter((item) => item.qty_fisik !== null && item.flagged).length || 0;

            return (
              <Link key={o.id} href={`/stok/opname/${o.id}`}>
                <div className="bg-white rounded-2xl border border-suka-border/45 p-4 flex justify-between items-center shadow-[0px_4px_12px_rgba(144,77,0,0.03)] hover:border-suka-orange/45 hover:shadow-md active:scale-[0.98] transition-all duration-200 cursor-pointer mb-2.5">
                  {/* Left Section */}
                  <div className="space-y-2 min-w-0 flex-1 pr-4">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-suka-brown bg-suka-surface-muted px-2 py-0.5 rounded border border-suka-border/30">
                        <Calendar className="w-2.5 h-2.5" />
                        {TIPE_LABEL[o.tipe] || o.tipe}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-bold text-suka-text text-xs uppercase tracking-wide">
                        {formattedDate}
                      </h4>

                      {/* Metadata Info Row */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-suka-text-muted/65 font-bold mt-1">
                        {o.outlet_staff?.name && (
                          <span className="flex items-center gap-1 bg-suka-surface-muted text-suka-brown px-2 py-0.5 rounded border border-suka-border/30">
                            <User className="w-2.5 h-2.5" /> {o.outlet_staff.name}
                          </span>
                        )}

                        {o.opname_item && o.opname_item.length > 0 ? (
                          <>
                            <span className="flex items-center gap-1 text-suka-text-muted/70 bg-gray-50 px-2 py-0.5 rounded border border-gray-100">
                              <Package className="w-2.5 h-2.5" /> {totalCounted} Bahan
                            </span>
                            {discrepancyCount > 0 && (
                              <span
                                className={`flex items-center gap-1 px-2 py-0.5 rounded border ${
                                  flaggedCount > 0
                                    ? 'bg-red-50 text-red-700 border-red-100'
                                    : 'bg-amber-50 text-amber-700 border-amber-100'
                                }`}
                              >
                                <Scale className="w-2.5 h-2.5" /> {discrepancyCount} Selisih
                                {flaggedCount > 0 && (
                                  <span className="ml-0.5 px-1.5 py-0.5 text-xs bg-suka-danger text-white font-extrabold rounded-full">
                                    {flaggedCount} Kritis
                                  </span>
                                )}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-gray-400 font-medium italic">Belum ada item terhitung</span>
                        )}
                      </div>
                    </div>

                    {o.notes && (
                      <p className="text-xs text-suka-text-muted/60 font-medium truncate mt-1 max-w-md flex items-center gap-1">
                        <FileText className="w-2.5 h-2.5 shrink-0" /> {o.notes}
                      </p>
                    )}
                  </div>

                  {/* Right Section: Status Badge */}
                  <div className="flex-shrink-0 pl-2">
                    {o.status === 'finalized' ? (
                      <span className="bg-[#93f997]/15 text-suka-success-deep border border-[#93f997]/25 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider">
                        Selesai
                      </span>
                    ) : o.status === 'pending_approval' ? (
                      <span className="bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider animate-pulse flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" /> Menunggu
                      </span>
                    ) : opnameTidakDiterapkan(o) ? (
                      <span className="bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider">
                        {LABEL_TIDAK_DITERAPKAN}
                      </span>
                    ) : o.status === 'rejected' ? (
                      <span className="bg-red-50 text-suka-danger border border-red-200 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-1">
                        <AlertTriangle className="w-2.5 h-2.5" /> Ditolak
                      </span>
                    ) : (
                      <span className="bg-suka-surface-peach text-suka-amber-deep border border-suka-surface-peach/10 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider">
                        Draft
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}

          {filteredItems.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 bg-white rounded-2xl border border-suka-border/40 p-8 shadow-[0px_4px_12px_rgba(144,77,0,0.03)]">
              <div className="w-12 h-12 bg-suka-surface-muted rounded-2xl flex items-center justify-center mb-3">
                <Inbox className="w-6 h-6 text-suka-brown/50" />
              </div>
              <p className="font-bold text-sm text-suka-brown">Belum Ada Catatan Opname</p>
              <p className="text-xs text-gray-500 mt-1 text-center">
                Tidak ada opname yang cocok dengan periode waktu, pencarian, atau filter status.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

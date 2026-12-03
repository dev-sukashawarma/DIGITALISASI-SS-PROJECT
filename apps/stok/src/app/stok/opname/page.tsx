'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@suka/auth';
import { useOutletScope } from '@/hooks/useOutletScope';
import { useOpnameList } from '@/hooks/useOpname';
import { OpnameList } from '@/components/stok/OpnameList';
import { MutasiBulananHqView } from '@/components/stok/MutasiBulananHqView';
import { OutletSwitcher } from '@/components/common/OutletSwitcher';
import Link from 'next/link';
import { AppLayout } from '@/components/layout/AppLayout';
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown';
import { Plus, Loader2, ClipboardList, BarChart3 } from 'lucide-react';
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan';
import { canViewJurnalMutasi } from '@/lib/stok/navAccess';
import {
  hitungRentangPresetOpname,
  normalisasiRentangTanggal,
  type ModeFilterWaktuOpname,
  type RentangTanggalOpname,
} from '@/lib/stok/periodeOpname';

export default function OpnamePage() {
  const { outletStaff } = useAuth();
  const { selectedOutletId } = useOutletScope();

  const [activeTab, setActiveTab] = useState<'daftar' | 'mutasi_bulanan'>('daftar');
  const [timeMode, setTimeMode] = useState<ModeFilterWaktuOpname>('bulan_ini');
  const [customRange, setCustomRange] = useState<RentangTanggalOpname>(() =>
    hitungRentangPresetOpname('bulan_ini'),
  );

  const activeRange = useMemo<RentangTanggalOpname>(() => {
    if (timeMode === 'custom') {
      return normalisasiRentangTanggal(customRange.startDate, customRange.endDate);
    }
    return hitungRentangPresetOpname(timeMode);
  }, [timeMode, customRange]);

  const handleTimeModeChange = (mode: ModeFilterWaktuOpname) => {
    setTimeMode(mode);
    if (mode !== 'custom') {
      setCustomRange(hitungRentangPresetOpname(mode));
    }
  };

  const { opnameList, loading } = useOpnameList(selectedOutletId, activeRange);

  const isHq = selectedOutletId === GUDANG_PUSAT_ID;
  const canExportPdf = isHq && canViewJurnalMutasi(outletStaff?.role);

  // Kembali ke tab Daftar Sesi otomatis jika user berpindah ke outlet selain Gudang HQ
  useEffect(() => {
    if (!canExportPdf && activeTab !== 'daftar') {
      setActiveTab('daftar');
    }
  }, [canExportPdf, activeTab]);

  if (!outletStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-suka-surface-warm">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin text-suka-brown mx-auto" />
          <p className="text-suka-brown font-bold uppercase tracking-wider text-sm">Memuat Data Karyawan...</p>
        </div>
      </div>
    );
  }

  return (
    <AppLayout>
      <div className="min-h-screen bg-suka-surface-warm text-suka-text pb-24">
        {/* Header Banner */}
        <header className="bg-white/95 backdrop-blur-md border-b border-suka-brown/10 px-4 sm:px-6 py-4 flex items-center justify-between shadow-2xs sticky top-0 z-20">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-suka-brown tracking-tight truncate">
              Riwayat Opname
            </h1>
            <p className="text-xs text-suka-brown/60 font-bold uppercase tracking-wider mt-0.5">
              Pencatatan Fisik & Selisih Stok
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <OutletSwitcher />
            <UserAvatarDropdown />
          </div>
        </header>

        {/* Main Container */}
        <main
          className={`${
            activeTab === 'mutasi_bulanan' ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto px-4 sm:px-6 mt-6 space-y-5 transition-all`}
        >
          <Link href="/stok/opname/new" className="block">
            <button className="w-full py-3.5 bg-suka-orange hover:bg-orange-600 active:bg-orange-700 text-white rounded-2xl font-black text-sm transition-all shadow-xs uppercase tracking-wider active:scale-95 flex items-center justify-center gap-2 cursor-pointer">
              <Plus className="w-5 h-5" /> Buat Opname Baru
            </button>
          </Link>

          {/* Tab Switcher Khusus Gudang Pusat (HQ) + Manajemen */}
          {canExportPdf && (
            <div className="flex items-center gap-1.5 p-1 bg-white rounded-2xl border border-suka-border/45 shadow-2xs w-fit">
              <button
                type="button"
                onClick={() => setActiveTab('daftar')}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'daftar'
                    ? 'bg-suka-brown text-white shadow-xs'
                    : 'text-suka-text-muted/80 hover:bg-suka-surface-muted'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>Daftar Sesi Opname</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('mutasi_bulanan')}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'mutasi_bulanan'
                    ? 'bg-suka-brown text-white shadow-xs'
                    : 'text-suka-text-muted/80 hover:bg-suka-surface-muted'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Mutasi Bulanan HQ</span>
              </button>
            </div>
          )}

          {activeTab === 'mutasi_bulanan' && canExportPdf ? (
            <MutasiBulananHqView
              timeMode={timeMode}
              dateRange={activeRange}
              onTimeModeChange={handleTimeModeChange}
              onCustomRangeChange={setCustomRange}
            />
          ) : (
            <OpnameList
              items={opnameList}
              loading={loading}
              timeMode={timeMode}
              dateRange={activeRange}
              onTimeModeChange={handleTimeModeChange}
              onCustomRangeChange={setCustomRange}
              isHq={isHq}
              canExportPdf={canExportPdf}
            />
          )}
        </main>
      </div>
    </AppLayout>
  );
}

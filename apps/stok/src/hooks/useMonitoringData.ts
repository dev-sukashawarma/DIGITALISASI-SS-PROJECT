import { useState, useCallback, useRef, useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@suka/auth';
import type { SPVMonitoringData, CrewMonitoringData } from '@/lib/types/monitoring';
import { fetchSPVMonitoringData, fetchLeaderMonitoringData, fetchCrewMonitoringData, fetchRecentLedger, fetchWasteToday } from '@/lib/queries/monitoring';
import { useAutoRefresh } from './useAutoRefresh';
import { useRealtimeInvalidate } from '@suka/realtime';
import { useTabTerlihat } from './useTabTerlihat';

/**
 * Live activity feed (cross-outlet stock movements) for the SPV monitoring board.
 * Polls every 15s; only real ledger entries are returned (empty = no activity).
 */
export function useRecentLedger(limit = 50) {
  return useQuery({
    queryKey: ['monitoring', 'recentLedger', limit],
    queryFn: () => fetchRecentLedger(limit),
    refetchInterval: 15000,
    staleTime: 10000,
    gcTime: 60000,
    retry: 2,
  });
}

/**
 * Today's loss events (waste / rejected / shrinkage) across all outlets.
 * Refreshes every 30s.
 */
export function useWasteToday() {
  return useQuery({
    queryKey: ['monitoring', 'wasteToday'],
    queryFn: fetchWasteToday,
    refetchInterval: 30000,
    staleTime: 20000,
    gcTime: 60000,
    retry: 2,
  });
}

export function useSPVMonitoringData(enabled = true) {
  const [isError, setIsError] = useState(false);
  // View semua outlet (±2.000 baris, ±1,5 dtk DB) — jangan ditarik saat tab di latar.
  const terlihat = useTabTerlihat();
  const cachedDataRef = useRef<SPVMonitoringData | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['monitoring', 'spv'],
    queryFn: async () => {
      try {
        const result = await fetchSPVMonitoringData();
        cachedDataRef.current = result;
        setIsError(false);
        return result;
      } catch (err) {
        setIsError(true);
        // Return cached data on error
        if (cachedDataRef.current) {
          return cachedDataRef.current;
        }
        throw err;
      }
    },
    enabled: enabled && terlihat,
    staleTime: 25000, // Consider stale after 25s (refresh at 30s)
    gcTime: 60000, // Keep in cache for 1 min
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  const handleRefresh = useCallback(async () => {
    setIsError(false);
    await refetch();
  }, [refetch]);

  const autoRefresh = useAutoRefresh({
    interval: 30000,
    onRefresh: handleRefresh,
    enabled: false, // TODO: debug infinite loop — disable untuk sekarang
  });

  return {
    data,
    isLoading,
    error,
    isError,
    refetch: handleRefresh,
    autoRefresh,
    lastFetched: data?.lastFetched || cachedDataRef.current?.lastFetched,
  };
}

/**
 * Leader-scoped monitoring data — same shape as useSPVMonitoringData but
 * backed by fetchLeaderMonitoringData(), which queries the server-side
 * accessible_outlet_ids()-filtered view instead of the unrestricted
 * monitoring_view_spv. Use this (not useSPVMonitoringData) when rendering
 * SPVDashboard for a leader, so their browser never receives other outlets'
 * data over the wire.
 */
export function useLeaderMonitoringData(enabled = true) {
  const [isError, setIsError] = useState(false);
  const terlihat = useTabTerlihat();
  const cachedDataRef = useRef<SPVMonitoringData | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['monitoring', 'leader'],
    queryFn: async () => {
      try {
        const result = await fetchLeaderMonitoringData();
        cachedDataRef.current = result;
        setIsError(false);
        return result;
      } catch (err) {
        setIsError(true);
        if (cachedDataRef.current) {
          return cachedDataRef.current;
        }
        throw err;
      }
    },
    enabled: enabled && terlihat,
    staleTime: 25000,
    gcTime: 60000,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  const handleRefresh = useCallback(async () => {
    setIsError(false);
    await refetch();
  }, [refetch]);

  const autoRefresh = useAutoRefresh({
    interval: 30000,
    onRefresh: handleRefresh,
    enabled: false, // TODO: debug infinite loop — disable untuk sekarang
  });

  return {
    data,
    isLoading,
    error,
    isError,
    refetch: handleRefresh,
    autoRefresh,
    lastFetched: data?.lastFetched || cachedDataRef.current?.lastFetched,
  };
}

export function useCrewMonitoringData() {
  const [isError, setIsError] = useState(false);
  const cachedDataRef = useRef<CrewMonitoringData | null>(null);
  const { outletStaff } = useAuth();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['monitoring', 'crew'],
    queryFn: async () => {
      try {
        // Pass authenticated user ID dari auth context (tidak perlu query auth lagi)
        const result = await fetchCrewMonitoringData(outletStaff?.id);
        cachedDataRef.current = result;
        setIsError(false);
        return result;
      } catch (err) {
        setIsError(true);
        if (cachedDataRef.current) {
          return cachedDataRef.current;
        }
        throw err;
      }
    },
    staleTime: 25000,
    gcTime: 60000,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  const handleRefresh = useCallback(async () => {
    setIsError(false);
    await refetch();
  }, [refetch]);

  const autoRefresh = useAutoRefresh({
    interval: 30000,
    onRefresh: handleRefresh,
    enabled: false, // TODO: debug infinite loop — disable untuk sekarang
  });

  return {
    data,
    isLoading,
    error,
    isError,
    refetch: handleRefresh,
    autoRefresh,
    lastFetched: data?.lastFetched || cachedDataRef.current?.lastFetched,
  };
}

/**
 * Realtime invalidation untuk seluruh query di bawah namespace ['monitoring'].
 * Dipanggil sekali per halaman dashboard (Monitoring-Live, SPV, Crew), bukan
 * per data-hook, supaya tidak membuka banyak channel duplikat untuk sumber
 * data yang sama. Debounce 5s karena stok_balance bergerak sangat sering
 * saat outlet ramai (tiap order kasir).
 *
 * Hanya stok_balance: ledger_stok TIDAK ada di publication supabase_realtime
 * (subscription ke sana tak pernah menerima event), dan setiap insert
 * ledger_stok sudah meng-upsert stok_balance lewat trigger ledger_stamp_saldo.
 */
export function useMonitoringRealtime() {
  const instanceId = useId();
  useRealtimeInvalidate({
    channelName: `monitoring_realtime_${instanceId}`,
    // 30 dtk (dulu 5 dtk, sebelumnya 2,5 dtk): saat jam buka stok_balance
    // bergerak di tiap order, dan tiap invalidasi menarik ulang view monitoring
    // semua outlet (±2.000 baris, ±1,5 dtk DB). Insiden DB beku 12 Des 2026.
    debounceMs: 30_000,
    // Refresh paling lambat 2 menit walau event terus mengalir (dulu 15 dtk →
    // ±200 tarikan/jam dari satu tab). Papan TV punya poll cadangan 2 menit.
    maxWaitMs: 120_000,
    // Join ulang channel tak perlu menarik semua data lebih sering dari ini.
    resubscribeMinIntervalMs: 120_000,
    subs: [
      {
        table: 'stok_balance',
        // Hanya kunci DATA stok. Kunci master outlet (['monitoring','outlets'],
        // ['monitoring','outletsList']) SENGAJA tidak ikut — daftar outlet tak
        // berubah karena stok_balance bergerak, dulu ikut ditarik ulang tiap
        // event karena invalidasi memakai prefix ['monitoring'] utuh.
        queryKeys: [
          ['monitoring', 'spv'],
          ['monitoring', 'leader'],
          ['monitoring', 'crew'],
          ['monitoring', 'outletDetail'],
          ['monitoring', 'recentLedger'],
          ['monitoring', 'wasteToday'],
        ],
      },
    ],
  });
}

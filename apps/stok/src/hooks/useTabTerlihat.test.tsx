import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const fetchSPV = vi.fn()

vi.mock('@/lib/queries/monitoring', () => ({
  fetchSPVMonitoringData: (...a: unknown[]) => fetchSPV(...a),
  fetchLeaderMonitoringData: vi.fn(),
  fetchCrewMonitoringData: vi.fn(),
  fetchRecentLedger: vi.fn(),
  fetchWasteToday: vi.fn(),
}))
vi.mock('@suka/auth', () => ({ useAuth: () => ({ outletStaff: null }) }))
vi.mock('@suka/realtime', () => ({ useRealtimeInvalidate: vi.fn() }))

import { useTabTerlihat } from './useTabTerlihat'
import { useSPVMonitoringData } from './useMonitoringData'

let visibility: DocumentVisibilityState = 'visible'

function setVisibility(v: DocumentVisibilityState) {
  visibility = v
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  visibility = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  fetchSPV.mockReset()
  fetchSPV.mockResolvedValue({ items: [], lastFetched: '2026-12-12T09:00:00.000Z' })
})

afterEach(() => {
  vi.restoreAllMocks()
})

function wrapper(qc: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
}

describe('useTabTerlihat', () => {
  it('mengikuti visibilitychange', () => {
    const { result } = renderHook(() => useTabTerlihat())
    expect(result.current).toBe(true)
    act(() => setVisibility('hidden'))
    expect(result.current).toBe(false)
    act(() => setVisibility('visible'))
    expect(result.current).toBe(true)
  })
})

describe('useSPVMonitoringData saat tab di latar', () => {
  it('invalidasi saat tab tersembunyi tidak menarik view; tarik sekali saat tab terlihat lagi', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderHook(() => useSPVMonitoringData(), { wrapper: wrapper(qc) })
    await waitFor(() => expect(fetchSPV).toHaveBeenCalledTimes(1))

    act(() => setVisibility('hidden'))
    // Seperti event realtime stok_balance yang datang beruntun saat tab di latar.
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ['monitoring', 'spv'] })
      await qc.invalidateQueries({ queryKey: ['monitoring', 'spv'] })
      await qc.invalidateQueries({ queryKey: ['monitoring', 'spv'] })
    })
    expect(fetchSPV).toHaveBeenCalledTimes(1)

    act(() => setVisibility('visible'))
    await waitFor(() => expect(fetchSPV).toHaveBeenCalledTimes(2))
  })

  it('tab terlihat: invalidasi tetap menarik ulang (perilaku lama terjaga)', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderHook(() => useSPVMonitoringData(), { wrapper: wrapper(qc) })
    await waitFor(() => expect(fetchSPV).toHaveBeenCalledTimes(1))
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ['monitoring', 'spv'] })
    })
    await waitFor(() => expect(fetchSPV).toHaveBeenCalledTimes(2))
  })

  it('enabled=false (mode leader) tetap tidak menarik walau tab terlihat', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    renderHook(() => useSPVMonitoringData(false), { wrapper: wrapper(qc) })
    await act(async () => {
      await qc.invalidateQueries({ queryKey: ['monitoring', 'spv'] })
    })
    expect(fetchSPV).not.toHaveBeenCalled()
  })
})

import { createSupabaseBrowserClient } from '@suka/auth'

/**
 * SEMENTARA (pasang 17 Des 2026) — cabut setelah pelaku ketemu.
 *
 * Badai join `SocketJoinRateLimitReached` (tiap ±2 dtk di jam tutup toko) tak bisa
 * dilacak karena log Supabase tak menyebut channel/klien. Dengan `log_level=info`
 * di koneksi Realtime tab ini, Supabase ikut mencatat nama channel-nya.
 *
 * Sengaja dipasang dari app (bukan di `packages/auth`) supaya hanya pos-kasir &
 * absensi yang ter-deploy. Memakai internal realtime-js (parameter socket Phoenix);
 * bila bentuknya berubah, fungsi ini diam saja. Mati sendiri mulai 21 Des 2026 WIB.
 * Salinan kembar: apps/absensi/src/lib/realtimeLogInfoSementara.ts.
 */
const SAMPAI = Date.parse('2026-12-21T00:00:00+07:00')

export function pasangRealtimeLogInfoSementara(now: number = Date.now()): boolean {
  if (typeof window === 'undefined' || now >= SAMPAI) return false
  try {
    const socket = (createSupabaseBrowserClient() as any)?.realtime?.socketAdapter?.socket
    if (!socket || typeof socket.params !== 'function') return false
    const awal = socket.params() ?? {}
    if (awal.log_level) return true
    // Phoenix menghitung URL socket dari params() setiap kali menyambung,
    // jadi sambungan pertama maupun sambung-ulang ikut membawa log_level.
    socket.params = () => ({ ...awal, log_level: 'info' })
    return true
  } catch {
    return false
  }
}

// Dijalankan saat modul dimuat — sebelum efek komponen mana pun membuka channel.
pasangRealtimeLogInfoSementara()

'use client'

import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'

export const OfflineIndicator = () => {
  const [isOnline, setIsOnline] = useState(true)

  useEffect(() => {
    setIsOnline(navigator.onLine)

    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Hanya tampil saat offline agar tidak menambah noise visual dan tidak menimpa BottomNav saat normal.
  if (isOnline) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-4 right-4 z-50 inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-suka-danger text-white text-xs font-bold shadow-[var(--shadow-elevated)] border border-white/20"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden="true" />
      <span>Mode Offline — perubahan akan disinkronkan saat tersambung</span>
    </div>
  )
}

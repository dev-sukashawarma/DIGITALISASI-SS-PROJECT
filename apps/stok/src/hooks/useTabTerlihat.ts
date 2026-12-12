import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

function getSnapshot() {
  return document.visibilityState !== 'hidden';
}

// Render server & hidrasi pertama: anggap terlihat supaya query tetap jalan.
function getServerSnapshot() {
  return true;
}

/**
 * true selama tab browser terlihat. Dipakai untuk menonaktifkan query berat
 * (view monitoring semua outlet) saat tab di latar: invalidasi realtime hanya
 * menandai data basi, lalu React Query menarik sekali begitu tab dibuka lagi.
 * Insiden DB beku 12 Des 2026: tab stok yang terbuka di latar menarik ulang
 * ±2.000 baris tiap ≤15 dtk sepanjang jam buka.
 */
export function useTabTerlihat(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

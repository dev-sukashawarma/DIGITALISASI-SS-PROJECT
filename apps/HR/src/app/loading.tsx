/**
 * Kerangka halaman saat pindah rute. Root layout membaca cookie (rute dinamis),
 * jadi tanpa berkas ini setiap klik menu menunggu render server selesai tanpa umpan balik.
 * Berlaku untuk semua rute yang tidak punya loading.tsx sendiri.
 */
export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat halaman">
      <div className="space-y-2">
        <div className="h-7 w-64 max-w-full rounded-lg bg-suka-gray-200/70" />
        <div className="h-4 w-96 max-w-full rounded-lg bg-suka-gray-200/50" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl border border-suka-gray-200 bg-white" />
        ))}
      </div>
      <div className="rounded-2xl border border-suka-gray-200 bg-white p-4 space-y-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-9 rounded-lg bg-suka-gray-200/50" />
        ))}
      </div>
    </div>
  )
}

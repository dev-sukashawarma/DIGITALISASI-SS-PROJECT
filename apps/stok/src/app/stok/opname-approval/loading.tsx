export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-suka-surface-warm">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-4 border-suka-brown border-t-transparent rounded-full animate-spin" />
        <p className="text-suka-brown/70 font-bold uppercase tracking-wider text-xs animate-pulse">
          Memuat Persetujuan...
        </p>
      </div>
    </div>
  )
}

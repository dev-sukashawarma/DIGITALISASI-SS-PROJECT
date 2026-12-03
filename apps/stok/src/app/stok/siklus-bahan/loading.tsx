import { Loader2 } from 'lucide-react'

export default function SiklusBahanLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#fff8f1]">
      <div className="text-center space-y-3">
        <Loader2 className="w-10 h-10 animate-spin text-[#701604] mx-auto" />
        <p className="text-xs font-bold uppercase tracking-wider text-[#701604]">
          Memuat Siklus &amp; Audit Bahan...
        </p>
      </div>
    </div>
  )
}

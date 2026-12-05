import { redirect } from 'next/navigation'

// Digabung ke Laporan Pembelian (tab Fluktuasi Harga) pada 5 Des 2026.
// Dipertahankan agar tautan & bookmark lama tetap jalan.
export default function HargaPage() {
  redirect('/dashboard/reports/pembelian?tab=harga')
}

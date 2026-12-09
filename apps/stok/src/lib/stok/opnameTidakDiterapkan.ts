/**
 * Opname `rejected` yang BUKAN ditolak approver, melainkan dirapikan manual:
 * draf yang difinalisasi terlambat (hari-hari kemudian) sehingga dampak
 * stoknya dibalik dan hitungan fisiknya tak pernah diterapkan ke saldo.
 * Contoh: MITRA CILEUNGSI 1 Des 2026, difinalisasi 7 Des.
 *
 * Penanda = catatan berawalan "[Dirapikan …]" yang ditulis saat merapikan.
 * Status tetap `rejected` (nilai status lain berbahaya, lihat
 * docs/CLAUDE.md sesi 2026-12-09); yang berubah hanya tulisan di layar.
 */
export function opnameTidakDiterapkan(
  opname: { status?: string | null; notes?: string | null }
): boolean {
  return opname.status === 'rejected' && /\[Dirapikan\b/.test(opname.notes ?? '')
}

export const LABEL_TIDAK_DITERAPKAN = 'Tidak diterapkan'

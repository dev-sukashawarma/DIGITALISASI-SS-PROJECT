/**
 * Siapa boleh mengelola akun siapa (buat, ubah peran, nonaktifkan, hapus, reset password).
 *
 * Tanpa aturan ini admin_hr bisa mereset password owner lalu masuk sebagai owner,
 * atau menghapus/menonaktifkan akun admin. Cermin di DB-less edge function:
 * `supabase/functions/_shared/admin-guard.ts` (`assertBolehKelolaAkun`) — ubah keduanya.
 *
 * Tingkat:
 *  - owner, developer → boleh mengelola semua akun (kecuali mengubah peran/status dirinya sendiri)
 *  - admin           → tidak boleh menyentuh / memberi peran owner & developer
 *  - admin_hr        → tidak boleh menyentuh / memberi peran owner, developer, admin
 *  - peran lain (spv, leader, …) → juga tidak boleh menyentuh / memberi admin_hr
 */
export const PERAN_PUNCAK = ['owner', 'developer'] as const

const TERLARANG: Record<string, readonly string[]> = {
  admin: ['owner', 'developer'],
  admin_hr: ['owner', 'developer', 'admin'],
}
const TERLARANG_LAINNYA: readonly string[] = ['owner', 'developer', 'admin', 'admin_hr']

export type CekKelolaAkun = {
  pemanggilId: string
  pemanggilPeran: string
  /** Akun yang disentuh; kosong saat membuat akun baru. */
  targetId?: string | null
  /** Peran target saat ini (null bila akun baru / tidak ditemukan). */
  targetPeranLama?: string | null
  /** Peran yang akan diberikan (undefined bila peran tidak berubah). */
  targetPeranBaru?: string | null
  /** true untuk aksi yang mengubah akses akun: hapus, nonaktifkan, ubah peran/status. */
  aksiAkses?: boolean
}

/** Kembalikan pesan galat bila aksi dilarang, atau null bila boleh. */
export function alasanTolakKelolaAkun(c: CekKelolaAkun): string | null {
  const diriSendiri = !!c.targetId && c.targetId === c.pemanggilId
  const peranBerubah =
    c.targetPeranBaru !== undefined && c.targetPeranBaru !== null && c.targetPeranBaru !== c.targetPeranLama

  if (diriSendiri && (peranBerubah || c.aksiAkses)) {
    return 'Tidak boleh mengubah peran, status, atau menghapus akun sendiri'
  }

  if ((PERAN_PUNCAK as readonly string[]).includes(c.pemanggilPeran)) return null
  const terlarang = TERLARANG[c.pemanggilPeran] ?? TERLARANG_LAINNYA

  if (c.targetPeranLama && terlarang.includes(c.targetPeranLama) && !diriSendiri) {
    return `Peran ${c.pemanggilPeran} tidak boleh mengelola akun ber-peran ${c.targetPeranLama}`
  }
  if (peranBerubah && terlarang.includes(c.targetPeranBaru as string)) {
    return `Peran ${c.pemanggilPeran} tidak boleh memberi peran ${c.targetPeranBaru}`
  }
  return null
}

/**
 * Aturan pengumuman yang murni (tanpa React / Supabase), dipakai halaman
 * Pengumuman di app HR dan admin-dashboard.
 *
 * Kontrak backend: `plan/20300260000000_pengumuman.sql` di repo SUPER-APPS-SS-MOBILE.
 * Yang memutuskan siapa boleh membuat dan siapa menerima tetap database; daftar di
 * sini hanya untuk menampilkan pilihan dan menahan isian yang pasti ditolak.
 */

export const BUCKET_PENGUMUMAN = 'pengumuman'
export const BATAS_JUDUL = 120
export const BATAS_ISI = 5000
export const BATAS_GAMBAR = 5 * 1024 * 1024

const PERAN_PEMBUAT = ['admin', 'admin_hr', 'developer']

export function bolehBuatPengumuman(role: string | null | undefined): boolean {
  return PERAN_PEMBUAT.includes((role ?? '').trim().toLowerCase())
}

/** Role yang bisa dipilih sebagai target — sama dengan daftar di RPC `buat_pengumuman`. */
export const ROLE_TARGET: ReadonlyArray<{ nilai: string; label: string }> = [
  { nilai: 'crew', label: 'Crew' },
  { nilai: 'leader', label: 'Leader' },
  { nilai: 'spv', label: 'SPV' },
  { nilai: 'kitchen', label: 'Kitchen' },
  { nilai: 'driver', label: 'Driver' },
  { nilai: 'korlap', label: 'Korlap' },
  { nilai: 'area_manager', label: 'Area Manager' },
  { nilai: 'regional_manager', label: 'Regional Manager' },
  { nilai: 'staff_pusat', label: 'Staf Pusat' },
  { nilai: 'purchasing', label: 'Purchasing' },
  { nilai: 'admin_finance', label: 'Admin Finance' },
  { nilai: 'admin_hr', label: 'HR' },
  { nilai: 'admin', label: 'Admin' },
  { nilai: 'owner', label: 'Owner' },
  { nilai: 'developer', label: 'Developer' },
]

export function labelRole(nilai: string | null | undefined): string {
  const mentah = (nilai ?? '').trim().toLowerCase()
  if (!mentah) return '-'
  const dikenal = ROLE_TARGET.find((r) => r.nilai === mentah)
  if (dikenal) return dikenal.label
  const rapi = mentah.replace(/_/g, ' ')
  return rapi.charAt(0).toUpperCase() + rapi.slice(1)
}

export type JenisTarget = 'semua' | 'outlet' | 'role'

function gabungRingkas(nama: string[], batas: number): string {
  if (nama.length <= batas) return nama.join(', ')
  return `${nama.slice(0, batas).join(', ')}, +${nama.length - batas} lainnya`
}

/** Kalimat pendek audiens, mis. "Semua karyawan", "Crew, Leader", "3 outlet: A, B, +1 lainnya". */
export function ringkasTarget(jenis: JenisTarget, nilai: string[], label: string[] = []): string {
  if (jenis === 'role') {
    return nilai.length ? gabungRingkas(nilai.map(labelRole), 3) : 'Role tertentu'
  }
  if (jenis === 'outlet') {
    const nama = label.length ? label : nilai
    if (!nama.length) return 'Outlet tertentu'
    if (nama.length === 1) return nama[0]
    return `${nama.length} outlet: ${gabungRingkas(nama, 2)}`
  }
  return 'Semua karyawan'
}

export interface Isian {
  judul: string
  isi: string
  jenis: JenisTarget
  outlet: string[]
  role: string[]
}

/** Pesan untuk isian pertama yang belum beres, atau `null` bila siap dikirim. */
export function galatIsian(isian: Isian): string | null {
  const judul = isian.judul.trim()
  const isi = isian.isi.trim()
  if (!judul) return 'Judul pengumuman wajib diisi.'
  // Hitung per karakter (bukan unit UTF-16) supaya sama dengan char_length() di database.
  if ([...judul].length > BATAS_JUDUL) return `Judul maksimal ${BATAS_JUDUL} karakter.`
  if (!isi) return 'Isi pengumuman wajib diisi.'
  if ([...isi].length > BATAS_ISI) return `Isi maksimal ${BATAS_ISI} karakter.`
  if (isian.jenis === 'outlet' && !isian.outlet.length) return 'Pilih minimal satu outlet.'
  if (isian.jenis === 'role' && !isian.role.length) return 'Pilih minimal satu role.'
  return null
}

export function nilaiTarget(isian: Isian): string[] {
  if (isian.jenis === 'outlet') return isian.outlet
  if (isian.jenis === 'role') return isian.role
  return []
}

const EKSTENSI: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
}

/** Pesan bila berkas tidak bisa diterima bucket `pengumuman`, atau `null`. */
export function galatGambar(berkas: { type: string; size: number }): string | null {
  if (!EKSTENSI[berkas.type]) return 'Format gambar harus JPG, PNG, atau WebP.'
  if (berkas.size > BATAS_GAMBAR) return 'Gambar terlalu besar. Maksimal 5 MB.'
  return null
}

/** Path objek DI DALAM bucket: folder pertama wajib uid pembuat (policy storage). */
export function pathGambar(uid: string, tipe: string, id: string): string {
  return `${uid}/${id}.${EKSTENSI[tipe] ?? 'webp'}`
}

export interface GalatServer {
  message?: string
  code?: string
}

/**
 * Pesan untuk kegagalan RPC. `RAISE EXCEPTION` di database sudah berbahasa pengguna
 * (kode P0001); galat lain jangan ditampilkan mentah.
 */
export function pesanGalat(galat: GalatServer, cadangan: string): string {
  if (galat.code === 'P0001' && galat.message) return galat.message
  if (galat.code === '42501') return 'Anda tidak punya izin untuk tindakan ini.'
  if (galat.code === 'PGRST301' || galat.code === 'PGRST303') {
    return 'Sesi berakhir. Muat ulang halaman lalu login lagi.'
  }
  return cadangan
}

/** `true` bila permintaan tidak pernah dijawab server — bisa saja sudah diproses. */
export function galatJaringan(galat: GalatServer): boolean {
  return !galat.code && /fetch|network|load failed|abort/i.test(galat.message ?? '')
}

const WIB = 'Asia/Jakarta'

/** "19 Des 2026, 10.30" dalam WIB; kosong bila tak terbaca. */
export function waktuLengkap(iso: string | null | undefined): string {
  const waktu = iso ? new Date(iso) : null
  if (!waktu || Number.isNaN(waktu.getTime())) return ''
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: WIB,
  }).format(waktu)
}

/**
 * Nilai `<input type="datetime-local">` dibaca sebagai jam WIB, apa pun zona waktu
 * komputer pemakainya. WIB tidak punya musim panas, jadi selisihnya selalu +07:00.
 * Kosong / tak terbaca -> null.
 */
export function isoDariWib(nilai: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(nilai)) return null
  const waktu = new Date(`${nilai}:00+07:00`)
  return Number.isNaN(waktu.getTime()) ? null : waktu.toISOString()
}

/** Kebalikan [isoDariWib]: ISO -> "2026-12-20T17:00" dalam WIB, untuk mengisi input. */
export function wibDariIso(iso: string | null | undefined): string {
  const waktu = iso ? new Date(iso) : null
  if (!waktu || Number.isNaN(waktu.getTime())) return ''
  return new Date(waktu.getTime() + 7 * 3600_000).toISOString().slice(0, 16)
}

/** Galat isian "tampil sampai"; kosong berarti tampil terus, jadi sah. */
export function galatJadwal(nilai: string, sekarang: Date = new Date()): string | null {
  if (!nilai) return null
  const iso = isoDariWib(nilai)
  if (!iso) return 'Tanggal selesai tampil tidak terbaca.'
  if (new Date(iso).getTime() <= sekarang.getTime()) return 'Waktu selesai tampil harus setelah sekarang.'
  return null
}

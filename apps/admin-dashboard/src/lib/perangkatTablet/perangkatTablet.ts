/**
 * Perangkat Tablet POS — tipe & logika murni (tanpa I/O).
 *
 * Data datang dari RPC DB (migration 20261212130000_pos_perangkat_tablet):
 * pos_perangkat_daftar / pos_perangkat_detail / pos_perangkat_kirim_perintah /
 * pos_perangkat_kelola / pos_perangkat_jumlah_merah. Semua RPC itu menolak
 * selain role developer; aturan warna (tingkat) dihitung di DB
 * (pos_perangkat_tingkat) supaya halaman & badge memakai satu sumber.
 */

export type Tingkat = 'hijau' | 'kuning' | 'merah' | 'abu'
export type StatusPerangkat = 'aktif' | 'pensiun' | 'hilang'
export type JenisPerintah = 'cek_update' | 'ulangi_unduh' | 'pasang_sekarang' | 'minta_lapor'
export type StatusPerintah = 'menunggu' | 'diterima' | 'selesai' | 'gagal' | 'kedaluwarsa' | 'dibatalkan'

/** Nilai `update_state` = nama enum AppUpdateManager.DownloadState di APK, atau 'TERBARU'. */
export type UpdateState =
  | 'TERBARU'
  | 'IDLE'
  | 'DOWNLOADING'
  | 'READY_TO_INSTALL'
  | 'INSTALLING'
  | 'AWAITING_USER_ACTION'
  | 'FAILED'

export interface Perangkat {
  device_id: string
  outlet_id: string | null
  outlet_nama: string | null
  staff_id: string | null
  staff_nama: string | null
  staff_username: string | null
  mode: 'kasir' | 'kiosk' | null
  sedang_login: boolean
  logout_pada: string | null
  pabrikan: string | null
  model: string | null
  android_versi: string | null
  android_sdk: number | null
  versi_name: string | null
  versi_code: number | null
  update_state: UpdateState | string | null
  update_state_sejak: string | null
  update_progress: number | null
  update_error: string | null
  update_target_code: number | null
  izin_instal: boolean | null
  order_offline_tertunda: number | null
  baterai_persen: number | null
  sedang_dicas: boolean | null
  penyimpanan_sisa_mb: number | null
  penyimpanan_total_mb: number | null
  printer_nama: string | null
  printer_terhubung: boolean | null
  jaringan: string | null
  wifi_nama: string | null
  selisih_jam_detik: number | null
  nama_tablet: string | null
  status: StatusPerangkat
  catatan: string | null
  pertama_lapor: string
  terakhir_lapor: string
  tingkat: Tingkat
  perintah_tertunda: number
}

export interface VersiTerbaru {
  version_code: number | null
  version_name: string | null
  updated_at: string | null
}

export interface DaftarPerangkat {
  versi_terbaru: VersiTerbaru | null
  server_time: string
  perangkat: Perangkat[]
}

export interface RiwayatPerangkat {
  id: number
  jenis: 'terdaftar' | 'outlet' | 'versi' | 'kelola'
  dari: string | null
  ke: string | null
  pelaku_nama: string | null
  pada: string
}

export interface PerintahPerangkat {
  id: string
  jenis: JenisPerintah
  status: StatusPerintah
  keterangan: string | null
  dibuat_oleh_nama: string | null
  dibuat_pada: string
  kedaluwarsa_pada: string
  diterima_pada: string | null
  selesai_pada: string | null
}

export interface DetailPerangkat {
  riwayat: RiwayatPerangkat[]
  perintah: PerintahPerangkat[]
}

export const LABEL_PERINTAH: Record<JenisPerintah, string> = {
  cek_update: 'Paksa cek update',
  ulangi_unduh: 'Ulangi unduhan',
  pasang_sekarang: 'Pasang sekarang',
  minta_lapor: 'Minta lapor ulang',
}

export const LABEL_STATUS_PERINTAH: Record<StatusPerintah, string> = {
  menunggu: 'Menunggu',
  diterima: 'Diterima tablet',
  selesai: 'Selesai',
  gagal: 'Gagal',
  kedaluwarsa: 'Kedaluwarsa',
  dibatalkan: 'Dibatalkan',
}

export const URUTAN_TINGKAT: Record<Tingkat, number> = { merah: 0, kuning: 1, hijau: 2, abu: 3 }

/** Label manusiawi untuk state update tablet. */
export function labelUpdateState(p: Pick<Perangkat, 'update_state' | 'update_progress'>): string {
  switch (p.update_state) {
    case 'TERBARU':
      return 'Versi terbaru'
    case 'IDLE':
      return 'Update ditemukan'
    case 'DOWNLOADING':
      return p.update_progress != null ? `Mengunduh ${p.update_progress}%` : 'Mengunduh'
    case 'READY_TO_INSTALL':
      return 'Siap dipasang (menunggu kasir senggang)'
    case 'INSTALLING':
      return 'Sedang dipasang'
    case 'AWAITING_USER_ACTION':
      return 'Perlu izin / ketukan di tablet'
    case 'FAILED':
      return 'Update gagal'
    case null:
    case undefined:
      return '—'
    default:
      return String(p.update_state)
  }
}

/** Selisih versi terhadap versi terbaru (0 = terbaru, null = tak diketahui). */
export function tertinggalVersi(versiCode: number | null, terbaru: number | null | undefined): number | null {
  if (versiCode == null || terbaru == null) return null
  return Math.max(0, terbaru - versiCode)
}

export interface RingkasanVersi {
  versi: string
  code: number | null
  jumlah: number
}

/** Hitung tablet aktif per versi, terbaru di atas. Tablet pensiun/hilang tidak dihitung. */
export function ringkasVersi(perangkat: Perangkat[]): RingkasanVersi[] {
  const peta = new Map<string, RingkasanVersi>()
  for (const p of perangkat) {
    if (p.status !== 'aktif') continue
    const kunci = p.versi_code != null ? String(p.versi_code) : 'tak-diketahui'
    const ada = peta.get(kunci)
    if (ada) ada.jumlah += 1
    else peta.set(kunci, { versi: p.versi_name ?? 'Tak diketahui', code: p.versi_code, jumlah: 1 })
  }
  return [...peta.values()].sort((a, b) => (b.code ?? -1) - (a.code ?? -1))
}

export function hitungTingkat(perangkat: Perangkat[]): Record<Tingkat, number> {
  const hasil: Record<Tingkat, number> = { merah: 0, kuning: 0, hijau: 0, abu: 0 }
  for (const p of perangkat) hasil[p.tingkat] += 1
  return hasil
}

export interface KelompokOutlet {
  outletId: string | null
  outletNama: string
  perangkat: Perangkat[]
  /** Tingkat terburuk di outlet ini. */
  tingkat: Tingkat
}

/** Kelompokkan per outlet; outlet dengan masalah terparah di atas, lalu menurut nama. */
export function kelompokkanPerOutlet(perangkat: Perangkat[]): KelompokOutlet[] {
  const peta = new Map<string, KelompokOutlet>()
  for (const p of perangkat) {
    const kunci = p.outlet_id ?? 'tanpa-outlet'
    let k = peta.get(kunci)
    if (!k) {
      k = { outletId: p.outlet_id, outletNama: p.outlet_nama ?? 'Tanpa outlet', perangkat: [], tingkat: 'abu' }
      peta.set(kunci, k)
    }
    k.perangkat.push(p)
    if (URUTAN_TINGKAT[p.tingkat] < URUTAN_TINGKAT[k.tingkat]) k.tingkat = p.tingkat
  }
  const hasil = [...peta.values()]
  for (const k of hasil) {
    k.perangkat.sort(
      (a, b) =>
        URUTAN_TINGKAT[a.tingkat] - URUTAN_TINGKAT[b.tingkat] ||
        (a.nama_tablet ?? a.device_id).localeCompare(b.nama_tablet ?? b.device_id, 'id'),
    )
  }
  return hasil.sort(
    (a, b) => URUTAN_TINGKAT[a.tingkat] - URUTAN_TINGKAT[b.tingkat] || a.outletNama.localeCompare(b.outletNama, 'id'),
  )
}

/** Alasan tingkat — cermin aturan pos_perangkat_tingkat di DB, untuk ditampilkan. */
export function alasanTingkat(p: Perangkat, terbaru: number | null | undefined, sekarang: Date = new Date()): string[] {
  const alasan: string[] = []
  if (p.status !== 'aktif') return [`Ditandai ${p.status}`]
  const selisih = tertinggalVersi(p.versi_code, terbaru)
  if (selisih != null && selisih > 0) alasan.push(`Tertinggal ${selisih} versi`)
  if (p.update_state === 'FAILED') alasan.push('Update gagal')
  if (p.update_state === 'AWAITING_USER_ACTION') alasan.push('Perlu izin instal / ketukan di tablet')
  const menit = (sekarang.getTime() - new Date(p.terakhir_lapor).getTime()) / 60_000
  if (menit > 24 * 60) alasan.push('Tidak melapor > 24 jam')
  else if (p.sedang_login && menit > 15) alasan.push('Tidak melapor > 15 menit')
  return alasan
}

/** Teks waktu relatif singkat dalam Bahasa Indonesia. */
export function waktuRelatif(iso: string | null, sekarang: Date = new Date()): string {
  if (!iso) return '—'
  const detik = Math.round((sekarang.getTime() - new Date(iso).getTime()) / 1000)
  if (detik < 60) return 'baru saja'
  const menit = Math.round(detik / 60)
  if (menit < 60) return `${menit} mnt lalu`
  const jam = Math.round(menit / 60)
  if (jam < 48) return `${jam} jam lalu`
  return `${Math.round(jam / 24)} hari lalu`
}

/** Nama tampilan tablet: nama dari developer, atau model + 4 digit akhir ID. */
export function namaTampilan(p: Pick<Perangkat, 'nama_tablet' | 'model' | 'device_id'>): string {
  if (p.nama_tablet) return p.nama_tablet
  return `${p.model ?? 'Tablet'} · ${p.device_id.slice(-4).toUpperCase()}`
}

/** Instruksi siap kirim ke leader saat tablet macet "perlu izin". */
export function instruksiIzinInstal(p: Perangkat): string {
  return [
    `Tablet ${namaTampilan(p)}${p.outlet_nama ? ` (${p.outlet_nama})` : ''} perlu izin untuk memasang update POS.`,
    '1. Buka aplikasi POS.',
    '2. Ketuk tulisan oranye "Perlu izin" di bagian atas.',
    '3. Aktifkan "Izinkan dari sumber ini", lalu tekan kembali.',
    '4. Update akan terpasang otomatis saat kasir tidak sedang memegang pesanan.',
  ].join('\n')
}

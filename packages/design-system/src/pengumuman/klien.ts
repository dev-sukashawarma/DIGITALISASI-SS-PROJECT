/**
 * Bagian klien Supabase yang dipakai halaman Pengumuman. Sengaja longgar:
 * design-system tidak bergantung pada supabase-js, klien diberikan oleh app.
 */
export interface KlienPengumuman {
  rpc: (...argumen: any[]) => any
  from: (...argumen: any[]) => any
  storage: any
  auth: any
}

export interface Pengumuman {
  id: string
  judul: string
  isi: string
  gambar_path: string | null
  target_jenis: 'semua' | 'outlet' | 'role'
  target_nilai: string[] | null
  target_label: string[] | null
  pembuat_nama: string | null
  diterbitkan_at: string
  /** Tampil di kartu Beranda SuperApp. `undefined` = status tidak terbaca, sakelar disembunyikan. */
  tampil_beranda?: boolean
  /** Batas tampil di Beranda; null = tampil terus. */
  tampil_sampai?: string | null
}

export interface Pembaca {
  staff_id: string
  nama: string | null
  role: string | null
  outlet_nama: string | null
  sudah_dibaca: boolean
  dibaca_at: string | null
}

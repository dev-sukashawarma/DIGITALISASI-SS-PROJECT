import { getCrossAppUrl } from '@/lib/navigation'

export interface StatusSjDistribusiInfo {
  label: string
  pillClass: string
  dotClass: string
}

export interface BandingJamSjOpname {
  posisi: 'pasca' | 'sebelum' | 'belum_verif' | 'dibatalkan'
  /** Selisih menit = (verif_gudang_at - opname_cutoff_at); null jika belum diverif */
  selisihMenit: number | null
  /** Teks ringkas pada flag, misal "Verif Gudang 21:05 (+25 mnt pasca opname)" */
  labelRingkas: string
  /** Penjelasan lengkap untuk tooltip */
  tooltip: string
  /** Styling pill tenang */
  pillClass: string
}

const OFFSET_WIB_MS = 7 * 60 * 60 * 1000
const BULAN_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function toWibParts(iso: string): { ymd: string; tgl: string; jam: string } | null {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return null
  const d = new Date(ms + OFFSET_WIB_MS)
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth()
  const day = d.getUTCDate()
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  const pad2 = (n: number) => String(n).padStart(2, '0')
  return {
    ymd: `${y}-${pad2(m + 1)}-${pad2(day)}`,
    tgl: `${pad2(day)} ${BULAN_ID[m]}`,
    jam: `${hh}:${mm}`,
  }
}

export function formatDurasiMenitSingkat(absMenit: number): string {
  const total = Math.round(Math.abs(absMenit))
  if (total < 1) return '0 mnt'
  if (total < 60) return `${total} mnt`
  const jam = Math.floor(total / 60)
  const sisaMnt = total % 60
  if (jam < 24) {
    return sisaMnt > 0 ? `${jam}j ${sisaMnt}m` : `${jam} jam`
  }
  const hari = Math.floor(jam / 24)
  const sisaJam = jam % 24
  return sisaJam > 0 ? `${hari} hr ${sisaJam}j` : `${hari} hr`
}

/**
 * Bandingkan jam verifikasi kirim Gudang pada Surat Jalan (saat stok HQ dipotong)
 * terhadap jam finalisasi Opname HQ.
 */
export function bandingkanJamSjDenganOpname(params: {
  status: string | null | undefined
  created_at?: string | null
  verif_gudang_at?: string | null
  opname_cutoff_at?: string | null
}): BandingJamSjOpname | null {
  const opIso = params.opname_cutoff_at
  if (!opIso) return null
  const opMs = Date.parse(opIso)
  const opWib = toWibParts(opIso)
  if (!Number.isFinite(opMs) || !opWib) return null

  const s = String(params.status || '').toLowerCase().trim()
  const createdWib = params.created_at ? toWibParts(params.created_at) : null
  const createdStr = createdWib
    ? createdWib.ymd === opWib.ymd
      ? createdWib.jam
      : `${createdWib.tgl} ${createdWib.jam}`
    : null

  if (s === 'dibatalkan') {
    return {
      posisi: 'dibatalkan',
      selisihMenit: null,
      labelRingkas: createdStr ? `Dibatalkan (dibuat ${createdStr})` : 'Dokumen dibatalkan',
      tooltip: createdWib
        ? `Surat Jalan dibatalkan (dibuat ${createdWib.tgl} ${createdWib.jam} WIB · Opname ${opWib.tgl} ${opWib.jam} WIB).`
        : 'Surat Jalan dibatalkan.',
      pillClass: 'bg-rose-50/70 text-rose-700 border-rose-200/70',
    }
  }

  const verifIso = params.verif_gudang_at
  if (s === 'draft') {
    return {
      posisi: 'belum_verif',
      selisihMenit: null,
      labelRingkas: createdStr ? `Belum dikirim Gudang (draft ${createdStr})` : 'Belum dikirim Gudang',
      tooltip: createdWib
        ? `SJ masih draft sejak ${createdWib.tgl} ${createdWib.jam} WIB — belum dikirim & belum memotong stok Gudang saat opname ${opWib.tgl} ${opWib.jam} WIB.`
        : `SJ masih draft — belum dikirim & belum memotong stok Gudang saat opname ${opWib.tgl} ${opWib.jam} WIB.`,
      pillClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
    }
  }

  // Untuk SJ non-draft yang kehilangan timestamp verifikasi (mis. data lama/fallback tidak ditemukan),
  // jangan tampilkan label palsu "Belum dikirim Gudang (draft ...)" di sebelah badge Selesai/Transit.
  if (!verifIso) return null

  const verifMs = Date.parse(verifIso)
  const verifWib = toWibParts(verifIso)
  if (!Number.isFinite(verifMs) || !verifWib) return null

  const selisihMenit = Math.round((verifMs - opMs) / 60000)
  const verifJamStr = verifWib.ymd === opWib.ymd ? verifWib.jam : `${verifWib.tgl} ${verifWib.jam}`
  const durasi = formatDurasiMenitSingkat(selisihMenit)
  const belumVerifAkhirNote =
    s === 'diterima_lengkap' || s === 'diterima_sebagian'
      ? ' Verifikasi akhir dokumen oleh Pusat belum dilakukan.'
      : ''

  if (selisihMenit > 0) {
    return {
      posisi: 'pasca',
      selisihMenit,
      labelRingkas: `Kirim Gudang ${verifJamStr} (+${durasi} pasca opname)`,
      tooltip: `SJ dikirim & memotong stok Gudang pukul ${verifWib.tgl} ${verifWib.jam} WIB, yaitu ${durasi} SESUDAH opname (${opWib.tgl} ${opWib.jam} WIB).${belumVerifAkhirNote}`,
      pillClass: 'bg-red-50 text-red-700 border-red-200/80',
    }
  }

  if (selisihMenit === 0) {
    return {
      posisi: 'sebelum',
      selisihMenit: 0,
      labelRingkas: `Kirim Gudang ${verifJamStr} (bersamaan opname)`,
      tooltip: `SJ dikirim & memotong stok Gudang pukul ${verifWib.tgl} ${verifWib.jam} WIB, tepat bersamaan dengan opname (${opWib.tgl} ${opWib.jam} WIB).${belumVerifAkhirNote}`,
      pillClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
    }
  }

  const mepet = Math.abs(selisihMenit) <= 30
  return {
    posisi: 'sebelum',
    selisihMenit,
    labelRingkas: `Kirim Gudang ${verifJamStr} (-${durasi} sblm opname)`,
    tooltip: `SJ dikirim & memotong stok Gudang pukul ${verifWib.tgl} ${verifWib.jam} WIB, yaitu ${durasi} SEBELUM opname (${opWib.tgl} ${opWib.jam} WIB).${belumVerifAkhirNote}`,
    pillClass: mepet
      ? 'bg-amber-50/80 text-amber-800 border-amber-200/70'
      : 'bg-slate-50 text-slate-600 border-slate-200/80',
  }
}

/**
 * Mapping status `surat_jalan` ke label & warna yang konsisten dengan app Distribusi
 * (`apps/distribusi/src/components/distribusi/SuratJalanList.tsx`).
 */
export function getStatusSjDistribusi(
  status: string | null | undefined,
  adaSelisihTerima?: boolean,
): StatusSjDistribusiInfo {
  const s = String(status || '').toLowerCase().trim()

  if (s === 'draft') {
    return {
      label: 'Draft Siap Kirim',
      pillClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
      dotClass: 'bg-amber-500',
    }
  }
  if (s === 'dibatalkan') {
    return {
      label: 'Dibatalkan',
      pillClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
      dotClass: 'bg-rose-500',
    }
  }
  if (s === 'dikirim' || s === 'dikirim_lengkap' || s === 'in_transit') {
    return {
      label: 'Dalam Transit',
      pillClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
      dotClass: 'bg-blue-500',
    }
  }
  if (s === 'diterima_lengkap' || s === 'diterima_sebagian') {
    if (adaSelisihTerima || s === 'diterima_sebagian') {
      return {
        label: 'Diterima Selisih (Belum Verif)',
        pillClass: 'bg-orange-50 text-orange-800 border-orange-200/80',
        dotClass: 'bg-orange-500',
      }
    }
    return {
      label: 'Tiba di Outlet (Belum Verif)',
      pillClass: 'bg-purple-50 text-purple-700 border-purple-200/80',
      dotClass: 'bg-purple-500',
    }
  }
  if (s === 'pending' || s === 'menunggu_verifikasi') {
    return {
      label: 'Menunggu Verifikasi',
      pillClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
      dotClass: 'bg-amber-500',
    }
  }
  if (s === 'selesai') {
    return {
      label: 'Selesai & Valid',
      pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      dotClass: 'bg-emerald-500',
    }
  }

  return {
    label: status || 'Tidak Diketahui',
    pillClass: 'bg-gray-50 text-gray-700 border-gray-200/80',
    dotClass: 'bg-gray-400',
  }
}

/**
 * Buat URL langsung ke app Distribusi untuk sebuah Surat Jalan.
 * - Jika `id` (UUID) tersedia → langsung ke detail `/distribusi/surat-jalan/:id`.
 * - Jika hanya kode `document_number` → ke daftar `/distribusi/surat-jalan?search=SJ-...`.
 */
export function getSuratJalanDistribusiUrl(sj: {
  id?: string | null
  document_number?: string | null
}): string {
  const id = (sj.id || '').trim()
  if (id) {
    return getCrossAppUrl(`/distribusi/surat-jalan/${encodeURIComponent(id)}`)
  }
  const doc = (sj.document_number || '').trim()
  if (doc) {
    return getCrossAppUrl(`/distribusi/surat-jalan?search=${encodeURIComponent(doc)}`)
  }
  return getCrossAppUrl('/distribusi/surat-jalan')
}

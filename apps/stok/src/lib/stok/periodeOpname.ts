/**
 * Helper rentang tanggal (WIB) untuk filter waktu Riwayat Opname.
 * Mode yang didukung:
 * - bulan_ini  : tanggal 1 s/d hari ini (WIB) pada bulan berjalan
 * - bulan_lalu : tanggal 1 s/d tanggal terakhir pada bulan kalender sebelumnya (WIB)
 * - custom     : rentang bebas [startDate, endDate] format YYYY-MM-DD
 */

export type ModeFilterWaktuOpname = 'bulan_ini' | 'bulan_lalu' | 'custom'

export interface RentangTanggalOpname {
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
}

const OFFSET_WIB_MS = 7 * 60 * 60 * 1000

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function jumlahHariBulan(tahun: number, bulan1Based: number): number {
  return new Date(Date.UTC(tahun, bulan1Based, 0)).getUTCDate()
}

/** Tanggal hari ini dalam WIB (YYYY-MM-DD) untuk timestamp tertentu (default: sekarang). */
export function tanggalHariIniWIB(sekarang: Date = new Date()): string {
  return new Date(sekarang.getTime() + OFFSET_WIB_MS).toISOString().slice(0, 10)
}

/** Hitung rentang YYYY-MM-DD untuk preset `bulan_ini` atau `bulan_lalu` berdasarkan waktu WIB. */
export function hitungRentangPresetOpname(
  mode: Exclude<ModeFilterWaktuOpname, 'custom'>,
  sekarang: Date = new Date(),
): RentangTanggalOpname {
  const today = tanggalHariIniWIB(sekarang)
  const [yStr, mStr] = today.split('-')
  const tahun = Number(yStr)
  const bulan = Number(mStr)

  if (mode === 'bulan_ini') {
    const lastDay = jumlahHariBulan(tahun, bulan)
    return {
      startDate: `${tahun}-${pad2(bulan)}-01`,
      endDate: `${tahun}-${pad2(bulan)}-${pad2(lastDay)}`,
    }
  }

  // bulan_lalu
  const prevTahun = bulan === 1 ? tahun - 1 : tahun
  const prevBulan = bulan === 1 ? 12 : bulan - 1
  const prevLastDay = jumlahHariBulan(prevTahun, prevBulan)
  return {
    startDate: `${prevTahun}-${pad2(prevBulan)}-01`,
    endDate: `${prevTahun}-${pad2(prevBulan)}-${pad2(prevLastDay)}`,
  }
}

/** Pastikan startDate <= endDate; bila terbalik, tukar keduanya. */
export function normalisasiRentangTanggal(startDate: string, endDate: string): RentangTanggalOpname {
  if (!startDate && !endDate) return hitungRentangPresetOpname('bulan_ini')
  const s = startDate || endDate
  const e = endDate || startDate
  return s <= e ? { startDate: s, endDate: e } : { startDate: e, endDate: s }
}

/** Format label periode yang mudah dibaca untuk UI & judul PDF. */
export function formatLabelPeriodeOpname(
  mode: ModeFilterWaktuOpname,
  rentang: RentangTanggalOpname,
): string {
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    if (!y || !m || !d) return iso
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
  }

  if (mode === 'bulan_ini' || mode === 'bulan_lalu') {
    const [y, m] = rentang.startDate.split('-').map(Number)
    if (y && m) {
      const namaBulan = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('id-ID', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
      return `${mode === 'bulan_ini' ? 'Bulan Ini' : 'Bulan Lalu'} (${namaBulan})`
    }
  }

  return `${fmt(rentang.startDate)} s/d ${fmt(rentang.endDate)}`
}

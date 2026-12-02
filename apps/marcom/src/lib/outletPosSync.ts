/**
 * Penyelarasan direktori outlet MARCOM dengan tabel `outlets` POS (Supabase).
 *
 * POS (diedit lewat admin-dashboard) adalah sumber kebenaran untuk nama, tipe,
 * region, alamat, telepon, serta status operasional outlet (`active`, `pending`, `inactive`).
 * MARCOM menyimpan salinannya sendiri (Prisma) karena endorsement/ads/budget berelasi ke id MARCOM.
 *
 * Modul ini murni (tanpa I/O) supaya aturannya bisa diuji: ia hanya menghitung
 * baris mana yang perlu diubah/dibuat.
 */

import { statusOutletMarcom, type MarcomOutletStatus } from './outletAktif'

export type PosOutletInput = {
  id: string
  name: string
  type: string
  region?: string | null
  address?: string | null
  phone?: string | null
  status?: MarcomOutletStatus
  isActive: boolean
  isDeleted?: boolean
}

export type MarcomOutletInput = {
  id: bigint
  name: string
  type: string
  posOutletId: string | null
  posName: string | null
  posType: string | null
  region: string | null
  address: string | null
  phone: string | null
  status?: string | null
  isActive: boolean
}

export type OutletSyncData = {
  name: string
  type: 'INTERNAL' | 'MITRA'
  posOutletId: string
  posName: string
  posType: string
  region: string | null
  address: string | null
  phone: string | null
  status: MarcomOutletStatus
  isActive: boolean
}

export type OutletSyncPlan = {
  updates: { id: bigint; data: OutletSyncData }[]
  creates: OutletSyncData[]
  skipped: number
}

/**
 * "SUKA SHAWARMA DEPOK SUKMAJAYA" → "Depok Sukmajaya". Hanya dipakai untuk mencocokkan
 * outlet MARCOM lama (bernama ringkas) yang belum tertaut; nama yang disimpan tetap nama POS.
 */
export function namaTampilOutlet(posName: string): string {
  const tanpaAwalan = posName
    .trim()
    .replace(/^SUKA\s+SHAWARMA\s+/i, '')
    .replace(/^MITRA\s+/i, '')
    .trim()

  return tanpaAwalan
    .split(/\s+/)
    .map((kata) => {
      const huruf = kata.replace(/[^A-Za-z]/g, '')
      const seragam = huruf === huruf.toUpperCase() || huruf === huruf.toLowerCase()
      if (!huruf || !seragam) return kata
      if (huruf.length <= 3 && huruf === huruf.toUpperCase()) return kata
      const kecil = kata.toLowerCase()
      return kecil.replace(/[a-z]/, (c) => c.toUpperCase())
    })
    .join(' ')
}

/** Tipe POS → tipe MARCOM. Tipe POS tak selalu rapi (mis. "MITRA SS"). */
export function tipeMarcomDariPos(posType: string | null | undefined): 'INTERNAL' | 'MITRA' {
  return (posType || '').toLowerCase().includes('mitra') ? 'MITRA' : 'INTERNAL'
}

/** Lokasi non-outlet yang tak relevan untuk kampanye marcom. */
export function isHiddenOutlet(name: string, posType?: string | null): boolean {
  const tipe = (posType || '').toLowerCase()
  if (tipe === 'system' || tipe === 'test') return true
  const lower = name.toLowerCase()
  if (/\btes\d*\b/i.test(lower)) return true
  return (
    lower.includes('(system)') ||
    lower.includes('gudang pusat') ||
    lower.includes('gudang ss online') ||
    lower.includes('kantor pusat') ||
    lower.includes('ss backup') ||
    lower.includes('central kitchen') ||
    lower.includes('shopee') ||
    lower.includes('shoppee') ||
    lower.includes('tiktok shop')
  )
}

function sama(a: OutletSyncData, b: MarcomOutletInput): boolean {
  const bStatus = statusOutletMarcom(b)
  return (
    a.name === b.name &&
    a.type === b.type &&
    a.posOutletId === b.posOutletId &&
    a.posName === b.posName &&
    a.posType === b.posType &&
    a.region === b.region &&
    a.address === b.address &&
    a.phone === b.phone &&
    a.status === bStatus &&
    a.isActive === b.isActive
  )
}

/**
 * @param mode
 *  - `otomatis` (tiap halaman dibuka): menyelaraskan semua outlet yang sudah tertaut
 *    (termasuk perubahan status `active` <-> `pending` <-> `inactive`) serta otomatis
 *    menambahkan outlet baru dari POS yang berstatus `active` maupun `pending`
 *    (bukan lokasi tersembunyi / terhapus).
 *  - `penuh` (tombol Sinkronisasi): mencocokkan semua outlet POS yang belum dihapus,
 *    membuat outlet POS yang belum ada, dan menyelaraskan status mengikuti POS sepenuhnya.
 */
export function rencanakanSinkronOutlet(
  posOutlets: PosOutletInput[],
  marcomOutlets: MarcomOutletInput[],
  mode: 'otomatis' | 'penuh'
): OutletSyncPlan {
  const plan: OutletSyncPlan = { updates: [], creates: [], skipped: 0 }

  // Nama MARCOM unik (case-insensitive di sini supaya aman di semua kolasi).
  const namaTerpakai = new Map<string, bigint | null>()
  for (const m of marcomOutlets) namaTerpakai.set(m.name.toLowerCase(), m.id)

  const tersedia = (nama: string, pemilik: bigint | null) => {
    const kunci = nama.toLowerCase()
    return !namaTerpakai.has(kunci) || namaTerpakai.get(kunci) === pemilik
  }
  const pakaiNama = (lama: string | null, baru: string, pemilik: bigint | null) => {
    if (lama) namaTerpakai.delete(lama.toLowerCase())
    namaTerpakai.set(baru.toLowerCase(), pemilik)
  }

  const sudahDicocokkan = new Set<bigint>()

  for (const sb of posOutlets) {
    if ((sb.type || '').toLowerCase() === 'system' || sb.name.includes('(SYSTEM)')) {
      plan.skipped++
      continue
    }

    let match = marcomOutlets.find((m) => m.posOutletId === sb.id)
    if (!match) {
      const target = namaTampilOutlet(sb.name).toLowerCase()
      match = marcomOutlets.find(
        (m) =>
          !m.posOutletId &&
          !sudahDicocokkan.has(m.id) &&
          (namaTampilOutlet(m.name).toLowerCase() === target ||
            m.name.toLowerCase() === sb.name.trim().toLowerCase())
      )
    }

    const hidden = isHiddenOutlet(sb.name, sb.type)
    const tipe = tipeMarcomDariPos(sb.type)
    const rawStatus: MarcomOutletStatus = sb.status ?? (sb.isActive ? 'active' : 'inactive')
    const targetStatus: MarcomOutletStatus = hidden || sb.isDeleted ? 'inactive' : rawStatus
    const targetIsActive = targetStatus === 'active'

    if (match) {
      sudahDicocokkan.add(match.id)
      const namaPos = sb.name.trim()
      const nama = namaPos && namaPos !== match.name && tersedia(namaPos, match.id) ? namaPos : match.name
      if (nama !== match.name) pakaiNama(match.name, nama, match.id)

      const data: OutletSyncData = {
        name: nama,
        type: tipe,
        posOutletId: sb.id,
        posName: sb.name.trim(),
        posType: sb.type,
        region: sb.region || match.region,
        address: sb.address || match.address,
        phone: sb.phone || match.phone,
        status: targetStatus,
        isActive: targetIsActive,
      }
      if (!sama(data, match)) plan.updates.push({ id: match.id, data })
      continue
    }

    // Jangan pernah membuat outlet baru untuk baris yang sudah dihapus di POS
    if (sb.isDeleted) {
      plan.skipped++
      continue
    }

    // Mode otomatis: buat outlet baru yang berstatus active ATAU pending (bukan nonaktif/tersembunyi)
    if (mode === 'otomatis' && (hidden || targetStatus === 'inactive')) continue

    const bebas = (n: string) => !namaTerpakai.has(n.toLowerCase())
    const nama = sb.name.trim()
    if (!nama || !bebas(nama)) {
      plan.skipped++
      continue
    }
    pakaiNama(null, nama, null)
    plan.creates.push({
      name: nama,
      type: tipe,
      posOutletId: sb.id,
      posName: nama,
      posType: sb.type,
      region: sb.region || null,
      address: sb.address || null,
      phone: sb.phone || null,
      status: targetStatus,
      isActive: targetIsActive,
    })
  }

  return plan
}

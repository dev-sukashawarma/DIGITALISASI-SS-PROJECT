/**
 * Penilaian Rupiah satu posisi (outlet × bahan) di Jurnal Rekonsiliasi dengan
 * harga surat jalan, metode FIFO (barang yang datang duluan dipakai duluan).
 *
 * Keputusan owner 30 Nov 2026: angka utama Jurnal memakai harga yang dibekukan
 * di surat jalan (vendor yang dipilih gudang), bukan harga master hari ini —
 * supaya laporan periode lampau tidak berubah saat ada PO vendor lain.
 *
 * Qty (saldo awal, masuk, pakai, waste, lain, fisik) sudah dihitung pemanggil
 * dengan aturan Jurnal yang ada; modul ini HANYA memberi harga. Semua qty &
 * harga dalam satuan kecil. Total nilai keluar FIFO tidak bergantung urutan
 * waktu pemakaian (lapisan dikonsumsi urut kedatangan), jadi cukup qty agregat.
 */

export interface Lapisan {
  qty: number
  /** Harga per satuan kecil; null = tidak diketahui (dinilai harga cadangan). */
  hargaKecil: number | null
  /** Harga ada tetapi bukan harga terkunci (mis. master hari ini) -> dihitung perkiraan. */
  perkiraan?: boolean
}

export interface PosisiFifoInput {
  saldoAwal: number
  masuk: number
  pakai: number
  waste: number
  mutasiLain: number
  fisik: number | null
  /** Barang masuk SEBELUM periode, terbaru dulu. */
  lapisanAwalTerbaruDulu: Lapisan[]
  /** Barang masuk DALAM periode, urut waktu (bruto, sebelum penolakan). */
  lapisanMasuk: Lapisan[]
  /** Penolakan drop-ship dalam periode; dikurangkan dari lapisan masuk terbaru. */
  tolakQty: number
  /** Harga efektif per satuan kecil pada akhir jendela (kiriman terakhir ke outlet). */
  hargaCadangan: number | null
}

export interface PosisiFifoNilai {
  saldoAwalRp: number
  masukRp: number
  pakaiRp: number
  wasteRp: number
  mutasiLainRp: number
  stokSistemRp: number
  selisihRp: number
  stokFisikRp: number | null
  /** Harga rata-rata sisa lapisan per satuan kecil (untuk running Rp timeline). */
  hargaLapisanKecil: number | null
  /** Qty yang dinilai harga cadangan / tanpa harga apa pun. */
  perkiraanQty: number
}

const EPS = 0.0001

interface LapisanHidup {
  qty: number
  harga: number
}

export function nilaiPosisiFifo(p: PosisiFifoInput): PosisiFifoNilai {
  const cadangan = p.hargaCadangan !== null && p.hargaCadangan > 0 ? p.hargaCadangan : 0
  let perkiraanQty = 0

  /** Harga sebuah lapisan; harga tak diketahui dinilai cadangan dan dicatat perkiraan. */
  const hargaDari = (l: Lapisan): number => {
    if (l.hargaKecil !== null && l.hargaKecil > 0) {
      if (l.perkiraan) perkiraanQty += l.qty
      return l.hargaKecil
    }
    perkiraanQty += l.qty
    return cadangan
  }

  const layers: LapisanHidup[] = []

  // 1. Saldo awal: telusuri kiriman sebelum periode (terbaru dulu) sampai menutup saldo.
  let saldoAwalNilai = 0
  if (p.saldoAwal > EPS) {
    let sisa = p.saldoAwal
    const awal: LapisanHidup[] = []
    for (const l of p.lapisanAwalTerbaruDulu) {
      if (sisa <= EPS) break
      const ambil = Math.min(l.qty, sisa)
      if (ambil <= EPS) continue
      awal.unshift({ qty: ambil, harga: hargaDari({ qty: ambil, hargaKecil: l.hargaKecil, perkiraan: l.perkiraan }) })
      sisa -= ambil
    }
    if (sisa > EPS) {
      perkiraanQty += sisa
      awal.unshift({ qty: sisa, harga: cadangan })
    }
    layers.push(...awal)
    saldoAwalNilai = awal.reduce((s, l) => s + l.qty * l.harga, 0)
  } else if (p.saldoAwal < -EPS) {
    // Saldo awal minus: tidak ada barang untuk dinilai; utang stok dinilai cadangan.
    perkiraanQty += -p.saldoAwal
    saldoAwalNilai = p.saldoAwal * cadangan
  }

  // 2. Barang masuk periode, lalu penolakan dari lapisan masuk terbaru.
  const masukLayers: LapisanHidup[] = p.lapisanMasuk
    .filter((l) => l.qty > EPS)
    .map((l) => ({ qty: l.qty, harga: hargaDari(l) }))
  let tolak = Math.max(p.tolakQty, 0)
  for (let i = masukLayers.length - 1; i >= 0 && tolak > EPS; i--) {
    const ambil = Math.min(masukLayers[i].qty, tolak)
    masukLayers[i].qty -= ambil
    tolak -= ambil
  }
  const masukHidup = masukLayers.filter((l) => l.qty > EPS)
  const masukNilai = masukHidup.reduce((s, l) => s + l.qty * l.harga, 0)
  layers.push(...masukHidup)

  // 3. Mutasi lain positif = lapisan harga cadangan di akhir.
  let lainMasukNilai = 0
  if (p.mutasiLain > EPS) {
    perkiraanQty += p.mutasiLain
    lainMasukNilai = p.mutasiLain * cadangan
    layers.push({ qty: p.mutasiLain, harga: cadangan })
  }

  // 4. Barang keluar mengonsumsi lapisan tertua dulu.
  const lainKeluar = p.mutasiLain < -EPS ? -p.mutasiLain : 0
  const keluarQty = Math.max(p.pakai, 0) + Math.max(p.waste, 0) + lainKeluar
  let butuh = keluarQty
  let keluarNilai = 0
  while (butuh > EPS && layers.length > 0) {
    const head = layers[0]
    const ambil = Math.min(head.qty, butuh)
    keluarNilai += ambil * head.harga
    head.qty -= ambil
    butuh -= ambil
    if (head.qty <= EPS) layers.shift()
  }
  if (butuh > EPS) {
    perkiraanQty += butuh
    keluarNilai += butuh * cadangan
  }

  // 5. Bagi nilai keluar proporsional qty; waste menampung sisa pembulatan.
  const keluarRp = Math.round(keluarNilai)
  const pakaiRp = keluarQty > EPS ? Math.round((keluarNilai * Math.max(p.pakai, 0)) / keluarQty) : 0
  const lainKeluarRp = keluarQty > EPS ? Math.round((keluarNilai * lainKeluar) / keluarQty) : 0
  const wasteRp = keluarRp - pakaiRp - lainKeluarRp

  const saldoAwalRp = Math.round(saldoAwalNilai)
  const masukRp = Math.round(masukNilai)
  const mutasiLainRp = Math.round(lainMasukNilai) - lainKeluarRp
  const stokSistemRp = saldoAwalRp + masukRp - pakaiRp - wasteRp + mutasiLainRp

  // 6. Harga sisa lapisan, dipakai menilai selisih opname.
  const sisaQty = layers.reduce((s, l) => s + l.qty, 0)
  const sisaNilai = layers.reduce((s, l) => s + l.qty * l.harga, 0)
  const hargaLapisanKecil = sisaQty > EPS ? sisaNilai / sisaQty : p.hargaCadangan

  let selisihRp = 0
  let stokFisikRp: number | null = null
  if (p.fisik !== null) {
    const stokSistemQty = p.saldoAwal + p.masuk - p.pakai - p.waste + p.mutasiLain
    selisihRp = Math.round((p.fisik - stokSistemQty) * (hargaLapisanKecil ?? 0))
    stokFisikRp = stokSistemRp + selisihRp
  }

  return {
    saldoAwalRp,
    masukRp,
    pakaiRp,
    wasteRp,
    mutasiLainRp,
    stokSistemRp,
    selisihRp,
    stokFisikRp,
    hargaLapisanKecil,
    perkiraanQty: Math.round(perkiraanQty * 10000) / 10000,
  }
}

/* Ringkasan laba rugi mitra dalam kalimat sehari-hari, urut dari uang masuk
 * sampai bagian mitra. Angka diambil apa adanya dari `summary` — tidak ada
 * yang dihitung ulang selain penjumlahan OPEX + waste untuk satu kalimat. */

interface RingkasanAngka {
  grossRevenue: number
  totalDeductions: number
  totalCogs: number
  totalOpex: number
  totalWaste: number
  managementFeeAmount?: number
  netProfit: number
  mitraShare: number
}

const rp = (n: number) => `Rp ${Math.round(Math.abs(n)).toLocaleString('id-ID')}`

export function kalimatAlurUang(s: RingkasanAngka, pctBagiHasil: number, konsolidasi: boolean): string[] {
  const k = [
    `Uang masuk dari penjualan: ${rp(s.grossRevenue)}`,
    `Dipakai untuk bahan baku (HPP): ${rp(s.totalCogs)}`,
    `Dipotong aplikasi & diskon: ${rp(s.totalDeductions)}`,
    `Biaya operasional & bahan terbuang: ${rp((s.totalOpex || 0) + (s.totalWaste || 0))}`,
  ]
  if ((s.managementFeeAmount || 0) > 0) k.push(`Fee manajemen pusat: ${rp(s.managementFeeAmount!)}`)

  if (s.netProfit === 0) {
    k.push('Periode ini impas (laba Rp 0), jadi belum ada bagi hasil')
  } else if (s.netProfit < 0) {
    k.push(`Periode ini belum untung (minus ${rp(s.netProfit)}), jadi belum ada bagi hasil`)
  } else if (konsolidasi) {
    k.push(`Sisa laba bersih ${rp(s.netProfit)} — total bagian mitra = ${rp(s.mitraShare)}`)
  } else {
    k.push(`Sisa laba bersih ${rp(s.netProfit)} — bagian Anda ${pctBagiHasil}% = ${rp(s.mitraShare)}`)
  }
  return k
}

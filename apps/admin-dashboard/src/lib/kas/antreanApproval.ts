// Antrean Hub Approval — port minimal dari app finance (layar /approval):
//   apps/finance/src/hooks/useHubApproval.ts  (7 sumber, sumber galat tidak dihitung nol)
//   apps/finance/src/lib/approval/hub.ts      (itemDari*: filter status, nominal, menungguSejak)
//   apps/finance/src/lib/officeVoucher.ts     (deserializeVoucherFromRow: status & nominal saja)
// Hanya angka (jenis, nominal, waktu tunggu) yang dibawa — nama, catatan, rekening tujuan,
// dan bukti tidak dibaca. Ubah bersamaan bila app finance berubah.

export type JenisApproval =
  | 'petty_cash'
  | 'pengeluaran_petty_cash'
  | 'kasbon'
  | 'po'
  | 'bayar_vendor'
  | 'dana_kantor'
  | 'retur_vendor'

export const URUTAN_JENIS_APPROVAL: JenisApproval[] = [
  'petty_cash',
  'pengeluaran_petty_cash',
  'kasbon',
  'po',
  'bayar_vendor',
  'dana_kantor',
  'retur_vendor',
]

/** = AMBANG_LAMA_JAM Hub Approval: lewat ini ditandai merah. */
export const AMBANG_LAMA_JAM = 24

export interface ItemApproval { jenis: JenisApproval; nominal: number; menungguSejak: string }
export interface AntreanApproval { items: ItemApproval[]; galat: JenisApproval[] }

const angka = (v: unknown) => Number(v) || 0

export const itemPettyCash = (r: { amount: unknown; created_at: string }): ItemApproval => ({
  jenis: 'petty_cash',
  nominal: angka(r.amount),
  menungguSejak: r.created_at,
})

export const itemPengeluaranPettyCash = (r: { amount: unknown; created_at: string }): ItemApproval => ({
  jenis: 'pengeluaran_petty_cash',
  nominal: angka(r.amount),
  menungguSejak: r.created_at,
})

export const itemPencairanKaryawan = (r: { amount: unknown; approved_at: string | null; created_at: string }): ItemApproval => ({
  jenis: 'kasbon',
  nominal: angka(r.amount),
  menungguSejak: r.approved_at ?? r.created_at,
})

export const itemPo = (r: {
  tanggal_po: string
  updated_at: string | null
  purchase_order_item?: { subtotal: unknown }[] | null
}): ItemApproval => ({
  jenis: 'po',
  nominal: (r.purchase_order_item ?? []).reduce((a, i) => a + Number(i.subtotal ?? 0), 0),
  menungguSejak: r.updated_at ?? r.tanggal_po,
})

/** po_payable_spv payment_status='pending'; nominal = total - kredit retur (min 0). */
export function itemBayarVendor(
  r: { id: string; payment_status: string; total: unknown; dibayar_kredit: unknown; tanggal_po: string },
  txCreatedAt?: string | null,
): ItemApproval | null {
  if (r.payment_status !== 'pending') return null
  const kredit = Number(r.dibayar_kredit) || 0
  return {
    jenis: 'bayar_vendor',
    nominal: Math.max(0, (Number(r.total) || 0) - kredit),
    menungguSejak: txCreatedAt ?? r.tanggal_po,
  }
}

/** Voucher dana kantor (expenses ber-[OFFICE_VCR]) yang menunggu verifikasi. */
export function itemDanaKantor(row: {
  description: string | null
  amount: unknown
  type: string | null
  created_at: string
}): ItemApproval | null {
  const desc = row.description || ''
  if (!desc.includes('[OFFICE_VCR]')) return null
  let parsed: Record<string, unknown>
  try {
    const jsonPart = desc.split('[OFFICE_VCR] ')[1]?.split(' | ')[0]
    if (!jsonPart) return null
    parsed = JSON.parse(jsonPart)
  } catch {
    return null
  }
  const status = (parsed.st as string) || (row.type === 'office_settled' || row.type === 'expense' ? 'verified' : 'draft_advance')
  if (status !== 'waiting_verification') return null
  const advance = Number(parsed.adv) || Number(row.amount)
  const realized = parsed.rel !== undefined ? Number(parsed.rel) : Number(row.amount)
  return {
    jenis: 'dana_kantor',
    nominal: Number(realized ?? advance) || 0,
    menungguSejak: row.created_at,
  }
}

export const itemReturVendor = (r: {
  diajukan_at: string
  retur_vendor_item?: { subtotal: unknown }[] | null
}): ItemApproval => ({
  jenis: 'retur_vendor',
  nominal: (r.retur_vendor_item ?? []).reduce((s, i) => s + (Number(i.subtotal) || 0), 0),
  menungguSejak: r.diajukan_at,
})

export function lewatAmbang(menungguSejak: string, now: Date, ambangJam: number = AMBANG_LAMA_JAM): boolean {
  const t = new Date(menungguSejak).getTime()
  if (!Number.isFinite(t)) return false
  return now.getTime() - t > ambangJam * 3_600_000
}

export interface RingkasJenis { jumlah: number; nominal: number; lewat_24_jam: number; menunggu_sejak_paling_lama: string | null }

export function ringkasAntrean(a: AntreanApproval, now: Date) {
  const per = Object.fromEntries(
    URUTAN_JENIS_APPROVAL.map((j) => [j, { jumlah: 0, nominal: 0, lewat_24_jam: 0, menunggu_sejak_paling_lama: null }]),
  ) as Record<JenisApproval, RingkasJenis>
  for (const i of a.items) {
    const r = per[i.jenis]
    r.jumlah += 1
    r.nominal += i.nominal
    if (lewatAmbang(i.menungguSejak, now)) r.lewat_24_jam += 1
    if (!r.menunggu_sejak_paling_lama || new Date(i.menungguSejak) < new Date(r.menunggu_sejak_paling_lama)) {
      r.menunggu_sejak_paling_lama = i.menungguSejak
    }
  }
  return per
}

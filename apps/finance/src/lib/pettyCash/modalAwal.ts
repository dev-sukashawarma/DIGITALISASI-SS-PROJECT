/**
 * Modal awal petty cash hanya untuk outlet baru: internal/mitra, aktif atau sedang
 * persiapan, dan belum pernah punya top-up selain yang ditolak. Sama dengan penjaga
 * di RPC `finance_kirim_modal_awal_petty_cash` (DB tetap yang memutuskan).
 */
export interface OutletModalAwal {
  id: string
  name: string
  type: string | null
  status: string | null
}

export function outletBisaModalAwal(
  outlets: OutletModalAwal[],
  topups: { outlet_id: string | null; status: string | null }[],
): OutletModalAwal[] {
  const sudahPunya = new Set(
    topups.filter((t) => t.outlet_id && t.status !== 'rejected').map((t) => t.outlet_id as string),
  )
  return outlets
    .filter(
      (o) =>
        (o.type === 'internal' || o.type === 'mitra') &&
        (o.status === 'active' || o.status === 'pending') &&
        !sudahPunya.has(o.id),
    )
    .sort((a, b) => a.name.localeCompare(b.name))
}

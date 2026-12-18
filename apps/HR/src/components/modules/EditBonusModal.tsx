'use client'

import { useState } from 'react'
import { Button } from '@suka/design-system'
import { X } from 'lucide-react'
import { formatRupiah } from '@/lib/format'
import type { PayrollRecord } from '@/lib/types'
import { getPayrollBreakdown } from '@/lib/payrollBreakdown'
import { nominalTermin } from '@/lib/payroll/terminPayroll'

const inputClass =
  'w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-semibold outline-none focus:border-suka-orange focus:ring-1 focus:ring-suka-orange bg-white text-suka-ink'

/**
 * Edit bonus slip yang GAJINYA sudah final (termin gaji tgl 1 terkunci, kasbon sudah dipotong).
 * Hanya lembur & sales bonus/reward yang bisa diubah — sampai HR menekan Finalisasi Bonus.
 */
export function EditBonusModal({
  record,
  onSubmit,
  submitting,
  onCancel,
}: {
  record: PayrollRecord
  onSubmit: (v: { id: string; overtime: number; salesBonus: number }) => void
  submitting?: boolean
  onCancel: () => void
}) {
  const awal = getPayrollBreakdown(record)
  const [overtime, setOvertime] = useState(awal.overtime)
  const [salesBonus, setSalesBonus] = useState(awal.salesBonus)

  const bonusBaru = Number(overtime) + Number(salesBonus)
  const lama = nominalTermin(record)
  const baru = nominalTermin({ ...record, bonus: bonusBaru })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit({ id: record.id, overtime: Number(overtime), salesBonus: Number(salesBonus) })
        }}
        className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-black text-suka-brown">Edit Bonus: {record.outlet_staff?.name}</h3>
            <p className="text-xs text-stone-500 mt-1">
              Gaji sudah final (termin tgl 1 {formatRupiah(lama.gaji)}). Yang bisa diubah hanya bonus yang cair tgl 3.
            </p>
          </div>
          <button type="button" onClick={onCancel} className="text-stone-400 hover:text-stone-700" aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <label className="block text-xs font-bold text-stone-700">
          Lembur / Overtime
          <input type="number" min={0} value={overtime} onChange={(e) => setOvertime(Number(e.target.value) || 0)}
            className={`${inputClass} mt-1`} />
        </label>
        <label className="block text-xs font-bold text-stone-700">
          Sales Bonus / Reward Absensi
          <input type="number" min={0} value={salesBonus} onChange={(e) => setSalesBonus(Number(e.target.value) || 0)}
            className={`${inputClass} mt-1`} />
        </label>

        <div className="rounded-2xl bg-stone-50 p-3 text-xs space-y-1">
          <div className="flex justify-between"><span>Bonus cair tgl 3</span>
            <span className="font-bold">{formatRupiah(lama.bonus)} → {formatRupiah(baru.bonus)}</span></div>
          <div className="flex justify-between"><span>Total THP</span>
            <span className="font-bold">{formatRupiah(lama.gaji + lama.bonus)} → {formatRupiah(baru.gaji + baru.bonus)}</span></div>
          {baru.bonus < bonusBaru && (
            <p className="text-amber-700 font-semibold pt-1">
              Potongan melebihi gaji — kekurangan {formatRupiah(bonusBaru - baru.bonus)} dipotong dari bonus.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel}>Batal</Button>
          <Button type="submit" disabled={submitting}>{submitting ? 'Menyimpan…' : 'Simpan Bonus'}</Button>
        </div>
      </form>
    </div>
  )
}

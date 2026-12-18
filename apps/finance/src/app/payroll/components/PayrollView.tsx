'use client'

import { lokasiGrup } from '@/lib/kas/grupKas'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Button, Spinner } from '@suka/design-system'
import { Banknote, Gift, Users, Wallet } from 'lucide-react'
import { useCashOverview } from '@/hooks/useCashData'
import {
  usePayrollSlips,
  usePayrollCairkan,
  usePayrollPencairan,
  type PayrollSlip,
} from '@/hooks/usePayrollDisbursement'
import { useFinanceRole } from '@/hooks/useFinanceRole'
import { rupiah } from '@/lib/format'
import { catatanBukanSs, slipSiapCairSs, statusTermin } from '@/lib/payroll/slipPerPt'
import {
  LABEL_TERMIN,
  nominalTermin,
  tanggalRencanaCair,
  type TerminPayroll,
} from '@/lib/payroll/terminPayroll'
import { StatCard, SectionCard } from '@/components/ui'
import type { CashLocation, CashBalance } from '@/lib/types'

const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']

const PAY_META: Record<string, { label: string; cls: string }> = {
  unpaid: { label: 'Belum cair', cls: 'bg-suka-gray-100 text-suka-gray-600' },
  pending: { label: 'Menunggu approval', cls: 'bg-amber-100 text-amber-700' },
  paid: { label: 'Dibayar', cls: 'bg-emerald-100 text-emerald-700' },
}

const BATCH_META: Record<string, { label: string; cls: string }> = {
  diajukan: { label: 'Menunggu approval', cls: 'bg-amber-100 text-amber-700' },
  dibayar: { label: 'Dibayar', cls: 'bg-emerald-100 text-emerald-700' },
  batal: { label: 'Ditolak / batal', cls: 'bg-red-100 text-red-700' },
}

/** Peran yang lolos `kas_pencatat_ok()` di DB. */
const PERAN_PENCATAT = ['owner', 'admin', 'admin_finance']

function tanggalPendek(d: Date) {
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

function BadgeStatus({ status }: { status: string }) {
  const meta = PAY_META[status] ?? PAY_META.unpaid
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${meta.cls}`}>{meta.label}</span>
}

export function PayrollView({
  initialLocations,
  initialBalances,
  initialSlips,
  currentMonth,
  currentYear,
}: {
  initialLocations?: CashLocation[];
  initialBalances?: CashBalance[];
  initialSlips?: PayrollSlip[];
  currentMonth: number;
  currentYear: number;
}) {
  const [month, setMonth] = useState(currentMonth)
  const [year, setYear] = useState(currentYear)
  const [termin, setTermin] = useState<TerminPayroll>('gaji')
  const [location, setLocation] = useState('')
  const [catatan, setCatatan] = useState('')
  /** null = semua slip siap cair; Set = hanya yang dicentang (mis. karyawan beda bank menyusul). */
  const [pilihan, setPilihan] = useState<Set<string> | null>(null)

  const { locations } = useCashOverview(initialLocations, initialBalances)
  // Gaji dibayar dari Rekening Utama (bank) — keputusan 17 Des 2026; sebelumnya Rekening Bahan Baku.
  const bankLocations = lokasiGrup(locations, 'utama', 'bank')

  const isInitialPeriod = month === currentMonth && year === currentYear
  const { data: slips = [], isLoading } = usePayrollSlips(month, year, isInitialPeriod ? initialSlips : undefined)
  const { data: batches = [] } = usePayrollPencairan(month, year)

  const cairkan = usePayrollCairkan()
  const { role } = useFinanceRole()
  const bolehCairkan = !!role && PERAN_PENCATAT.includes(role)

  // Ganti periode/termin → kembali ke "semua slip".
  useEffect(() => { setPilihan(null) }, [month, year, termin])

  const siap = useMemo(() => slipSiapCairSs(slips, termin), [slips, termin])
  const siapIds = useMemo(() => new Set(siap.map((s) => s.id)), [siap])
  const dipilih = pilihan ? siap.filter((s) => pilihan.has(s.id)) : siap
  const totalDipilih = dipilih.reduce((a, s) => a + nominalTermin(s)[termin], 0)

  const totalGaji = slips.reduce((a, s) => a + nominalTermin(s).gaji, 0)
  const totalBonus = slips.reduce((a, s) => a + nominalTermin(s).bonus, 0)
  const bonusBelumFinal = slips.filter((s) => s.bonus_status !== 'final').length
  const rencana = tanggalRencanaCair(month, year, termin)

  const togglePilih = (id: string) => {
    const next = new Set(pilihan ?? siapIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPilihan(next.size === siapIds.size ? null : next)
  }

  const handleCairkan = () => {
    if (!location) { toast.error('Pilih rekening sumber dana'); return }
    if (dipilih.length === 0) { toast.error(`Tidak ada slip ${termin} yang siap dicairkan`); return }
    const lbl = termin === 'gaji' ? 'gaji' : 'bonus'
    if (!confirm(
      `Catat pencairan ${lbl} ${MONTHS[month - 1]} ${year}: ${dipilih.length} karyawan, total ${rupiah(totalDipilih)}?\n\n` +
      `Sistem membuat SATU transaksi kas (= satu debit payroll bank) yang menunggu approval.`,
    )) return
    cairkan.mutate(
      { month, year, termin, location, slipIds: pilihan ? dipilih.map((s) => s.id) : undefined, catatan },
      {
        onSuccess: (h) => {
          setCatatan('')
          setPilihan(null)
          toast.success(
            h.jumlah_slip > 0
              ? `Batch ${lbl} ${rupiah(h.total)} (${h.jumlah_slip} karyawan) diajukan. Setujui di menu Transaksi setelah payroll bank terkirim.`
              : `${h.nol} slip bernominal 0 ditandai tuntas.`,
          )
        },
        onError: (e: unknown) => toast.error((e as Error).message),
      },
    )
  }

  return (
    <div className="space-y-8 font-sans">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-suka-orange font-bold uppercase tracking-wider text-sm mb-1">Pembayaran</p>
          <h1 className="font-display text-4xl md:text-5xl text-suka-brown tracking-wide">Pencairan Gaji</h1>
          <p className="text-suka-ink/60 mt-2 font-medium">
            Gaji dicairkan tanggal 1, bonus tanggal 3 bulan berikutnya. Transfer dilakukan lewat payroll bank;
            di sini dicatat satu transaksi kas per batch.
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="space-y-4 rounded-2xl border border-suka-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-semibold text-suka-gray-600">
            Periode slip
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))}
              className="mt-1 block rounded-xl border border-suka-gray-200 px-3 py-2 outline-none focus:border-suka-orange">
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-suka-gray-600">
            Tahun
            <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))}
              className="mt-1 block w-24 rounded-xl border border-suka-gray-200 px-3 py-2 outline-none focus:border-suka-orange" />
          </label>
          <div className="text-sm font-semibold text-suka-gray-600">
            Termin
            <div className="mt-1 flex rounded-xl border border-suka-gray-200 p-1">
              {(['gaji', 'bonus'] as TerminPayroll[]).map((t) => (
                <button key={t} type="button" onClick={() => setTermin(t)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-bold transition-colors ${
                    termin === t ? 'bg-suka-orange text-white' : 'text-suka-gray-600 hover:bg-suka-gray-100'
                  }`}>
                  {LABEL_TERMIN[t]}
                </button>
              ))}
            </div>
          </div>
          <label className="text-sm font-semibold text-suka-gray-600">
            Sumber dana (bank)
            <select value={location} onChange={(e) => setLocation(e.target.value)}
              className="mt-1 block min-w-48 rounded-xl border border-suka-gray-200 px-3 py-2 outline-none focus:border-suka-orange">
              <option value="">— pilih rekening —</option>
              {bankLocations.map((l) => <option key={l.id} value={l.id}>{l.label} · {rupiah(l.saldo)}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-suka-gray-600 grow">
            Catatan (opsional)
            <input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. susulan beda bank"
              className="mt-1 block w-full min-w-40 rounded-xl border border-suka-gray-200 px-3 py-2 outline-none focus:border-suka-orange" />
          </label>
          {bolehCairkan && (
            <Button onClick={handleCairkan} disabled={cairkan.isPending || dipilih.length === 0}
              className="flex items-center gap-2">
              {cairkan.isPending ? <Spinner size={16} /> : <>Cairkan {termin} {dipilih.length > 0 ? `(${dipilih.length})` : ''}</>}
            </Button>
          )}
        </div>
        <p className="text-xs text-suka-gray-500">
          Jadwal {termin}: <b>{tanggalPendek(rencana)}</b>.
          {termin === 'bonus' && bonusBelumFinal > 0 && (
            <span className="ml-1 font-semibold text-amber-600">
              {bonusBelumFinal} slip bonusnya belum difinalisasi HR — belum bisa dicairkan.
            </span>
          )}
          {pilihan && <span className="ml-1 font-semibold text-suka-brown">Hanya {dipilih.length} slip dicentang yang ikut batch.</span>}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Termin Gaji (tgl 1)" value={rupiah(totalGaji)} icon={<Wallet size={22} />} tone="blue" />
        <StatCard label="Termin Bonus (tgl 3)" value={rupiah(totalBonus)} icon={<Gift size={22} />} tone="green"
          hint={bonusBelumFinal > 0 ? `${bonusBelumFinal} slip bonus belum final` : undefined} />
        <StatCard label={`Siap cair — ${termin}`} value={rupiah(totalDipilih)} icon={<Banknote size={22} />} tone="orange"
          hint={`${dipilih.length} slip`} />
        <StatCard label="Jumlah Karyawan" value={slips.length} icon={<Users size={22} />} tone="default" />
      </div>

      <SectionCard title={`Slip Gaji — ${MONTHS[month - 1]} ${year}`}>
        {isLoading && (!isInitialPeriod || !initialSlips) ? (
          <div className="flex justify-center py-8"><Spinner size={28} /></div>
        ) : slips.length === 0 ? (
          <p className="py-6 text-center text-suka-gray-400">
            Tidak ada slip yang gajinya sudah <b>final</b> untuk periode ini. Slip dibuat &amp; difinalisasi di app HR (menu Payroll).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-suka-gray-500">
                  <th className="py-2 w-8" />
                  <th className="py-2">Nama</th>
                  <th className="py-2">PT</th>
                  <th className="py-2">Rekening Tujuan</th>
                  <th className="py-2 text-right">Gaji (tgl 1)</th>
                  <th className="py-2">Status Gaji</th>
                  <th className="py-2 text-right">Bonus (tgl 3)</th>
                  <th className="py-2">Status Bonus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-suka-gray-100">
                {slips.map((s) => {
                  const fin = s.outlet_staff?.staff_financials
                  const bukanSs = catatanBukanSs(s)
                  const n = nominalTermin(s)
                  const bisaDipilih = siapIds.has(s.id)
                  return (
                    <tr key={s.id} className={bukanSs ? 'opacity-60' : undefined}>
                      <td className="py-3">
                        {bisaDipilih && bolehCairkan && (
                          <input type="checkbox" aria-label={`Ikutkan ${s.outlet_staff?.name ?? 'slip'}`}
                            checked={pilihan ? pilihan.has(s.id) : true} onChange={() => togglePilih(s.id)} />
                        )}
                      </td>
                      <td className="py-3">
                        <p className="font-semibold text-suka-ink">{s.outlet_staff?.name ?? '—'}</p>
                        <p className="text-xs text-suka-gray-400">{s.outlet_staff?.role}</p>
                      </td>
                      <td className="py-3">
                        <span className="rounded-full bg-suka-cream px-2.5 py-1 text-xs font-bold text-suka-brown">
                          {s.entitas?.kode ?? 'SPB'}
                        </span>
                      </td>
                      <td className="py-3 text-suka-gray-500">
                        {fin?.bank_name ? `${fin.bank_name} · ${fin.bank_account_number ?? '-'}` : <span className="text-amber-600">rekening belum diisi</span>}
                      </td>
                      <td className="py-3 text-right font-bold text-suka-ink">{rupiah(n.gaji)}</td>
                      <td className="py-3">
                        {bukanSs
                          ? <span className="text-xs font-semibold text-suka-gray-500">{bukanSs}</span>
                          : <BadgeStatus status={statusTermin(s, 'gaji')} />}
                      </td>
                      <td className="py-3 text-right font-bold text-suka-ink">{rupiah(n.bonus)}</td>
                      <td className="py-3">
                        {bukanSs ? null : s.bonus_status !== 'final' ? (
                          <span className="whitespace-nowrap rounded-full bg-sky-100 px-2.5 py-1 text-xs font-bold text-sky-700">Bonus belum final</span>
                        ) : (
                          <BadgeStatus status={statusTermin(s, 'bonus')} />
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Batch Pencairan">
        {batches.length === 0 ? (
          <p className="py-6 text-center text-suka-gray-400">Belum ada batch pencairan untuk periode ini.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-suka-gray-500">
                  <th className="py-2">Dibuat</th>
                  <th className="py-2">Termin</th>
                  <th className="py-2">Rekening</th>
                  <th className="py-2 text-right">Karyawan</th>
                  <th className="py-2 text-right">Total</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-suka-gray-100">
                {batches.map((b) => {
                  const meta = BATCH_META[b.status] ?? BATCH_META.diajukan
                  return (
                    <tr key={b.id}>
                      <td className="py-3 text-suka-gray-500">{tanggalPendek(new Date(b.created_at))}</td>
                      <td className="py-3 font-semibold text-suka-ink">{LABEL_TERMIN[b.termin]}</td>
                      <td className="py-3 text-suka-gray-500">{b.cash_location?.label ?? '—'}</td>
                      <td className="py-3 text-right">{b.jumlah_slip}</td>
                      <td className="py-3 text-right font-bold text-suka-ink">{rupiah(Number(b.total))}</td>
                      <td className="py-3">
                        <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${meta.cls}`}>{meta.label}</span>
                      </td>
                      <td className="py-3 text-suka-gray-500">{b.catatan ?? '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  )
}

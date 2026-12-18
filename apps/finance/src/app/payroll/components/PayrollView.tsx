'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Button, Spinner } from '@suka/design-system'
import { AlertTriangle, ArrowUpRight, CalendarClock, CheckCircle2, ChevronDown, Clock, Download, Gift, Lock, Search, Wallet, X } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { eksporPencairanExcel, KOLOM_KOMPONEN_SLIP, type KomponenSlip } from '@/lib/payroll/eksporPencairan'
import { lokasiGrup } from '@/lib/kas/grupKas'
import { useCashOverview } from '@/hooks/useCashData'
import {
  usePayrollSlips,
  usePayrollCairkan,
  useBatalkanPencairan,
  usePayrollPencairan,
  usePayrollDraftSlips,
  type PayrollSlip,
} from '@/hooks/usePayrollDisbursement'
import { useFinanceRole } from '@/hooks/useFinanceRole'
import { rupiah } from '@/lib/format'
import { catatanBukanSs, dibayarRekeningSs } from '@/lib/payroll/slipPerPt'
import { nominalTermin, tanggalRencanaCair, type TerminPayroll } from '@/lib/payroll/terminPayroll'
import {
  bankSlip,
  cocokCari,
  kelompokBank,
  rekeningKosong,
  ringkasTermin,
  statusBaris,
  urutkanSlip,
  type StatusBaris,
} from '@/lib/payroll/tampilanPencairan'
import type { CashLocation, CashBalance } from '@/lib/types'

const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']

/** Peran yang lolos `kas_pencatat_ok()` di DB. */
const PERAN_PENCATAT = ['owner', 'admin', 'admin_finance']

const INFO_TERMIN: Record<TerminPayroll, { judul: string; isi: string; ikon: typeof Wallet }> = {
  gaji: { judul: 'Termin Gaji', isi: 'Gapok + tunjangan − potongan', ikon: Wallet },
  bonus: { judul: 'Termin Bonus', isi: 'Bonus penjualan + reward + lembur', ikon: Gift },
}

const STATUS: Record<StatusBaris, { label: string; titik: string; teks: string; bar: string }> = {
  siap: { label: 'Siap dicatat', titik: 'bg-suka-orange', teks: 'text-suka-orange', bar: 'bg-suka-orange/35' },
  tertahan: { label: 'Bonus belum final', titik: 'bg-sky-500', teks: 'text-sky-700', bar: 'bg-sky-300' },
  diajukan: { label: 'Diajukan (lama)', titik: 'bg-amber-500', teks: 'text-amber-700', bar: 'bg-amber-400' },
  dibayar: { label: 'Dibayar', titik: 'bg-emerald-500', teks: 'text-emerald-700', bar: 'bg-emerald-500' },
  bukan_ss: { label: 'PT lain', titik: 'bg-suka-gray-300', teks: 'text-suka-gray-500', bar: 'bg-suka-gray-200' },
}
const URUT_STATUS: StatusBaris[] = ['dibayar', 'diajukan', 'siap', 'tertahan']

const BATCH_META: Record<string, { label: string; cls: string }> = {
  diajukan: { label: 'Diajukan (lama)', cls: 'bg-amber-100 text-amber-800' },
  dibayar: { label: 'Dibayar', cls: 'bg-emerald-100 text-emerald-800' },
  batal: { label: 'Dibatalkan', cls: 'bg-red-100 text-red-700' },
}

const tglPendek = (d: Date) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const tglPanjang = (d: Date) => d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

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
  // Termin awal: gaji, kecuali gaji sudah beres semua dan bonus masih ada pekerjaan.
  const [termin, setTermin] = useState<TerminPayroll>(() => {
    const s = (initialSlips ?? []) as PayrollSlip[]
    const g = ringkasTermin(s, 'gaji').jumlah
    const b = ringkasTermin(s, 'bonus').jumlah
    return g.siap === 0 && (b.siap > 0 || b.tertahan > 0) ? 'bonus' : 'gaji'
  })
  const [cari, setCari] = useState('')
  const [filter, setFilter] = useState<StatusBaris | 'semua'>('semua')
  /** Slip yang dikeluarkan dari batch, disimpan per periode+termin agar tidak hilang saat berpindah. */
  const [kecuali, setKecuali] = useState<Record<string, string[]>>({})
  const [konfirmasi, setKonfirmasi] = useState(false)
  const [catatan, setCatatan] = useState('')
  /** Tabel per karyawan dilipat secara bawaan — halaman fokus ke total transfer. */
  const [rincianBuka, setRincianBuka] = useState(false)
  const [mengekspor, setMengekspor] = useState(false)

  const cairkan = usePayrollCairkan()
  const batalkan = useBatalkanPencairan()
  const [batal, setBatal] = useState<{ id: string; label: string; alasan: string } | null>(null)
  const sedangSimpan = cairkan.isPending
  const { locations } = useCashOverview(initialLocations, initialBalances)
  // Gaji dibayar dari Rekening Utama (bank) — keputusan 17 Des 2026.
  const bankLocations = lokasiGrup(locations, 'utama', 'bank')
  // Sumber dana gaji & bonus SELALU Rekening Utama (bank) — keputusan owner 18 Des 2026; DB ikut menegakkan.
  const rek = bankLocations[0]
  // Esc menutup modal konfirmasi (kecuali saat sedang menyimpan).
  useEffect(() => {
    if (!konfirmasi) return
    const tutup = (e: KeyboardEvent) => { if (e.key === 'Escape' && !sedangSimpan) setKonfirmasi(false) }
    window.addEventListener('keydown', tutup)
    return () => window.removeEventListener('keydown', tutup)
  }, [konfirmasi, sedangSimpan])

  const isInitialPeriod = month === currentMonth && year === currentYear
  const { data: slips = [], isLoading } = usePayrollSlips(month, year, isInitialPeriod ? initialSlips : undefined)
  const { data: batches = [] } = usePayrollPencairan(month, year)
  const { data: slipDraft = [] } = usePayrollDraftSlips(month, year)
  // Perkiraan dana: slip SPB yang gajinya masih draft di HR (tidak masuk total transfer).
  const perkiraanDraft = useMemo(() => {
    const ss = slipDraft.filter((s) => dibayarRekeningSs(s))
    return {
      jumlah: ss.length,
      gaji: ss.reduce((a, s) => a + nominalTermin(s).gaji, 0),
      bonus: ss.reduce((a, s) => a + nominalTermin(s).bonus, 0),
      tanpaRek: ss.filter(rekeningKosong).length,
    }
  }, [slipDraft])
  const { role } = useFinanceRole()
  const bolehCatat = !!role && PERAN_PENCATAT.includes(role)

  const kunci = `${year}-${month}-${termin}`
  useEffect(() => { setFilter('semua') }, [kunci])
  const dikecualikan = useMemo(() => new Set(kecuali[kunci] ?? []), [kecuali, kunci])
  const setDikecualikan = (ids: Set<string>) => setKecuali((k) => ({ ...k, [kunci]: [...ids] }))

  const ringkas = useMemo(() => ({ gaji: ringkasTermin(slips, 'gaji'), bonus: ringkasTermin(slips, 'bonus') }), [slips])
  const siap = useMemo(() => slips.filter((s) => statusBaris(s, termin) === 'siap'), [slips, termin])
  // Rekening kosong tidak bisa dikirim lewat payroll bank → selalu di luar batch.
  const siapTanpaRek = siap.filter(rekeningKosong)
  const bisaDipilih = siap.filter((s) => !rekeningKosong(s))
  const dipilih = bisaDipilih.filter((s) => !dikecualikan.has(s.id))
  const totalDipilih = dipilih.reduce((a, s) => a + nominalTermin(s)[termin], 0)
  const bankDipilih = kelompokBank(dipilih)
  const totalPerBank = bankDipilih.map(({ bank, jumlah }) => ({
    bank,
    jumlah,
    total: dipilih.filter((s) => bankSlip(s) === bank).reduce((a, s) => a + nominalTermin(s)[termin], 0),
  }))
  const tidakIkut = siap.filter((s) => !dipilih.includes(s))
  const totalTidakIkut = tidakIkut.reduce((a, s) => a + nominalTermin(s)[termin], 0)
  const bankUtama = kelompokBank(bisaDipilih)[0]?.bank ?? null
  const lainBank = bisaDipilih.filter((s) => bankSlip(s) !== bankUtama)

  const tampil = useMemo(
    () => urutkanSlip(slips, termin).filter((s) => cocokCari(s, cari) && (filter === 'semua' || statusBaris(s, termin) === filter)),
    [slips, termin, cari, filter],
  )
  const tampilBisaDipilih = tampil.filter((s) => bisaDipilih.includes(s))
  const semuaTampilTercentang = tampilBisaDipilih.length > 0 && tampilBisaDipilih.every((s) => !dikecualikan.has(s.id))

  const rencana = tanggalRencanaCair(month, year, termin)
  // Batch langsung dibayar (keputusan 18 Des 2026), jadi saldo tercatat sudah memuat batch sebelumnya.
  const saldoTersedia = rek ? rek.saldo : 0
  // Saldo boleh minus (keputusan owner): yang penting transaksinya tercatat. Hanya diperingatkan.
  const saldoMinus = !!rek && totalDipilih > saldoTersedia
  const alasanNonaktif =
    !bolehCatat ? 'Hanya owner, admin, atau admin finance yang bisa mencatat pencairan.'
    : sedangSimpan ? 'Sedang menyimpan…'
    : siap.length === 0 ? (termin === 'bonus' && ringkas.bonus.jumlah.tertahan > 0
        ? `${ringkas.bonus.jumlah.tertahan} bonus belum difinalisasi HR.`
        : 'Tidak ada slip yang siap dicatat untuk termin ini.')
    : dipilih.length === 0 ? 'Belum ada karyawan yang dicentang.'
    : !rek ? 'Rekening Utama (bank) belum terdaftar/aktif di Kelola rekening.'
    : null

  const toggle = (id: string) => {
    const n = new Set(dikecualikan)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    setDikecualikan(n)
  }
  const toggleSemuaTampil = () => {
    const n = new Set(dikecualikan)
    for (const s of tampilBisaDipilih) {
      if (semuaTampilTercentang) n.add(s.id)
      else n.delete(s.id)
    }
    setDikecualikan(n)
  }

  const kirim = () => {
    if (alasanNonaktif || !rek) return
    cairkan.mutate(
      {
        month, year, termin, location: rek.id, catatan,
        // Selalu daftar eksplisit: yang dicatat = persis yang dikonfirmasi di modal.
        slipIds: dipilih.map((s) => s.id),
      },
      {
        onSuccess: (h) => {
          setKonfirmasi(false)
          setCatatan('')
          setDikecualikan(new Set())
          toast.success(
            h.jumlah_slip > 0
              ? `Batch ${INFO_TERMIN[termin].judul.toLowerCase()} ${rupiah(h.total)} (${h.jumlah_slip} orang) tercatat sebagai DIBAYAR — saldo ${rek.label} sudah berkurang.`
              : `${h.nol} slip bernominal Rp 0 ditandai tuntas.`,
            { duration: 8000 },
          )
        },
        onError: (e: unknown) => toast.error((e as Error).message),
      },
    )
  }

  const ekspor = async () => {
    setMengekspor(true)
    try {
      const ids = [...slips, ...slipDraft].map((s) => s.id)
      const komponen: KomponenSlip[] = []
      // Potong per 200 id agar URL PostgREST tidak kepanjangan.
      for (let i = 0; i < ids.length; i += 200) {
        const { data, error } = await createClient()
          .from('payroll_records')
          .select(KOLOM_KOMPONEN_SLIP)
          .in('id', ids.slice(i, i + 200))
        if (error) throw error
        komponen.push(...((data ?? []) as unknown as KomponenSlip[]))
      }
      await eksporPencairanExcel({ month, year, termin, slips: [...slips, ...slipDraft], dipilihIds: new Set(dipilih.map((s) => s.id)), komponen })
    } catch (e) {
      toast.error(`Gagal ekspor Excel: ${(e as Error).message}`)
    } finally {
      setMengekspor(false)
    }
  }

  const hasilCari = useMemo(() => slips.filter((s) => cocokCari(s, cari)), [slips, cari])
  const nTampilStatus = (st: StatusBaris) => hasilCari.filter((s) => statusBaris(s, termin) === st).length

  return (
    <div className={`space-y-6 font-sans ${rincianBuka ? 'pb-28' : 'pb-8'}`}>
      {/* Header + periode */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-1 text-sm font-bold uppercase tracking-wider text-suka-orange">Pembayaran</p>
          <h1 className="font-display text-4xl tracking-wide text-suka-brown">Pencairan Gaji</h1>
          <p className="mt-1 text-sm font-medium text-suka-ink/60">
            Transfer lewat payroll bank, lalu catat di sini: satu batch = satu transaksi kas.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-suka-gray-500">
            Periode slip
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))}
              className="mt-1 block rounded-xl border border-suka-gray-200 bg-white px-3 py-2 text-sm font-semibold normal-case tracking-normal text-suka-ink outline-none focus:border-suka-orange">
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </label>
          <select aria-label="Tahun" value={year} onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-suka-gray-200 bg-white px-3 py-2 text-sm font-semibold text-suka-ink outline-none focus:border-suka-orange">
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* Kartu termin = pemilih termin */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" role="radiogroup" aria-label="Termin pencairan">
        {(['gaji', 'bonus'] as TerminPayroll[]).map((t) => {
          const r = ringkas[t]
          const aktif = termin === t
          const Ikon = INFO_TERMIN[t].ikon
          const n = r.jumlah
          const totalOrang = n.siap + n.tertahan + n.diajukan + n.dibayar
          const selesai = totalOrang > 0 && n.dibayar === totalOrang
          return (
            <button key={t} type="button" role="radio" aria-checked={aktif} onClick={() => setTermin(t)}
              className={`group rounded-2xl border bg-white p-5 text-left shadow-sm transition-all ${
                aktif ? 'border-suka-orange ring-2 ring-suka-orange/30' : 'border-suka-gray-200 hover:border-suka-orange/50'
              }`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={`rounded-xl p-2.5 ${aktif ? 'bg-suka-orange text-white' : 'bg-suka-cream text-suka-brown'}`}>
                    <Ikon size={20} />
                  </span>
                  <div>
                    <p className="font-bold text-suka-ink">{INFO_TERMIN[t].judul}</p>
                    <p className="flex items-center gap-1 text-xs text-suka-gray-500">
                      <CalendarClock size={12} /> Cair {tglPendek(tanggalRencanaCair(month, year, t))} · {INFO_TERMIN[t].isi}
                    </p>
                  </div>
                </div>
                <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${
                  selesai ? 'bg-emerald-100 text-emerald-800'
                  : n.siap > 0 ? 'bg-suka-orange/15 text-suka-orange'
                  : n.tertahan > 0 ? 'bg-sky-100 text-sky-800'
                  : 'bg-suka-gray-100 text-suka-gray-600'
                }`}>
                  {selesai ? 'Selesai' : n.siap > 0 ? `${n.siap} siap dicatat` : n.tertahan > 0 ? 'Menunggu HR' : totalOrang === 0 ? 'Belum ada slip' : 'Diajukan'}
                </span>
              </div>
              <p className="mt-4 text-xs font-semibold text-suka-gray-500">Total termin (rekening SS)</p>
              <p className="font-display text-3xl tabular-nums text-suka-brown">{rupiah(r.total)}</p>
              {n.dibayar > 0 && n.dibayar < totalOrang && (
                <p className="text-xs text-suka-gray-500">Sisa belum dibayar <b className="tabular-nums text-suka-ink">{rupiah(r.total - r.nominal.dibayar)}</b></p>
              )}
              <HrRingkas slips={slips} termin={t} />
              {totalOrang > 0 && (
                <>
                  <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-suka-gray-100" aria-hidden>
                    {URUT_STATUS.map((st) => n[st] > 0 && (
                      <div key={st} className={STATUS[st].bar} style={{ width: `${(n[st] / totalOrang) * 100}%` }} />
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-suka-gray-600">
                    {URUT_STATUS.filter((st) => n[st] > 0).map((st) => (
                      <span key={st} className="flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${STATUS[st].titik}`} />
                        {STATUS[st].label} <b className="tabular-nums text-suka-ink">{n[st]}</b>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </button>
          )
        })}
      </div>

      {/* Yang harus ditransfer — inti halaman */}
      <section className="rounded-2xl border border-suka-gray-200 bg-white p-5 shadow-sm" aria-labelledby="judul-transfer">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p id="judul-transfer" className="text-xs font-bold uppercase tracking-wider text-suka-gray-500">
              Yang harus ditransfer · {INFO_TERMIN[termin].judul} · cair {tglPanjang(rencana)}
            </p>
            <p className="font-display text-5xl tabular-nums text-suka-brown">{rupiah(totalDipilih)}</p>
            <p className="mt-1 text-sm font-semibold text-suka-gray-600">
              {dipilih.length} orang · dari {rek ? rek.label : 'Rekening Utama'}
            </p>
            {alasanNonaktif && bolehCatat && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-suka-gray-500">
                <AlertTriangle size={12} /> {alasanNonaktif}
              </p>
            )}
            {!alasanNonaktif && saldoMinus && rek && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                <AlertTriangle size={12} /> Saldo tercatat {rek.label} akan minus {rupiah(totalDipilih - saldoTersedia)} — tetap bisa dicatat.
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="ghost" onClick={ekspor} disabled={mengekspor || slips.length + slipDraft.length === 0}
              className="flex items-center gap-2 border border-suka-gray-200 px-4 py-3">
              {mengekspor ? <Spinner size={16} /> : <Download size={16} />} Export Excel
            </Button>
            <Button onClick={() => setKonfirmasi(true)} disabled={!!alasanNonaktif} className="whitespace-nowrap px-5 py-3"
              title={alasanNonaktif ?? undefined}>
              {!bolehCatat && <Lock size={14} className="mr-1 inline" />}Catat sudah ditransfer
            </Button>
          </div>
        </div>

        {(totalPerBank.length > 0 || tidakIkut.length > 0) && (
          <dl className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {totalPerBank.map((b) => (
              <div key={b.bank ?? '-'} className="rounded-xl bg-suka-cream/50 px-4 py-3">
                <dt className="text-xs font-bold text-suka-gray-500">{b.bank} · {b.jumlah} orang</dt>
                <dd className="font-bold tabular-nums text-suka-ink">{rupiah(b.total)}</dd>
              </div>
            ))}
            {tidakIkut.length > 0 && (
              <div className="rounded-xl bg-amber-50 px-4 py-3">
                <dt className="text-xs font-bold text-amber-800">
                  Tidak ikut · {tidakIkut.length} orang{siapTanpaRek.length > 0 ? ` (${siapTanpaRek.length} tanpa rekening)` : ''}
                </dt>
                <dd className="font-bold tabular-nums text-amber-900">{rupiah(totalTidakIkut)}</dd>
              </div>
            )}
          </dl>
        )}
        {termin === 'bonus' && ringkas.bonus.jumlah.tertahan > 0 && (
          <p className="mt-3 text-xs font-semibold text-sky-700">
            {ringkas.bonus.jumlah.tertahan} bonus masih draft di HR ({rupiah(ringkas.bonus.nominal.tertahan)}) — belum masuk total ini.
          </p>
        )}
        {perkiraanDraft.jumlah > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-dashed border-sky-300 bg-sky-50/60 px-4 py-2.5 text-xs text-sky-900">
            <span className="flex items-center gap-1.5 font-bold"><Clock size={13} aria-hidden /> Perkiraan · gaji masih draft di HR</span>
            <span>{perkiraanDraft.jumlah} slip</span>
            <span>Gaji tgl 1 <b className="tabular-nums">{rupiah(perkiraanDraft.gaji)}</b></span>
            <span>Bonus tgl 3 <b className="tabular-nums">{rupiah(perkiraanDraft.bonus)}</b></span>
            {perkiraanDraft.tanpaRek > 0 && <span className="font-semibold text-amber-800">{perkiraanDraft.tanpaRek} belum punya rekening</span>}
            <span className="text-sky-700/80">Belum masuk total di atas &amp; bisa berubah sampai HR finalisasi.</span>
          </div>
        )}
      </section>

      {/* Batch periode ini */}
      {batches.length > 0 && (
        <div className="rounded-2xl border border-suka-gray-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-suka-gray-500">Batch tercatat — {MONTHS[month - 1]} {year}</h2>
            <Link href="/mutasi" className="flex items-center gap-1 text-xs font-bold text-suka-orange hover:underline">
              Lihat di Rekening &amp; Mutasi <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {batches.map((b) => {
              const meta = BATCH_META[b.status] ?? BATCH_META.diajukan
              return (
                <div key={b.id} className="min-w-56 rounded-xl border border-suka-gray-100 bg-suka-cream/40 px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-suka-ink">{INFO_TERMIN[b.termin].judul}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${meta.cls}`}>{meta.label}</span>
                  </div>
                  <p className="font-bold tabular-nums text-suka-brown">{rupiah(Number(b.total))}</p>
                  <p className="text-xs text-suka-gray-500">
                    {b.jumlah_slip} orang · {tglPendek(new Date(b.created_at))}{b.catatan ? ` · ${b.catatan}` : ''}
                  </p>
                  {bolehCatat && b.status !== 'batal' && (
                    <button type="button" className="mt-1 text-xs font-bold text-red-600 hover:underline"
                      onClick={() => setBatal({ id: b.id, label: `${INFO_TERMIN[b.termin].judul} ${rupiah(Number(b.total))}`, alasan: '' })}>
                      Batalkan batch (salah catat)
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Tabel slip — dilipat secara bawaan */}
      <section className="rounded-2xl border border-suka-gray-200 bg-white shadow-sm">
        <button type="button" onClick={() => setRincianBuka((v) => !v)} aria-expanded={rincianBuka}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
          <span>
            <span className="font-bold text-suka-ink">Rincian per karyawan</span>
            <span className="ml-2 text-xs text-suka-gray-500">
              {slips.length} slip · atur siapa yang ikut transfer{siapTanpaRek.length > 0 ? ` · ${siapTanpaRek.length} tanpa rekening` : ''}
            </span>
          </span>
          <ChevronDown size={18} className={`text-suka-gray-400 transition-transform ${rincianBuka ? 'rotate-180' : ''}`} />
        </button>
        {rincianBuka && (<>
        <div className="space-y-3 border-y border-suka-gray-100 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-60 flex-1">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-suka-gray-400" />
              <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama, jabatan, bank, no. rekening…"
                className="w-full rounded-xl border border-suka-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-suka-orange" />
            </div>
            <div className="flex flex-wrap gap-1 rounded-xl bg-suka-gray-100 p-1 text-xs font-bold">
              {(['semua', 'siap', 'tertahan', 'diajukan', 'dibayar', 'bukan_ss'] as const)
                .filter((f) => f === 'semua' || f === filter || nTampilStatus(f) > 0)
                .map((f) => (
                  <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                    className={`rounded-lg px-2.5 py-1.5 transition-colors ${filter === f ? 'bg-white text-suka-ink shadow-sm' : 'text-suka-gray-500 hover:text-suka-ink'}`}>
                    {f === 'semua' ? `Semua ${hasilCari.length}` : `${STATUS[f].label} ${nTampilStatus(f)}`}
                  </button>
                ))}
            </div>
          </div>

          {/* Bantuan pemilihan: beda bank & rekening kosong */}
          {bolehCatat && bisaDipilih.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-suka-gray-500">Ikut batch:</span>
              {kelompokBank(bisaDipilih).map(({ bank, jumlah }) => {
                const ids = bisaDipilih.filter((s) => bankSlip(s) === bank).map((s) => s.id)
                const ikut = ids.filter((id) => !dikecualikan.has(id)).length
                return (
                  <button key={bank ?? '-'} type="button"
                    onClick={() => {
                      const n = new Set(dikecualikan)
                      const keluarkan = ikut > 0
                      ids.forEach((id) => (keluarkan ? n.add(id) : n.delete(id)))
                      setDikecualikan(n)
                    }}
                    aria-pressed={ikut > 0}
                    title={ikut > 0 ? `Keluarkan semua ${bank} dari batch` : `Masukkan semua ${bank}`}
                    className={`rounded-full border px-2.5 py-1 font-bold transition-colors ${
                      ikut === 0 ? 'border-dashed border-suka-gray-300 text-suka-gray-400 line-through'
                      : bank === bankUtama ? 'border-suka-brown/20 bg-suka-cream text-suka-brown'
                      : 'border-violet-200 bg-violet-50 text-violet-800'
                    }`}>
                    {bank} {ikut}/{jumlah}
                  </button>
                )
              })}
              {lainBank.length > 0 && lainBank.some((s) => !dikecualikan.has(s.id)) && (
                <button type="button" className="font-bold text-suka-orange hover:underline"
                  onClick={() => setDikecualikan(new Set([...dikecualikan, ...lainBank.map((s) => s.id)]))}>
                  Kecualikan selain {bankUtama} (bayar susulan)
                </button>
              )}
              {dikecualikan.size > 0 && (
                <button type="button" className="font-semibold text-suka-gray-500 hover:underline" onClick={() => setDikecualikan(new Set())}>
                  Ikutkan semua lagi
                </button>
              )}
            </div>
          )}
          {siapTanpaRek.length > 0 && (
            <p className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
              <AlertTriangle size={14} />
              {siapTanpaRek.length} karyawan belum punya rekening tujuan — otomatis tidak ikut batch. Lengkapi di app HR (Data Karyawan), lalu catat sebagai batch susulan.
            </p>
          )}
        </div>

        {isLoading && (!isInitialPeriod || !initialSlips) ? (
          <div className="flex justify-center py-12"><Spinner size={28} /></div>
        ) : slips.length === 0 ? (
          <p className="px-4 py-12 text-center text-suka-gray-400">
            Belum ada slip yang gajinya final untuk {MONTHS[month - 1]} {year}. Slip dibuat &amp; difinalisasi di app HR (menu Payroll).
          </p>
        ) : (
          <div className="max-h-[65vh] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-white text-left text-xs font-bold uppercase tracking-wider text-suka-gray-500 shadow-[0_1px_0_#eee]">
                <tr>
                  <th className="w-10 px-4 py-3">
                    {bolehCatat && tampilBisaDipilih.length > 0 && (
                      <input type="checkbox" aria-label="Centang semua yang tampil" checked={semuaTampilTercentang}
                        ref={(el) => { if (el) el.indeterminate = !semuaTampilTercentang && tampilBisaDipilih.some((s) => !dikecualikan.has(s.id)) }}
                        onChange={toggleSemuaTampil} className="h-4 w-4 accent-suka-orange" />
                    )}
                  </th>
                  <th className="px-3 py-3">Karyawan</th>
                  <th className="px-3 py-3">Rekening tujuan</th>
                  <th className={`px-3 py-3 text-right ${termin === 'gaji' ? 'text-suka-orange' : ''}`}>Gaji · tgl 1</th>
                  <th className={`px-3 py-3 text-right ${termin === 'bonus' ? 'text-suka-orange' : ''}`}>Bonus · tgl 3</th>
                  <th className="px-3 py-3">Status {termin}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-suka-gray-100">
                {tampil.map((s) => {
                  const fin = s.outlet_staff?.staff_financials
                  const n = nominalTermin(s)
                  const st = statusBaris(s, termin)
                  const pilihable = bisaDipilih.includes(s)
                  const ikut = pilihable && !dikecualikan.has(s.id)
                  const kosong = rekeningKosong(s)
                  const lain = !kosong && bankSlip(s) !== bankUtama
                  return (
                    <tr key={s.id} onClick={pilihable && bolehCatat ? () => toggle(s.id) : undefined}
                      className={`${st === 'bukan_ss' || st === 'dibayar' ? 'text-suka-gray-500' : ''} ${ikut ? 'bg-suka-orange/[0.03]' : ''} ${pilihable && bolehCatat ? 'cursor-pointer' : ''} hover:bg-suka-cream/40`}>
                      <td className="px-4 py-3">
                        {pilihable && (
                          <input type="checkbox" checked={ikut} disabled={!bolehCatat} onChange={() => toggle(s.id)} onClick={(e) => e.stopPropagation()}
                            aria-label={`Ikutkan ${s.outlet_staff?.name ?? 'slip'}`} className="h-4 w-4 accent-suka-orange" />
                        )}
                        {st === 'siap' && kosong && <span title="Rekening tujuan belum diisi"><AlertTriangle size={15} className="text-amber-500" aria-hidden /><span className="sr-only">Rekening tujuan belum diisi</span></span>}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold text-suka-ink">{s.outlet_staff?.name ?? '—'}</p>
                        <p className="text-xs text-suka-gray-500">
                          {s.outlet_staff?.role}
                          {s.entitas?.kode && s.entitas.kode !== 'SPB' && <span className="ml-1.5 rounded bg-suka-gray-100 px-1.5 font-bold">{s.entitas.kode}</span>}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        {kosong ? (
                          <span className="text-xs font-semibold text-amber-700">Belum diisi</span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${lain ? 'bg-violet-100 text-violet-800' : 'bg-suka-gray-100 text-suka-gray-600'}`}>
                              {bankSlip(s)}
                            </span>
                            <span className="font-mono text-xs text-suka-gray-600">{fin?.bank_account_number}</span>
                          </span>
                        )}
                      </td>
                      {(['gaji', 'bonus'] as TerminPayroll[]).map((t) => (
                        <td key={t} className={`px-3 py-3 text-right tabular-nums ${t === termin ? 'font-bold text-suka-ink' : 'text-suka-gray-500'}`}>
                          {rupiah(n[t])}
                          {st !== 'bukan_ss' && <FlagHr slip={s} termin={t} />}
                        </td>
                      ))}
                      <td className="px-3 py-3">
                        {st === 'bukan_ss' ? (
                          <span className="text-xs text-suka-gray-500">{catatanBukanSs(s)}</span>
                        ) : (
                          <span className={`flex items-center gap-1.5 text-xs font-bold ${STATUS[st].teks}`}>
                            <span className={`h-2 w-2 rounded-full ${STATUS[st].titik}`} />
                            {st === 'siap' && !ikut ? (kosong ? 'Tanpa rekening' : 'Dikecualikan') : STATUS[st].label}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {tampil.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-suka-gray-400">Tidak ada slip yang cocok dengan pencarian/filter.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        </>)}
      </section>

      {/* Bar aksi sticky — hanya saat rincian dibuka (panel atas sudah memuat CTA) */}
      {rincianBuka && (
      <div className="sticky bottom-4 z-20">
        <div className="flex flex-col gap-3 rounded-2xl border border-suka-gray-200 bg-white/95 p-4 shadow-lg backdrop-blur lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wider text-suka-gray-500">
              Batch {INFO_TERMIN[termin].judul.toLowerCase()} · cair {tglPendek(rencana)}
            </p>
            <p className="font-display text-2xl tabular-nums text-suka-brown">
              {rupiah(totalDipilih)} <span className="font-sans text-sm font-semibold text-suka-gray-500">· {dipilih.length} orang
                {bankDipilih.length > 1 && ` (${bankDipilih.map((b) => `${b.bank} ${b.jumlah}`).join(', ')})`}
                {siap.length - dipilih.length > 0 && ` · ${siap.length - dipilih.length} tidak ikut`}
                {termin === 'bonus' && ringkas.bonus.jumlah.tertahan > 0 && siap.length > 0 && ` · ${ringkas.bonus.jumlah.tertahan} masih menunggu HR`}</span>
            </p>
            {alasanNonaktif && (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-suka-gray-500">
                {!bolehCatat ? <Lock size={12} /> : <AlertTriangle size={12} />} {alasanNonaktif}
              </p>
            )}
            {!alasanNonaktif && saldoMinus && rek && (
              <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                <AlertTriangle size={12} /> Saldo tercatat {rek.label} akan minus {rupiah(totalDipilih - saldoTersedia)} — tetap bisa dicatat.
              </p>
            )}
          </div>
          <div className="text-xs font-bold uppercase tracking-wider text-suka-gray-500">
            Sumber dana
            <div className="mt-1 min-w-64 rounded-xl border border-suka-gray-200 bg-suka-gray-50 px-3 py-2 text-sm font-semibold normal-case tracking-normal text-suka-ink">
              {rek ? <>{rek.label} · <span className={`tabular-nums ${rek.saldo < 0 ? 'text-red-600' : ''}`}>{rupiah(rek.saldo)}</span></> : '—'}
            </div>
          </div>
          <Button onClick={() => setKonfirmasi(true)} disabled={!!alasanNonaktif} className="whitespace-nowrap px-5 py-3">
            Catat batch {termin} · {dipilih.length} orang
          </Button>
        </div>
      </div>
      )}

      {konfirmasi && rek && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="judul-konfirmasi">
          <div className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 id="judul-konfirmasi" className="font-display text-2xl text-suka-brown">Catat batch {INFO_TERMIN[termin].judul.toLowerCase()}</h2>
                <p className="text-sm text-suka-gray-500">Slip {MONTHS[month - 1]} {year} · jadwal cair {tglPanjang(rencana)}</p>
              </div>
              <button type="button" onClick={() => setKonfirmasi(false)} aria-label="Tutup" className="text-suka-gray-400 hover:text-suka-ink"><X size={20} /></button>
            </div>
            <dl className="divide-y divide-suka-gray-100 rounded-xl bg-suka-cream/50 px-4 text-sm">
              {[
                ['Total batch', <b key="t" className="tabular-nums text-suka-brown">{rupiah(totalDipilih)}</b>],
                ['Penerima', `${dipilih.length} orang${bankDipilih.length ? ` · ${bankDipilih.map((b) => `${b.bank} ${b.jumlah}`).join(', ')}` : ''}`],
                ['Tidak ikut', siap.length - dipilih.length > 0 ? `${siap.length - dipilih.length} orang (dicatat susulan)` : '—'],
                ['Sumber dana', rek.label],
                ['Saldo rekening', <span key="s" className="tabular-nums">{rupiah(saldoTersedia)} → <span className={saldoTersedia - totalDipilih < 0 ? 'text-red-600' : ''}>{rupiah(saldoTersedia - totalDipilih)}</span>{saldoTersedia - totalDipilih < 0 ? ' (minus)' : ''}</span>],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between gap-4 py-2">
                  <dt className="text-suka-gray-500">{k}</dt><dd className="text-right font-semibold text-suka-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <label className="block text-sm font-semibold text-suka-gray-600">
              Catatan (opsional)
              <input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. referensi upload payroll bank"
                className="mt-1 w-full rounded-xl border border-suka-gray-200 px-3 py-2 text-sm outline-none focus:border-suka-orange" />
            </label>
            <p className="rounded-xl bg-suka-gray-50 px-3 py-2 text-xs text-suka-gray-600">
              Catat <b>setelah</b> payroll bank sukses terkirim. Sistem membuat <b>satu</b> transaksi kas berstatus
              <b>Dibayar</b>: saldo rekening langsung berkurang dan slip di batch ini selesai. Salah catat? Batalkan batch
              di daftar batch (alasan wajib) — saldo dikembalikan dan slip kembali &quot;siap dicatat&quot;.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" autoFocus onClick={() => setKonfirmasi(false)} disabled={cairkan.isPending}>Batal</Button>
              <Button onClick={kirim} disabled={cairkan.isPending || !!alasanNonaktif} className="flex items-center gap-2">
                {cairkan.isPending ? <Spinner size={16} /> : `Catat ${rupiah(totalDipilih)}`}
              </Button>
            </div>
          </div>
        </div>
      )}
      {batal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="judul-batal">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="judul-batal" className="font-display text-2xl text-suka-brown">Batalkan batch?</h2>
            <p className="text-sm text-suka-gray-600">
              {batal.label}: transaksi kas dibatalkan, saldo rekening dikembalikan, dan semua slip di batch ini kembali
              &quot;siap dicatat&quot;. Pakai hanya bila batch ini salah catat atau payroll bank gagal.
            </p>
            <label className="block text-sm font-semibold text-suka-gray-600">
              Alasan (wajib)
              <input autoFocus value={batal.alasan} onChange={(e) => setBatal({ ...batal, alasan: e.target.value })}
                placeholder="mis. upload payroll bank gagal"
                className="mt-1 w-full rounded-xl border border-suka-gray-200 px-3 py-2 text-sm outline-none focus:border-suka-orange" />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setBatal(null)} disabled={batalkan.isPending}>Kembali</Button>
              <Button
                disabled={batalkan.isPending || !batal.alasan.trim()}
                className="bg-red-600 hover:bg-red-700"
                onClick={() => batalkan.mutate({ id: batal.id, alasan: batal.alasan }, {
                  onSuccess: () => { setBatal(null); toast.success('Batch dibatalkan, saldo dikembalikan.') },
                  onError: (e: unknown) => toast.error((e as Error).message),
                })}>
                {batalkan.isPending ? <Spinner size={16} /> : 'Batalkan batch'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** Penanda finalisasi HR per termin: gaji selalu final di halaman ini (hanya slip `finalized` dimuat). */
function FlagHr({ slip, termin }: { slip: PayrollSlip; termin: TerminPayroll }) {
  const final = termin === 'gaji' ? slip.status === 'finalized' : slip.bonus_status === 'final'
  const tgl = termin === 'bonus' && slip.bonus_final_at ? ` ${tglPendek(new Date(slip.bonus_final_at))}` : ''
  return final ? (
    <span className="mt-0.5 flex items-center justify-end gap-1 text-[11px] font-semibold text-emerald-700"
      title={`${termin === 'gaji' ? 'Gaji' : 'Bonus'} sudah difinalisasi HR${tgl}`}>
      <CheckCircle2 size={11} aria-hidden /> Final HR
    </span>
  ) : (
    <span className="mt-0.5 flex items-center justify-end gap-1 text-[11px] font-semibold text-sky-700"
      title="Bonus masih draft di HR — belum bisa dicatat">
      <Clock size={11} aria-hidden /> Draft HR
    </span>
  )
}

function HrRingkas({ slips, termin }: { slips: PayrollSlip[]; termin: TerminPayroll }) {
  const ss = slips.filter((s) => statusBaris(s, termin) !== 'bukan_ss')
  if (ss.length === 0) return null
  const final = ss.filter((s) => (termin === 'gaji' ? s.status === 'finalized' : s.bonus_status === 'final')).length
  const semua = final === ss.length
  return (
    <p className={`mt-1 flex items-center gap-1.5 text-xs font-semibold ${semua ? 'text-emerald-700' : 'text-sky-700'}`}>
      {semua ? <CheckCircle2 size={13} aria-hidden /> : <Clock size={13} aria-hidden />}
      {semua
        ? `Finalisasi HR: ${termin} semua slip sudah final (${final})`
        : `Finalisasi HR: ${final}/${ss.length} ${termin} final · ${ss.length - final} masih draft`}
    </p>
  )
}

'use client'
import { useEffect, useMemo, useState } from 'react'
import { Button, Input, Select } from '@suka/design-system'
import { toast } from 'sonner'
import { PromptDialog } from '@/components/common/ConfirmDialog'
import { createClient } from '@/lib/supabase'
import {
  useVendorDropShip,
  useRingkasanNota,
  useDaftarCatatanNota,
  useSahkanNota,
  useTolakTerimaVendor,
  type RincianNotaVendor,
} from '@/hooks/useNotaVendor'
import { daftarTanggalTagihan, periodeTagihan } from '@/lib/stok/periodeTagihan'
import { hitungSelisihNota, BATAS_SELISIH_PERSEN } from '@/lib/stok/dropShip'

function rupiah(n: number): string {
  return 'Rp ' + Math.round(n).toLocaleString('id-ID')
}

// WIB = UTC+7. Sengaja HANYA dipanggil dari useEffect/handler, bukan langsung
// saat render -- new Date()/Date.now() saat render komponen client bisa beda
// antara render server & hydrate client (React #310, pola sama dengan
// TerimaVendorForm.tsx).
function hariIniWIB(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)
}

type Props = { bolehSahkan: boolean }

export function NotaVendorBoard({ bolehSahkan }: Props) {
  const { data: vendors = [] } = useVendorDropShip()
  const [supplierId, setSupplierId] = useState('')

  // Kosong sampai mount (client-only) supaya render pertama server & client
  // sama -- lihat komentar hariIniWIB() di atas.
  const [pilihanTanggal, setPilihanTanggal] = useState<string[]>([])
  const [tanggal, setTanggal] = useState('')
  useEffect(() => {
    const daftar = daftarTanggalTagihan(hariIniWIB(), 6)
    setPilihanTanggal(daftar)
    setTanggal(daftar[0])
  }, [])

  const { data: ringkasan = [], isLoading } = useRingkasanNota(supplierId || null, tanggal || null)

  // Periode mulai/akhir dihitung di klien (periodeTagihan mirror SQL, Task 1)
  // hanya untuk memberi useDaftarCatatanNota rentang tanggal -- bukan sumber
  // kebenaran, RPC sahkan_nota_vendor menghitung ulang di DB.
  const periode = tanggal ? periodeTagihan(tanggal) : null
  const { data: catatanList = [] } = useDaftarCatatanNota(
    supplierId || null,
    periode?.mulai ?? null,
    periode?.akhir ?? null
  )

  const [totalKg, setTotalKg] = useState('')
  const [totalRupiah, setTotalRupiah] = useState('')
  const [catatanSelisih, setCatatanSelisih] = useState('')
  const [foto, setFoto] = useState<File | null>(null)
  // outlet_id -> kg dari catatan Pak Aziz (opsional, spec §5.2 langkah 3).
  const [rincian, setRincian] = useState<Record<string, string>>({})
  const sahkan = useSahkanNota()
  const tolak = useTolakTerimaVendor()

  const totalCrew = useMemo(
    () => ringkasan.reduce((s, r) => s + Number(r.total_qty), 0),
    [ringkasan]
  )
  const kg = Number(totalKg)
  const selisih = kg > 0 ? hitungSelisihNota(totalCrew, kg) : null

  const resetSetelahSahkan = () => {
    setTotalKg('')
    setTotalRupiah('')
    setCatatanSelisih('')
    setFoto(null)
    setRincian({})
  }

  const submit = async () => {
    if (!supplierId || !tanggal || !(kg > 0) || !(Number(totalRupiah) > 0) || !foto) {
      toast.error('Isi total kg, total rupiah, dan foto nota')
      return
    }
    if (selisih?.perluCatatan && !catatanSelisih.trim()) {
      toast.error(`Selisih ${selisih.selisih} kg (> ${BATAS_SELISIH_PERSEN}%) wajib dijelaskan`)
      return
    }
    try {
      // Foto nota WAJIB sebelum sahkan -- beda dengan foto bukti crew
      // (TerimaVendorForm), yang opsional dan boleh gagal unggah tanpa
      // membatalkan pencatatan. Di sini gagal unggah = batal sahkan.
      const supabase = createClient()
      const ext = foto.name.split('.').pop()
      const path = `nota/${supplierId}/${tanggal}-${Date.now()}.${ext}`
      const up = await supabase.storage.from('drop-ship').upload(path, foto)
      if (up.error) throw new Error('Gagal mengunggah foto nota: ' + up.error.message)
      const fotoNotaUrl = supabase.storage.from('drop-ship').getPublicUrl(up.data.path).data.publicUrl

      const daftarRincian: RincianNotaVendor[] = Object.entries(rincian)
        .filter(([, v]) => Number(v) > 0)
        .map(([outlet_id, v]) => ({ outlet_id, tanggal_kirim: null, qty_kg: Number(v) }))

      await sahkan.mutateAsync({
        supplierId,
        tanggalTagihan: tanggal,
        totalKg: kg,
        totalRupiah: Number(totalRupiah),
        fotoNotaUrl,
        catatanSelisih: catatanSelisih || undefined,
        rincian: daftarRincian,
      })
      toast.success('Nota disahkan — utang vendor tercatat')
      resetSetelahSahkan()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const [tolakTarget, setTolakTarget] = useState<{ id: string; label: string } | null>(null)

  const handleTolakSubmit = async (alasan: string) => {
    if (!tolakTarget) return
    try {
      await tolak.mutateAsync({ id: tolakTarget.id, alasan })
      toast.success('Ditolak — stok outlet dikembalikan')
      setTolakTarget(null)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        <Select
          value={supplierId}
          onChange={setSupplierId}
          placeholder="Pilih vendor..."
          searchPlaceholder="Cari vendor..."
          aria-label="Pilih Vendor Nota"
          className="flex-1"
          triggerClassName="h-10 border-suka-border/60 text-suka-text font-semibold"
          options={[
            { value: '', label: 'Pilih vendor...' },
            ...vendors.map((v) => ({ value: v.id, label: v.nama })),
          ]}
        />
        <Select
          value={tanggal}
          onChange={setTanggal}
          disabled={!tanggal}
          aria-label="Pilih Tanggal Tagihan"
          searchPlaceholder="Cari tanggal tagihan..."
          className="min-w-[180px]"
          triggerClassName="h-10 border-suka-border/60 text-suka-text font-semibold"
          options={pilihanTanggal.map((t) => ({ value: t, label: `Tagihan ${t}` }))}
        />
      </div>

      {supplierId && tanggal && (
        <div className="bg-white rounded-xl overflow-hidden border border-suka-border/40">
          <table className="w-full text-sm">
            <thead className="bg-[#f7f0ea] text-xs uppercase text-suka-text-muted">
              <tr>
                <th className="p-2 text-left">Outlet</th>
                <th className="p-2 text-right">Catatan</th>
                <th className="p-2 text-right">Kg (crew)</th>
                <th className="p-2 text-right">Kg (catatan Pak Aziz)</th>
              </tr>
            </thead>
            <tbody>
              {ringkasan.map((r) => {
                const v = Number(rincian[r.outlet_id] ?? '')
                const beda = v > 0 && Math.abs(v - Number(r.total_qty)) > 0.001
                return (
                  <tr key={`${r.outlet_id}-${r.bahan_baku_id}`} className={beda ? 'bg-red-50' : ''}>
                    <td className="p-2">{r.outlet_nama}</td>
                    <td className="p-2 text-right">{r.jumlah_catatan}</td>
                    <td className="p-2 text-right">{Number(r.total_qty).toLocaleString('id-ID')}</td>
                    <td className="p-2 text-right">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        className="w-24 rounded border border-suka-border p-1 text-right text-xs"
                        value={rincian[r.outlet_id] ?? ''}
                        onChange={(e) => setRincian({ ...rincian, [r.outlet_id]: e.target.value })}
                      />
                    </td>
                  </tr>
                )
              })}
              {!isLoading && ringkasan.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-3 text-xs text-gray-500">Tidak ada catatan crew di periode ini.</td>
                </tr>
              )}
            </tbody>
            {ringkasan.length > 0 && (
              <tfoot>
                <tr className="font-bold border-t border-suka-border/40">
                  <td className="p-2">Total</td>
                  <td />
                  <td className="p-2 text-right">{totalCrew.toLocaleString('id-ID')}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {bolehSahkan && supplierId && tanggal && ringkasan.length > 0 && (
        <div className="bg-white rounded-2xl p-5 border border-suka-border/50 space-y-4">
          <h3 className="text-xs font-bold uppercase text-suka-text-muted">Sahkan nota vendor</h3>
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              step="any"
              min="0"
              placeholder="Total kg di nota"
              value={totalKg}
              onChange={(e) => setTotalKg(e.target.value)}
            />
            <Input
              type="number"
              step="any"
              min="0"
              placeholder="Total rupiah di nota"
              value={totalRupiah}
              onChange={(e) => setTotalRupiah(e.target.value)}
            />
          </div>
          {kg > 0 && Number(totalRupiah) > 0 && (
            <p className="text-xs text-suka-text-muted">
              Harga per kg dari nota: <b>{rupiah(Number(totalRupiah) / kg)}</b>
            </p>
          )}
          {selisih && (
            <p className={`text-sm font-semibold ${selisih.perluCatatan ? 'text-red-700' : 'text-green-700'}`}>
              Crew {totalCrew.toLocaleString('id-ID')} kg vs nota {kg.toLocaleString('id-ID')} kg — selisih{' '}
              {selisih.selisih.toLocaleString('id-ID')} kg ({selisih.persen.toFixed(2)}%)
            </p>
          )}
          {selisih?.perluCatatan && (
            <Input
              placeholder="Jelaskan selisihnya (wajib)"
              value={catatanSelisih}
              onChange={(e) => setCatatanSelisih(e.target.value)}
            />
          )}
          <label className="block text-xs font-bold text-suka-text-muted uppercase tracking-wide">
            Foto nota (dari WhatsApp Pak Aziz) — wajib
            <Input
              type="file"
              accept="image/*"
              onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
              className="mt-1"
            />
          </label>
          <Button
            onClick={submit}
            disabled={sahkan.isPending || !(kg > 0) || !(Number(totalRupiah) > 0) || !foto}
            className="w-full bg-suka-brown hover:bg-suka-brown-dark text-white rounded-xl font-bold text-xs shadow-sm"
          >
            {sahkan.isPending ? 'Mengesahkan…' : 'Sahkan Nota'}
          </Button>
        </div>
      )}

      {bolehSahkan && supplierId && tanggal && catatanList.length > 0 && (
        <div className="bg-white rounded-xl p-4 border border-suka-border/40 space-y-2">
          <p className="text-xs font-bold uppercase text-suka-text-muted">Tolak satu catatan</p>
          <p className="text-xs text-suka-text-muted/70">
            Hanya untuk baris yang keliru dicatat crew (mis. salah bahan/jumlah). Stok outlet
            dikembalikan otomatis; catatan lain di periode ini tidak terpengaruh.
          </p>
          <ul className="divide-y divide-suka-border/30">
            {catatanList.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                <span className="min-w-0 truncate">
                  {c.tanggal_terima} · {c.outlet_nama} · {c.bahan_nama} · {c.qty.toLocaleString('id-ID')} {c.satuan}
                </span>
                <button
                  type="button"
                  className="shrink-0 min-h-9 px-3 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-bold text-suka-danger disabled:opacity-50 cursor-pointer"
                  disabled={tolak.isPending}
                  onClick={() =>
                    setTolakTarget({
                      id: c.id,
                      label: `${c.outlet_nama} · ${c.bahan_nama} (${c.qty.toLocaleString('id-ID')} ${c.satuan})`,
                    })
                  }
                >
                  Tolak
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <PromptDialog
        open={!!tolakTarget}
        onClose={() => setTolakTarget(null)}
        onSubmit={handleTolakSubmit}
        title="Tolak Catatan Terima Vendor"
        description={
          tolakTarget
            ? `Menolak ${tolakTarget.label} akan mengembalikan stok outlet secara otomatis.`
            : undefined
        }
        label="Alasan Penolakan"
        placeholder="Contoh: Salah pilih bahan atau jumlah ganda"
        confirmLabel="Tolak Catatan"
        tone="danger"
        busy={tolak.isPending}
      />
    </div>
  )
}

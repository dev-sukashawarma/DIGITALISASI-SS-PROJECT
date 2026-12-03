'use client'
import { useEffect, useMemo, useState } from 'react'
import { Button, Input, Select } from '@suka/design-system'
import { toast } from 'sonner'
import { Leaf, Truck, Camera } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { useBahanBaku } from '@/hooks/useBahanBaku'
import { useInfoTerimaVendor, useCatatTerimaVendor } from '@/hooks/useTerimaVendor'
import { bahanDropShip, keSatuanBesar, perluKonfirmasiJumlah, pilihanTanggalTerima } from '@/lib/stok/dropShip'

type Tingkat = 'besar' | 'tengah' | 'kecil'

function rupiah(n: number) {
  return 'Rp ' + Math.round(n).toLocaleString('id-ID')
}

// WIB = UTC+7. Sengaja HANYA dipanggil dari useEffect/handler, bukan langsung
// saat render -- new Date()/Date.now() dipanggil saat render sebuah komponen
// client bisa beda antara render server & hydrate client (React #310 pernah
// meruntuhkan produksi stok karena pola serupa).
function hariIniWIB(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)
}

const label = 'block text-xs font-bold text-suka-text-muted uppercase tracking-wide mb-1.5'

type Props = { outletId: string }

export function TerimaVendorForm({ outletId }: Props) {
  const { bahanBaku, loading: bahanLoading } = useBahanBaku()
  // Hanya bahan drop-ship (2026-09-15: hanya sayur). RPC menolak bahan lain.
  const daftarBahan = useMemo(() => bahanDropShip(bahanBaku), [bahanBaku])

  const [bahanId, setBahanId] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [tingkat, setTingkat] = useState<Tingkat>('besar')
  const [qty, setQty] = useState('')
  const [catatan, setCatatan] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [konfirmasi, setKonfirmasi] = useState(false)

  // Tanggal terima -- default hari ini WIB, pilihan s/d 3 hari lalu (batas RPC).
  // Kosong sampai mount (client-only) supaya render pertama server & client sama.
  const [hariIni, setHariIni] = useState('')
  const [tanggal, setTanggal] = useState('')
  useEffect(() => {
    const t = hariIniWIB()
    setHariIni(t)
    setTanggal(t)
  }, [])
  const pilihanTanggal = useMemo(() => pilihanTanggalTerima(hariIni), [hariIni])

  // Satu bahan drop-ship (kasus sekarang) langsung terpilih.
  useEffect(() => {
    if (daftarBahan.length === 1 && bahanId !== daftarBahan[0].id) setBahanId(daftarBahan[0].id)
    if (bahanId && !daftarBahan.some((b) => b.id === bahanId)) setBahanId('')
  }, [daftarBahan, bahanId])

  const bahan = daftarBahan.find((b) => b.id === bahanId) ?? null
  const { data: vendors = [], isLoading: vendorLoading } = useInfoTerimaVendor(bahanId || null)
  const vendorTerpilih = vendors.find((v) => v.supplier_id === supplierId) ?? null
  const vendor = vendorTerpilih ?? (vendors.length === 1 ? vendors[0] : null)
  const catat = useCatatTerimaVendor()

  // Vendor tunggal untuk bahan itu langsung terisi otomatis begitu daftarnya datang.
  useEffect(() => {
    if (vendors.length === 1 && supplierId !== vendors[0].supplier_id) {
      setSupplierId(vendors[0].supplier_id)
    }
    if (vendors.length !== 1 && supplierId && !vendors.some((v) => v.supplier_id === supplierId)) {
      setSupplierId('')
    }
  }, [vendors, supplierId])

  const { qtyBesar, konversiError } = useMemo(() => {
    const n = Number(qty)
    if (!bahan || !(n > 0)) return { qtyBesar: 0, konversiError: null as string | null }
    try {
      return { qtyBesar: keSatuanBesar(n, tingkat, bahan), konversiError: null as string | null }
    } catch (err) {
      return { qtyBesar: 0, konversiError: (err as Error).message }
    }
  }, [qty, tingkat, bahan])

  const nilai = vendor ? qtyBesar * vendor.harga_snapshot : 0
  const butuhKonfirmasi = vendor
    ? perluKonfirmasiJumlah({ qtyBesar, hargaSnapshot: vendor.harga_snapshot, rataPakaiHarian: vendor.rata_pakai_harian })
    : false

  const resetSetelahSimpan = () => {
    setQty('')
    setCatatan('')
    setFile(null)
    setKonfirmasi(false)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (konversiError) {
      toast.error(konversiError)
      return
    }
    if (!bahan || !vendor || !(qtyBesar > 0)) {
      toast.error('Lengkapi jumlah yang diterima')
      return
    }
    if (!tanggal) {
      toast.error('Tanggal belum siap, coba lagi sesaat lagi')
      return
    }
    if (butuhKonfirmasi && !konfirmasi) {
      toast.error('Jumlah ini tidak biasa — centang konfirmasi dulu')
      return
    }

    try {
      let fotoUrl: string | undefined
      if (file) {
        const supabase = createClient()
        const ext = file.name.split('.').pop()
        const path = `terima/${outletId}/${Date.now()}.${ext}`
        const { data: uploadData, error: uploadError } = await supabase.storage.from('drop-ship').upload(path, file)
        if (uploadError) {
          // Foto opsional -- gagal unggah TIDAK boleh menahan pencatatan stok.
          toast.warning('Foto gagal diunggah, catatan tetap disimpan tanpa foto: ' + uploadError.message)
        } else {
          fotoUrl = supabase.storage.from('drop-ship').getPublicUrl(uploadData.path).data.publicUrl
        }
      }
      await catat.mutateAsync({
        bahanBakuId: bahan.id,
        supplierId: vendor.supplier_id,
        qty: qtyBesar,
        tanggal,
        catatan: catatan || undefined,
        fotoUrl,
      })
      toast.success(`Tercatat ${qtyBesar.toLocaleString('id-ID')} ${bahan.satuan} ${bahan.nama} — stok outlet sudah bertambah`)
      resetSetelahSimpan()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  if (!bahanLoading && daftarBahan.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-5 border border-suka-border/50 text-center">
        <p className="text-sm font-bold text-suka-text-muted">Belum ada bahan yang dikirim langsung vendor ke outlet.</p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-suka-border/50 overflow-hidden">
      {/* Bahan & vendor */}
      <div className="bg-[#f3faf3] border-b border-suka-border/40 px-5 py-4 flex items-start gap-3">
        <div className="w-10 h-10 shrink-0 rounded-xl bg-suka-success/10 text-suka-success flex items-center justify-center">
          <Leaf size={20} />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          {daftarBahan.length > 1 ? (
            <Select
              value={bahanId}
              onChange={(val) => {
                setBahanId(val)
                setSupplierId('')
                setTingkat('besar')
                setQty('')
                setKonfirmasi(false)
              }}
              placeholder="Pilih bahan..."
              searchPlaceholder="Cari bahan..."
              aria-label="Pilih Bahan Drop Ship"
              triggerClassName="h-11 border-suka-border/60 text-sm text-suka-text font-semibold"
              options={daftarBahan.map((b) => ({ value: b.id, label: b.nama }))}
            />
          ) : (
            <p className="text-base font-extrabold text-suka-text leading-tight">{bahan?.nama ?? 'Memuat…'}</p>
          )}

          {bahanId && !vendorLoading && vendors.length === 0 && (
            <p className="text-xs font-semibold text-red-600">
              Bahan ini belum punya vendor. Minta Pusat mendaftarkannya di Katalog Harga Vendor.
            </p>
          )}
          {vendors.length > 1 && (
            <Select
              value={supplierId}
              onChange={setSupplierId}
              placeholder="Pilih vendor..."
              searchPlaceholder="Cari vendor..."
              aria-label="Pilih Vendor Drop Ship"
              triggerClassName="h-11 border-suka-border/60 text-sm text-suka-text font-semibold"
              options={vendors.map((v) => ({ value: v.supplier_id, label: v.supplier_nama }))}
            />
          )}
          {vendor && vendors.length === 1 && (
            <p className="text-xs text-suka-text-muted flex items-center gap-1.5">
              <Truck size={13} className="shrink-0" />
              <span className="truncate">Diantar oleh <span className="font-bold">{vendor.supplier_nama}</span></span>
            </p>
          )}
        </div>
      </div>

      <div className="p-5 space-y-5">
        {bahan && vendor && (
          <>
            <div>
              <span className={label}>Tanggal diterima</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {pilihanTanggal.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setTanggal(p.value)}
                    className={`py-2 px-2 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                      tanggal === p.value
                        ? 'bg-suka-brown border-suka-brown text-white'
                        : 'bg-white border-suka-border/60 text-suka-text-muted hover:bg-suka-surface-warm'
                    }`}
                  >
                    {p.label}
                    <span className={`block text-xs font-semibold ${tanggal === p.value ? 'text-white/75' : 'text-suka-text-muted/60'}`}>
                      {p.value.slice(8, 10)}/{p.value.slice(5, 7)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className={label}>Jumlah diterima</span>
              <div className="flex gap-2">
                <Input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  placeholder="Misal: 5"
                  className="flex-1 h-11 text-base font-bold"
                />
                <Select
                  value={tingkat}
                  onChange={(val) => setTingkat(val as Tingkat)}
                  aria-label="Pilih Satuan Terima"
                  minMenuWidth={130}
                  className="min-w-[110px] shrink-0"
                  triggerClassName="h-11 border-suka-border/60 text-sm text-suka-text"
                  options={[
                    { value: 'besar', label: bahan.satuan },
                    ...(bahan.satuan_tengah && bahan.faktor_tengah
                      ? [{ value: 'tengah', label: bahan.satuan_tengah }]
                      : []),
                    ...(bahan.satuan_kecil && bahan.faktor_tampilan
                      ? [{ value: 'kecil', label: bahan.satuan_kecil }]
                      : []),
                  ]}
                />
              </div>
              <p className="text-xs text-suka-text-muted/60 mt-1 font-medium">
                Isi sesuai timbangan saat barang datang. Harga tidak perlu diisi — dikunci sistem dari katalog vendor.
              </p>
            </div>

            {konversiError && <p className="text-xs font-semibold text-red-600">{konversiError}</p>}

            {qtyBesar > 0 && !konversiError && (
              <div className={`rounded-xl p-3 text-sm space-y-1 ${butuhKonfirmasi ? 'bg-red-50 border border-red-300' : 'bg-[#f7f0ea]'}`}>
                <div className="flex justify-between gap-3">
                  <span className="text-suka-text-muted">Stok outlet bertambah</span>
                  <b>+{qtyBesar.toLocaleString('id-ID', { maximumFractionDigits: 3 })} {bahan.satuan}</b>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-suka-text-muted">Nilai (harga terkunci)</span>
                  <b>{rupiah(nilai)}</b>
                </div>
                {butuhKonfirmasi && (
                  <label className="flex items-start gap-2 mt-2 text-red-700 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={konfirmasi}
                      onChange={(e) => setKonfirmasi(e.target.checked)}
                      className="mt-0.5"
                    />
                    Jumlah ini jauh di atas biasanya. Saya sudah cek satuannya ({bahan.satuan}, bukan{' '}
                    {bahan.satuan_kecil ?? bahan.satuan_tengah ?? 'satuan lain'}) dan jumlahnya benar.
                  </label>
                )}
              </div>
            )}
          </>
        )}

        <div>
          <span className={label}>Catatan (opsional)</span>
          <Input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Misal: dikirim jam 6 pagi" />
        </div>

        <div>
          <span className={label}>Foto bukti terima (opsional)</span>
          <label className="flex items-center gap-2 h-11 px-3 rounded-xl border border-dashed border-suka-border bg-[#fffaf5] text-xs font-semibold text-suka-text-muted cursor-pointer">
            <Camera size={16} className="shrink-0 text-suka-amber-deep" />
            <span className="truncate">{file ? file.name : 'Ambil foto timbangan / nota antar'}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>
        </div>

        <Button
          type="submit"
          disabled={catat.isPending || !(qtyBesar > 0) || !vendor || !!konversiError}
          className="w-full h-12 bg-suka-brown hover:bg-suka-brown-dark text-white rounded-xl font-bold text-sm shadow-sm"
        >
          {catat.isPending ? 'Menyimpan…' : 'Catat Terima'}
        </Button>
      </div>
    </form>
  )
}

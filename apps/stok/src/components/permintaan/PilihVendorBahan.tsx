'use client'
// Pemilih vendor untuk satu bahan multi-vendor. Tampil hanya bila vendor ≥ 2.
import type { Alokasi, SaldoVendor } from '@/lib/stok/alokasiVendor'

type Props = {
  vendors: SaldoVendor[]              // sisa dalam satuan DISTRIBUSI
  satuan: string
  targetQty?: number                  // jumlah diminta/disetujui dalam satuan DISTRIBUSI
  alokasi: Alokasi[]                  // qty dalam satuan DISTRIBUSI
  onChange: (a: Alokasi[]) => void
  galat: string | null
  disabled?: boolean
  /** true = sisa tidak membatasi pilihan (mis. penyesuaian barang masuk). */
  abaikanSisa?: boolean
  /** vendor_id → harga per `satuan` (opsional, hanya tampilan). */
  hargaPerSatuan?: Record<string, number>
}

export function PilihVendorBahan({ vendors, satuan, targetQty, alokasi, onChange, galat, disabled, abaikanSisa, hargaPerSatuan }: Props) {
  const labelHarga = (vendor_id: string) => {
    const h = hargaPerSatuan?.[vendor_id]
    return h === undefined ? null : `Rp ${Math.round(h).toLocaleString('id-ID')}/${satuan}`
  }
  if (vendors.length <= 1) {
    return vendors[0] ? (
      <p className="text-xs text-suka-text-muted">
        Vendor: <b>{vendors[0].vendor_nama}</b>
        {labelHarga(vendors[0].vendor_id) && <span className="ml-1 text-suka-text-muted/70">· {labelHarga(vendors[0].vendor_id)}</span>}
      </p>
    ) : null
  }
  const pecah = alokasi.length > 1
  const ubahQty = (vendor_id: string, qty: number) =>
    onChange(alokasi.map((a) => (a.vendor_id === vendor_id ? { ...a, qty } : a)))
  const total = (alokasi.reduce((s, a) => s + a.qty, 0)) || targetQty || 0
  const pilihTunggal = (vendor_id: string) => onChange([{ vendor_id, qty: targetQty || total }])

  return (
    <div className="mt-2 rounded-lg border border-suka-border/60 p-2 space-y-1 text-xs">
      {vendors.map((v) => {
        const habis = !abaikanSisa && v.aktif && v.sisa <= 0
        const a = alokasi.find((x) => x.vendor_id === v.vendor_id)
        return (
          <label key={v.vendor_id} className={`flex items-center gap-2 ${habis ? 'opacity-50' : ''}`}>
            {pecah ? (
              <input type="checkbox" disabled={disabled || habis} checked={!!a}
                onChange={(e) => onChange(e.target.checked ? [...alokasi, { vendor_id: v.vendor_id, qty: 0 }] : alokasi.filter((x) => x.vendor_id !== v.vendor_id))} />
            ) : (
              <input type="radio" disabled={disabled || habis} checked={!!a}
                onChange={() => pilihTunggal(v.vendor_id)} />
            )}
            <span className="flex-1">
              {v.vendor_nama}
              {labelHarga(v.vendor_id) && <span className="ml-1 font-semibold text-suka-brown">{labelHarga(v.vendor_id)}</span>}
            </span>
            <span className="text-suka-text-muted/70">{v.aktif ? `sisa ${v.sisa} ${satuan}` : 'belum dihitung'}{habis ? ' · habis' : ''}</span>
            {pecah && a && (
              <input type="number" min="0" step="any" disabled={disabled} value={a.qty || ''}
                onChange={(e) => ubahQty(v.vendor_id, Number(e.target.value))}
                className="w-16 rounded border border-suka-border p-0.5 text-right" />
            )}
          </label>
        )
      })}
      {!disabled && pecah && (
        <button type="button" className="text-suka-amber-deep underline"
          onClick={() => onChange(alokasi.slice(0, 1).map((a) => ({ ...a, qty: total })))}>
          Satu vendor saja
        </button>
      )}
      {!pecah && alokasi.length > 0 && !disabled && (
        <button type="button" className="ml-2 text-suka-amber-deep underline"
          onClick={() => onChange([...alokasi, ...vendors.filter((v) => v.vendor_id !== alokasi[0].vendor_id && (abaikanSisa || !(v.aktif && v.sisa <= 0))).slice(0, 1).map((v) => ({ vendor_id: v.vendor_id, qty: 0 }))])}>
          + pecah vendor
        </button>
      )}
      {galat && <p className="font-semibold text-red-700">{galat}</p>}
    </div>
  )
}

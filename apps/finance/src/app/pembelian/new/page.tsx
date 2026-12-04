// @ts-nocheck
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, ArrowLeft, AlertCircle, ShoppingCart, Check } from 'lucide-react'
import { useCreatePO, useSuppliers, useBahanBakuOptions, type POStatus } from '@/hooks/usePurchaseOrder'
import { rupiah } from '@/lib/format'
import { PageHeader } from '@/components/ui'
import { Spinner } from '@suka/design-system'

type ItemRow = {
  bahan_baku_id: string
  item_description?: string
  satuan_ad_hoc?: string
  qty_pesan: string
  harga_pesan: string
}

export default function NewPOPage() {
  const router = useRouter()
  const { data: suppliers = [], isLoading: loadingSuppliers } = useSuppliers()
  const { data: bahanList = [], isLoading: loadingBahan } = useBahanBakuOptions()
  const createPO = useCreatePO()

  const [supplierId, setSupplierId] = useState('')
  const [supplierNama, setSupplierNama] = useState('')
  const [tanggalPo, setTanggalPo] = useState(() => new Date().toISOString().split('T')[0])
  const [catatan, setCatatan] = useState('')
  const [items, setItems] = useState<ItemRow[]>([{ bahan_baku_id: '', item_description: '', satuan_ad_hoc: '', qty_pesan: '', harga_pesan: '' }])
  const [prefilledCount, setPrefilledCount] = useState(0)

  const isLoading = loadingSuppliers || loadingBahan

  // Muat item usulan dari halaman Perlu Dibeli (?from=suggestion)
  useEffect(() => {
    if (loadingBahan) return
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('from') !== 'suggestion') return

    const raw = sessionStorage.getItem('po_draft_items')
    if (!raw) return
    try {
      const parsed = JSON.parse(raw) as Array<{
        bahan_baku_id?: string
        qty?: number
        harga_pesan?: number
      }>
      if (!Array.isArray(parsed) || parsed.length === 0) return

      const prefilled: ItemRow[] = parsed
        .filter((p) => p.bahan_baku_id && Number(p.qty) > 0)
        .map((p) => {
          const bahan = bahanList.find((b) => b.id === p.bahan_baku_id)
          const harga =
            Number(p.harga_pesan) > 0
              ? Number(p.harga_pesan)
              : bahan?.harga_beli
                ? Number(bahan.harga_beli)
                : 0
          return {
            bahan_baku_id: String(p.bahan_baku_id),
            item_description: '',
            satuan_ad_hoc: '',
            qty_pesan: String(Math.round(Number(p.qty) * 100) / 100),
            harga_pesan: harga > 0 ? String(Math.round(harga)) : '',
          }
        })

      if (prefilled.length > 0) {
        setItems(prefilled)
        setPrefilledCount(prefilled.length)
        setCatatan((prev) => prev || 'Dibuat dari Usulan Perlu Dibeli (Siklus Gudang HQ)')
        sessionStorage.removeItem('po_draft_items')
      }
    } catch {
      // Abaikan payload sessionStorage yang tidak valid
    }
  }, [loadingBahan, bahanList])

  function handleSupplierChange(id: string) {
    setSupplierId(id)
    const s = suppliers.find(s => s.id === id)
    setSupplierNama(s?.nama ?? '')

    // Jangan timpa daftar barang jika sudah diisi dari usulan Perlu Dibeli atau sudah ada qty terisi
    const hasFilledItems = prefilledCount > 0 || items.some(it => it.bahan_baku_id && parseFloat(it.qty_pesan) > 0)
    if (hasFilledItems) return

    if (s && s.bahan_baku_ids && s.bahan_baku_ids.length > 0) {
      const newItems = s.bahan_baku_ids.map(bId => {
        const bahan = bahanList.find(b => b.id === bId)
        return {
          bahan_baku_id: bId,
          item_description: '',
          satuan_ad_hoc: '',
          qty_pesan: '',
          harga_pesan: bahan?.harga_beli ? String(bahan.harga_beli) : ''
        }
      })
      setItems(newItems)
    } else {
      setItems([{ bahan_baku_id: '', item_description: '', satuan_ad_hoc: '', qty_pesan: '', harga_pesan: '' }])
    }
  }

  function handleBahanChange(idx: number, bahanId: string) {
    const bahan = bahanList.find(b => b.id === bahanId)
    setItems(prev => prev.map((it, i) =>
      i === idx ? {
        ...it,
        bahan_baku_id: bahanId,
        harga_pesan: bahan?.harga_beli ? String(bahan.harga_beli) : it.harga_pesan,
      } : it
    ))
  }

  function addItem() {
    setItems(prev => [...prev, { bahan_baku_id: '', item_description: '', satuan_ad_hoc: '', qty_pesan: '', harga_pesan: '' }])
  }

  function removeItem(idx: number) {
    setItems(prev => prev.filter((_, i) => i !== idx))
  }

  function updateItem(idx: number, field: keyof ItemRow, value: string) {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: value } : it))
  }

  const totalEstimasi = items.reduce((s, it) =>
    s + (parseFloat(it.qty_pesan) || 0) * (parseFloat(it.harga_pesan) || 0), 0)

  const isValid = (supplierNama.trim() || supplierId) &&
    items.every(it => (it.bahan_baku_id && it.bahan_baku_id !== 'ad_hoc' || (it.bahan_baku_id === 'ad_hoc' && it.item_description?.trim() && it.satuan_ad_hoc?.trim())) && parseFloat(it.qty_pesan) > 0) &&
    items.length > 0

  const usedBahanIds = new Set(items.map(i => i.bahan_baku_id).filter(id => id && id !== 'ad_hoc'))

  async function handleSubmit(status: POStatus) {
    if (!isValid) return
    const nama = supplierNama.trim() || suppliers.find(s => s.id === supplierId)?.nama || ''
    await createPO.mutateAsync({
      supplier_id: supplierId || null,
      supplier_nama: nama,
      tanggal_po: tanggalPo,
      status: status,
      catatan: catatan.trim() || null,
      items: items
        .filter(it => (it.bahan_baku_id && it.bahan_baku_id !== 'ad_hoc' && parseFloat(it.qty_pesan) > 0) || (it.bahan_baku_id === 'ad_hoc' && it.item_description?.trim() && parseFloat(it.qty_pesan) > 0))
        .map(it => ({
          bahan_baku_id: it.bahan_baku_id === 'ad_hoc' ? null : it.bahan_baku_id,
          item_description: it.bahan_baku_id === 'ad_hoc' ? it.item_description : null,
          satuan_ad_hoc: it.bahan_baku_id === 'ad_hoc' ? it.satuan_ad_hoc : null,
          qty_pesan: parseFloat(it.qty_pesan),
          harga_pesan: parseFloat(it.harga_pesan) || 0,
        })),
    })
    router.push('/pembelian')
  }

  return (
    <div className="space-y-6 animate-fade-in pb-12 font-sans">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button 
          onClick={() => router.back()} 
          className="p-2.5 rounded-2xl bg-white border border-suka-brown/15 hover:bg-suka-cream text-suka-brown/70 hover:text-suka-brown transition-all shadow-2xs cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <PageHeader 
          title="Buat Purchase Order Baru" 
          description="Formulir pengadaan barang untuk diterbitkan ke supplier atau diajukan ke finance."
        />
      </div>

      {prefilledCount > 0 && (
        <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center gap-2.5">
          <ShoppingCart className="w-4 h-4 text-suka-orange shrink-0" />
          <span>
            <strong>{prefilledCount} bahan baku</strong> otomatis dimuat dari halaman <strong>Perlu Dibeli</strong>. Silakan pilih Supplier dan sesuaikan qty atau harga bila perlu.
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner className="w-8 h-8 text-suka-orange" /></div>
      ) : (
        <>
          {/* Info PO */}
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-suka-brown/10 shadow-sm p-5 sm:p-6 space-y-5">
            <h2 className="font-bold text-suka-brown text-sm uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-suka-orange" />
              Informasi Pengadaan &amp; Vendor
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-suka-brown/70 mb-1.5 uppercase tracking-wider">Tanggal PO *</label>
                <input type="date" value={tanggalPo} onChange={e => setTanggalPo(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-suka-ink bg-suka-cream/30 border border-suka-brown/15 rounded-2xl focus:outline-none focus:border-suka-orange focus:bg-white transition-all" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-suka-brown/70 mb-1.5 uppercase tracking-wider">Supplier / Vendor *</label>
                <select value={supplierId} onChange={e => handleSupplierChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-suka-brown bg-suka-cream/30 border border-suka-brown/15 rounded-2xl focus:outline-none focus:border-suka-orange focus:bg-white transition-all cursor-pointer">
                  <option value="">— Pilih supplier terdaftar —</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.nama}</option>)}
                </select>
                {supplierId && (() => {
                  const selectedSup = suppliers.find(s => s.id === supplierId)
                  const termin = selectedSup?.termin_hari
                  return (
                    <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-suka-brown">
                      <span className="text-suka-brown/60">Termin Pembayaran:</span>
                      <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider ${
                        termin && termin > 0 ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}>
                        {termin && termin > 0 ? `TOP ${termin} Hari` : 'Cash On Delivery (COD)'}
                      </span>
                    </div>
                  )
                })()}
              </div>
            </div>

            {!supplierId && (
              <div>
                <label className="block text-[11px] font-bold text-suka-brown/70 mb-1.5 uppercase tracking-wider">
                  Nama Supplier Manual (jika belum terdaftar)
                </label>
                <input type="text" value={supplierNama} onChange={e => setSupplierNama(e.target.value)}
                  placeholder="Contoh: Pak Budi Sayur Segar"
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-suka-ink bg-suka-cream/30 border border-suka-brown/15 rounded-2xl focus:outline-none focus:border-suka-orange focus:bg-white transition-all" />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-suka-brown/70 mb-1.5 uppercase tracking-wider">Catatan Pengiriman / Khusus (opsional)</label>
              <textarea value={catatan} onChange={e => setCatatan(e.target.value)} rows={2}
                placeholder="Instruksi pengiriman ke outlet Bogor, nomor kontak penerima, dll."
                className="w-full px-3.5 py-2.5 text-xs font-medium text-suka-ink bg-suka-cream/30 border border-suka-brown/15 rounded-2xl focus:outline-none focus:border-suka-orange focus:bg-white transition-all resize-none" />
            </div>
          </div>

          {/* Items */}
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-suka-brown/10 shadow-sm p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-suka-brown text-sm uppercase tracking-wider flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-suka-orange" />
                Rincian Item Bahan Baku ({items.length})
              </h2>
              <button onClick={addItem}
                className="flex items-center gap-1.5 text-xs font-bold text-suka-orange hover:text-suka-brown bg-suka-orange/10 px-3 py-1.5 rounded-xl border border-suka-orange/20 transition-all active:scale-95 cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Item</span>
              </button>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => {
                const bahan = bahanList.find(b => b.id === item.bahan_baku_id)
                const subtotal = (parseFloat(item.qty_pesan) || 0) * (parseFloat(item.harga_pesan) || 0)
                return (
                  <div key={idx} className="flex flex-col sm:flex-row gap-3 p-3.5 bg-suka-cream/20 rounded-2xl border border-suka-brown/10 hover:border-suka-orange/30 transition-all">
                    <div className="flex-1 flex flex-col gap-2">
                      <select
                        value={item.bahan_baku_id}
                        onChange={e => handleBahanChange(idx, e.target.value)}
                        className="w-full px-3 py-2 text-xs font-semibold text-suka-brown bg-white border border-suka-brown/15 rounded-xl focus:outline-none focus:border-suka-orange cursor-pointer"
                      >
                        <option value="">— Pilih bahan baku —</option>
                        {bahanList
                          .filter(b => !usedBahanIds.has(b.id) || b.id === item.bahan_baku_id)
                          .map(b => <option key={b.id} value={b.id}>{b.nama} ({b.satuan})</option>)}
                        <option value="ad_hoc">+ Item Lainnya (Ad-Hoc)</option>
                      </select>
                      {item.bahan_baku_id === 'ad_hoc' && (
                        <div className="flex gap-2 animate-fade-in">
                          <input type="text"
                            value={item.item_description || ''}
                            onChange={e => updateItem(idx, 'item_description', e.target.value)}
                            placeholder="Nama Barang Lainnya"
                            className="flex-1 px-3 py-2 text-xs font-medium text-suka-ink bg-white border border-suka-brown/15 rounded-xl focus:outline-none focus:border-suka-orange"
                          />
                          <input type="text"
                            value={item.satuan_ad_hoc || ''}
                            onChange={e => updateItem(idx, 'satuan_ad_hoc', e.target.value)}
                            placeholder="Satuan (cth: pcs)"
                            className="w-32 px-3 py-2 text-xs font-medium text-suka-ink bg-white border border-suka-brown/15 rounded-xl focus:outline-none focus:border-suka-orange"
                          />
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      <div className="w-28">
                        <input type="number" min="0.01" step="0.01"
                          value={item.qty_pesan} onChange={e => updateItem(idx, 'qty_pesan', e.target.value)}
                          placeholder={`Qty${bahan ? ` (${bahan.satuan})` : ''}`}
                          className="w-full px-3 py-2 text-xs font-bold text-suka-ink bg-white border border-suka-brown/15 rounded-xl focus:outline-none focus:border-suka-orange text-right tabular-nums" />
                      </div>
                      <div className="w-36">
                        <input type="number" min="0"
                          value={item.harga_pesan} onChange={e => updateItem(idx, 'harga_pesan', e.target.value)}
                          placeholder="Harga/unit (Rp)"
                          className="w-full px-3 py-2 text-xs font-bold text-suka-ink bg-white border border-suka-brown/15 rounded-xl focus:outline-none focus:border-suka-orange text-right tabular-nums" />
                      </div>
                      <div className="w-32 text-right text-xs font-bold text-suka-brown tabular-nums">
                        {subtotal > 0 ? rupiah(subtotal) : '—'}
                      </div>
                      <button onClick={() => removeItem(idx)} disabled={items.length === 1}
                        className="p-2 text-suka-brown/40 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex justify-between items-center p-4 bg-suka-cream/50 rounded-2xl border border-suka-brown/10">
              <span className="text-xs font-bold text-suka-brown/70 uppercase tracking-wider">Total Estimasi Nilai PO</span>
              <span className="text-lg sm:text-xl font-bold text-suka-brown tabular-nums">{rupiah(totalEstimasi)}</span>
            </div>
          </div>

          {createPO.isError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-2xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span className="text-xs font-bold">{(createPO.error as Error).message}</span>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button onClick={() => router.back()}
              className="flex-1 py-3 border border-suka-brown/20 rounded-2xl font-bold text-xs text-suka-brown/70 hover:bg-white transition-colors cursor-pointer">
              Batal
            </button>
            <button onClick={() => handleSubmit('draft')} disabled={!isValid || createPO.isPending}
              className="flex-1 py-3 bg-white border border-suka-brown text-suka-brown rounded-2xl font-bold text-xs hover:bg-suka-cream active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm cursor-pointer">
              {createPO.isPending ? <Spinner className="w-4 h-4 text-suka-brown" /> : <Check className="w-4 h-4" />}
              <span>Simpan Draft</span>
            </button>
            <button onClick={() => handleSubmit('menunggu_approval_finance')} disabled={!isValid || createPO.isPending}
              className="flex-[1.5] py-3 bg-gradient-to-r from-suka-brown to-suka-ink text-white rounded-2xl font-bold text-xs hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-md shadow-suka-brown/20 cursor-pointer">
              {createPO.isPending ? <Spinner className="w-4 h-4 text-white" /> : <ShoppingCart className="w-4 h-4" />}
              <span>Buat &amp; Ajukan PO</span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}



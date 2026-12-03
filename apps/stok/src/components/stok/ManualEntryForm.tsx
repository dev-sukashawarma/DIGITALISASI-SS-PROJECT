'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, X } from 'lucide-react'
import { Card, Button, Input, Select } from '@suka/design-system'
import { useBahanBaku } from '@/hooks/useBahanBaku'
import { useLedgerActions } from '@/hooks/useLedger'
import { useStokBalance } from '@/hooks/useStokBalance'
import { createClient } from '@/lib/supabase'
import { submitWasteReport } from '@/app/actions/waste'
import { formatTriUnitSaldoAdaptive, convertBesarToGram } from '@/lib/format/compositeUnit'
import { WASTE_REASONS, isValidWasteReason } from '@/lib/wasteReasons'
import { PilihVendorBahan } from '@/components/permintaan/PilihVendorBahan'
import { alokasiAwal, type Alokasi, type SaldoVendor } from '@/lib/stok/alokasiVendor'
import {
  GUDANG_PUSAT_ID, alokasiEfektif, validasiPenyesuaianVendor, itemRpcPenyesuaian, bolehPenyesuaianVendor,
} from '@/lib/stok/penyesuaianVendor'
import { useAuth } from '@suka/auth'

const TIPE_OPTIONS = [
  { value: 'waste', label: 'Waste (buang)' },
  { value: 'adjustment', label: 'Penyesuaian' },
  { value: 'transfer_keluar', label: 'Transfer Keluar' },
] as const

export interface DraftItem {
  id: string
  bahanBakuId: string
  bahanBakuNama: string
  satuan: string
  tipe: 'waste' | 'adjustment' | 'transfer_keluar'
  targetSaldo?: number
  existingSaldo?: number
  delta?: number
  qtyInput?: string
  selectedUnitType?: 'besar' | 'tengah' | 'kecil'
  finalQty?: number
  file?: File | null
  catatanItem?: string
  /** Alasan waste (salah satu WASTE_REASONS). Hanya untuk tipe 'waste'. */
  wasteReason?: string
  summaryText: string
  adjDirection?: 'in' | 'out'
  /**
   * Berapa kali lipat entri ini dibanding stok terpasang saat ditambahkan.
   * Peringatan di area input hilang begitu item pindah ke daftar; tanpa ini
   * tombol "Simpan Semua Entri" tak punya penghalang apa pun -- persis celah
   * yang meloloskan insiden FOIL 8 September 2026.
   * undefined bila stok awal 0 (rasio tak bermakna).
   */
  lipatStok?: number
  /** Pembagian per vendor (satuan BESAR, positif). Hanya bahan multi-vendor di Gudang Pusat. */
  vendorAlokasi?: Alokasi[]
}

export function ManualEntryForm({ outletId, createdBy }: { outletId: string; createdBy: string }) {
  const router = useRouter()
  const { bahanBaku } = useBahanBaku()
  const { addManualBatch, addPenyesuaianVendor } = useLedgerActions()
  const { balances } = useStokBalance(outletId)

  // Current selector state
  const [bahanBakuId, setBahanBakuId] = useState('')
  const [tipe, setTipe] = useState<'waste'|'adjustment'|'transfer_keluar'>('adjustment')
  const [qty, setQty] = useState('')
  const [catatan, setCatatan] = useState('')
  // Alasan waste TERPISAH dari `catatan`. Dulu keduanya berbagi satu state,
  // sehingga teks bebas yang diketik untuk tipe lain bisa menyeberang menjadi
  // "kategori" waste di laporan (nilai nyata yang lolos: 'Rusak', 'Basi dan
  // berubah warna'), dan item waste tanpa alasan jatuh ke literal 'Waste'.
  const [wasteReason, setWasteReason] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [selectedUnitType, setSelectedUnitType] = useState<'besar'|'tengah'|'kecil'>('besar')
  const [adjDirection, setAdjDirection] = useState<'in'|'out'>('in')

  // Draft list for multiple items
  const [draftItems, setDraftItems] = useState<DraftItem[]>([])

  // Vendor untuk bahan multi-vendor di Gudang Pusat. Penyesuaian/transfer keluar
  // tanpa vendor ditolak DB (migration 20260914100000), jadi form wajib memilih.
  const { outletStaff } = useAuth()
  const bolehVendor = bolehPenyesuaianVendor(outletStaff?.role as string | undefined)
  const isGudangPusat = outletId === GUDANG_PUSAT_ID
  const pakaiVendor = isGudangPusat && tipe !== 'waste'
  const [saldoVendor, setSaldoVendor] = useState<Record<string, SaldoVendor[]>>({})
  const [vendorGagal, setVendorGagal] = useState<string | null>(null)
  const [alokasi, setAlokasi] = useState<Alokasi[]>([])

  useEffect(() => {
    setAlokasi([])
    if (!isGudangPusat || !bahanBakuId || saldoVendor[bahanBakuId]) return
    let batal = false
    setVendorGagal(null)
    createClient()
      .rpc('saldo_vendor_gudang', { p_bahan_ids: [bahanBakuId] })
      .then(({ data, error }) => {
        if (batal) return
        if (error) { setVendorGagal(error.message); return }
        const rows = ((data ?? []) as { vendor_id: string; vendor_nama: string; sisa: number | null; aktif: boolean }[])
          .map(r => ({ vendor_id: r.vendor_id, vendor_nama: r.vendor_nama, sisa: Number(r.sisa ?? 0), aktif: r.aktif }))
        setSaldoVendor(prev => ({ ...prev, [bahanBakuId]: rows }))
      })
    return () => { batal = true }
    // saldoVendor sengaja tak jadi dependensi: cukup dimuat sekali per bahan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGudangPusat, bahanBakuId])

  const selectedBahan = bahanBaku.find(b => b.id === bahanBakuId)
  const bal = balances.find(b => b.bahan_baku_id === bahanBakuId)
  const existingSaldo = bal?.saldo ?? 0

  const needsReason = tipe === 'adjustment' || tipe === 'waste'
  const qtyNum = Number(qty)

  const isQtyValid = Boolean(bahanBakuId) && qty !== '' && !isNaN(qtyNum) && qtyNum > 0

  const qtyBesar = (() => {
    if (!selectedBahan || !isQtyValid) return 0
    if (selectedUnitType === 'kecil' && selectedBahan.faktor_tampilan) return qtyNum / selectedBahan.faktor_tampilan
    if (selectedUnitType === 'tengah' && selectedBahan.faktor_tengah) return qtyNum / selectedBahan.faktor_tengah
    return qtyNum
  })()
  const arahVendor = tipe === 'adjustment' && adjDirection === 'in' ? 'masuk' : 'keluar'
  const vendorsBahan = pakaiVendor && bahanBakuId ? saldoVendor[bahanBakuId] : undefined
  // Role yang tak berhak memang tak bisa membaca saldo vendor (RPC menolak).
  // Untuk mereka kegagalan muat tidak mengunci form — bahan satu-vendor tetap
  // bisa dicatat, bahan multi-vendor ditolak DB dengan pesan jelas.
  const vendorBelumSiap = pakaiVendor && Boolean(bahanBakuId) &&
    (bolehVendor ? (vendorGagal !== null || vendorsBahan === undefined) : (vendorsBahan === undefined && vendorGagal === null))
  const butuhVendor = (vendorsBahan?.length ?? 0) >= 2
  const vendorTakBerhak = butuhVendor && !bolehVendor
  const alokasiNow = alokasiEfektif(qtyBesar, alokasi)
  const galatVendor = butuhVendor && isQtyValid
    ? validasiPenyesuaianVendor(qtyBesar, arahVendor, alokasiNow, vendorsBahan!)
    : null

  // Ganti arah/tipe = pilihan vendor lama tidak berlaku (jangan sampai barang
  // masuk diam-diam tercatat ke vendor yang tadi terpilih untuk pengurangan).
  useEffect(() => { setAlokasi([]) }, [arahVendor, tipe])

  // Pengurangan: pilih otomatis vendor yang sisanya cukup. Penambahan: wajib dipilih manual.
  useEffect(() => {
    if (!butuhVendor || alokasi.length > 0 || arahVendor !== 'keluar' || !(qtyBesar > 0)) return
    const awal = alokasiAwal(qtyBesar, vendorsBahan!)
    if (awal.length) setAlokasi(awal)
  }, [butuhVendor, arahVendor, qtyBesar, alokasi.length, vendorsBahan])

  const isCurrentValid = isQtyValid && !vendorBelumSiap && !vendorTakBerhak && galatVendor === null

  // Pratinjau hasil sebelum disimpan. Pemilih satuan sudah lama ada di form
  // ini; yang TIDAK ada adalah tampilan apa yang benar-benar akan tercatat.
  //
  // Insiden 8 September 2026: penerimaan 1.000 Roll FOIL diketik saat pemilih
  // satuan masih di default "Dus" (satuan FOIL baru berubah Roll -> Dus pagi
  // itu juga). Tercatat 48.000 Roll -- Rp413,6 juta stok hantu, dan tak ada
  // satu pun layar yang menunjukkannya sebelum tombol simpan ditekan.
  // Operator bahkan sempat menyadari salah OUTLET dan membatalkannya; yang
  // tak terlihat justru satuannya.
  //
  // Sengaja memakai rumus yang SAMA PERSIS dengan createDraftItemFromCurrentState
  // di bawah -- pratinjau yang memakai jalur hitung sendiri akan berbohong
  // tepat ketika paling dibutuhkan.
  const preview = (() => {
    if (!selectedBahan || !isCurrentValid) return null

    let besar = qtyNum
    if (selectedUnitType === 'kecil' && selectedBahan.faktor_tampilan) {
      besar = qtyNum / selectedBahan.faktor_tampilan
    } else if (selectedUnitType === 'tengah' && selectedBahan.faktor_tengah) {
      besar = qtyNum / selectedBahan.faktor_tengah
    }

    const ledger = (bal?.saldo_is_gram)
      ? convertBesarToGram(besar, selectedBahan)
      : besar

    const menambah = tipe === 'adjustment' ? adjDirection === 'in' : false
    const sesudah = menambah ? existingSaldo + ledger : existingSaldo - ledger

    // Rasio terhadap stok yang ada. Bukan aturan baku, hanya pemantik
    // perhatian: perubahan yang berlipat-lipat dari stok terpasang hampir
    // selalu salah pilih satuan, bukan pergerakan barang sungguhan.
    const lipat = existingSaldo > 0 ? ledger / existingSaldo : null

    const satuanTerpilih =
      selectedUnitType === 'besar'
        ? selectedBahan.satuan
        : selectedUnitType === 'tengah'
          ? (selectedBahan.satuan_tengah ?? selectedBahan.satuan)
          : (selectedBahan.satuan_kecil ?? selectedBahan.satuan)

    return { ledger, sesudah, menambah, lipat, satuanTerpilih }
  })()

  const formatSaldo = (n: number) =>
    selectedBahan
      ? formatTriUnitSaldoAdaptive(
          n,
          bal?.saldo_is_gram ?? false,
          selectedBahan.satuan,
          selectedBahan.satuan_tengah,
          selectedBahan.faktor_tengah,
          selectedBahan.satuan_kecil,
          selectedBahan.faktor_tampilan
        )
      : String(n)

  // Alasan yang wajib diisi berbeda per tipe: waste memakai dropdown
  // (wasteReason), tipe lain memakai teks bebas (catatan).
  const currentReasonFilled = tipe === 'waste' ? wasteReason !== '' : catatan.trim() !== ''

  const isFormSubmittable = draftItems.length > 0 || (Boolean(bahanBakuId) && isCurrentValid && (!needsReason || currentReasonFilled))

  function createDraftItemFromCurrentState(): DraftItem | null {
    if (!bahanBakuId || !selectedBahan) return null

    let finalQty = Number(qty)
    if (isNaN(finalQty) || finalQty <= 0) return null

    let unitName = selectedBahan.satuan as string
    if (selectedUnitType === 'kecil' && selectedBahan.faktor_tampilan) {
      finalQty = finalQty / selectedBahan.faktor_tampilan
      unitName = (selectedBahan.satuan_kecil ?? selectedBahan.satuan) as string
    } else if (selectedUnitType === 'tengah' && selectedBahan.faktor_tengah) {
      finalQty = finalQty / selectedBahan.faktor_tengah
      unitName = (selectedBahan.satuan_tengah ?? selectedBahan.satuan) as string
    }

    // finalQty di atas SELALU besar-scale (dibagi faktor_tampilan/faktor_tengah
    // bila kecil/tengah dipilih). existingSaldo = bal?.saldo mentah -- kalau
    // baris ini sudah "meloncat" ke gram (bal.saldo_is_gram=true), delta yang
    // ditulis ke ledger_stok (dan dijumlahkan ke existingSaldo untuk preview
    // "Target") HARUS ikut dikonversi ke gram-scale dulu, atau tersimpan
    // dengan besaran salah faktor konversi (mis. "+350 Pack" tersimpan
    // sebagai +350 baris gram = +350 Lembar, bukan +7000 Lembar).
    const finalQtyLedgerScale = (bal?.saldo_is_gram)
      ? convertBesarToGram(finalQty, selectedBahan)
      : finalQty

    // Dibawa serta ke daftar supaya peringatannya tidak menguap saat item
    // dipindahkan. Rasio dihitung terhadap stok saat item ditambahkan.
    const lipatStok = existingSaldo > 0 ? finalQtyLedgerScale / existingSaldo : undefined

    if (tipe === 'adjustment') {
      const delta = adjDirection === 'in' ? finalQtyLedgerScale : -finalQtyLedgerScale
      const targetSaldo = existingSaldo + delta

      const text = `Penyesuaian: ${adjDirection === 'in' ? 'Penambahan' : 'Pengurangan'} ${qty} ${unitName} -> Target: ${formatTriUnitSaldoAdaptive(
        targetSaldo,
        bal?.saldo_is_gram ?? false,
        selectedBahan.satuan,
        selectedBahan.satuan_tengah,
        selectedBahan.faktor_tengah,
        selectedBahan.satuan_kecil,
        selectedBahan.faktor_tampilan
      )}`

      return {
        id: Math.random().toString(36).slice(2),
        bahanBakuId,
        bahanBakuNama: selectedBahan.nama,
        satuan: selectedBahan.satuan,
        tipe: 'adjustment',
        targetSaldo,
        existingSaldo,
        delta,
        qtyInput: qty,
        selectedUnitType,
        finalQty,
        summaryText: text,
        catatanItem: catatan,
        adjDirection,
        lipatStok,
        vendorAlokasi: butuhVendor ? alokasiNow : undefined,
      }
    } else {
      // Waste/transfer_keluar sama-sama butuh finalQtyLedgerScale (bukan
      // finalQty besar-scale mentah) sebagai qty yang benar-benar dikurangi --
      // finalQty tetap dipakai apa adanya di teks ringkasan (murni tampilan).
      const text = `${qty} ${unitName} (${finalQty} ${selectedBahan.satuan})`

      return {
        id: Math.random().toString(36).slice(2),
        bahanBakuId,
        bahanBakuNama: selectedBahan.nama,
        satuan: selectedBahan.satuan,
        tipe,
        qtyInput: qty,
        selectedUnitType,
        finalQty,
        delta: finalQtyLedgerScale,
        file,
        summaryText: text,
        catatanItem: catatan,
        wasteReason: tipe === 'waste' ? wasteReason : undefined,
        lipatStok,
        vendorAlokasi: butuhVendor && tipe === 'transfer_keluar' ? alokasiNow : undefined,
      }
    }
  }

  function handleAddItem() {
    // Alasan waste divalidasi DI SINI, bukan hanya saat submit: dulu item bisa
    // masuk daftar dengan alasan kosong, lalu `isFormSubmittable` melompatinya
    // karena cabang `draftItems.length > 0`, dan submit mengarang 'Waste'.
    if (tipe === 'waste' && wasteReason === '') {
      setErrorMsg('Pilih alasan waste terlebih dahulu sebelum menambahkan item.')
      return
    }

    const newItem = createDraftItemFromCurrentState()
    if (!newItem) {
      setErrorMsg('Pilih bahan baku dan ubah kuantitas / penyesuaian terlebih dahulu.')
      return
    }

    if (newItem.vendorAlokasi?.length && vendorsBahan) {
      const nama = (id: string) => vendorsBahan.find(v => v.vendor_id === id)?.vendor_nama ?? id
      newItem.summaryText += ` · Vendor: ${newItem.vendorAlokasi.map(a => `${nama(a.vendor_id)} ${a.qty}`).join(', ')}`
    }
    setDraftItems(prev => [...prev, newItem])
    setBahanBakuId('')
    setQty('')
    setFile(null)
    setAlokasi([])
    setErrorMsg(null)
  }

  function handleRemoveItem(id: string) {
    setDraftItems(prev => prev.filter(item => item.id !== id))
  }

  async function submit() {
    setBusy(true)
    setErrorMsg(null)

    const itemsToSubmit: DraftItem[] = [...draftItems]

    if (bahanBakuId && isCurrentValid) {
      const currentItem = createDraftItemFromCurrentState()
      if (currentItem) {
        itemsToSubmit.push(currentItem)
      }
    }

    if (itemsToSubmit.length === 0) {
      setErrorMsg('Pilih bahan baku dan tentukan kuantitas / penyesuaian terlebih dahulu.')
      setBusy(false)
      return
    }

    const wasteWithoutFile = itemsToSubmit.find(i => i.tipe === 'waste' && !i.file)
    if (wasteWithoutFile) {
      setErrorMsg(`Foto bukti harus diunggah untuk laporan waste item: ${wasteWithoutFile.bahanBakuNama}`)
      setBusy(false)
      return
    }

    // Pertahanan lapis kedua atas kolom kategori. Sebelum ini, item waste tanpa
    // alasan diam-diam dikirim sebagai literal 'Waste' dan mencemari laporan.
    const wasteWithoutReason = itemsToSubmit.find(
      i => i.tipe === 'waste' && !isValidWasteReason(i.wasteReason ?? '')
    )
    if (wasteWithoutReason) {
      setErrorMsg(`Alasan waste belum dipilih untuk item: ${wasteWithoutReason.bahanBakuNama}`)
      setBusy(false)
      return
    }

    try {
      const wasteItems = itemsToSubmit.filter(i => i.tipe === 'waste')
      const nonWasteItems = itemsToSubmit.filter(i => i.tipe !== 'waste')

      for (const w of wasteItems) {
        if (w.file) {
          const supabase = createClient()
          const ext = w.file.name.split('.').pop()
          const fileName = `${outletId}/${w.bahanBakuId}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`

          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('waste_evidence')
            .upload(fileName, w.file)

          if (uploadError) throw new Error('Gagal mengunggah foto waste: ' + uploadError.message)

          const photoUrl = supabase.storage.from('waste_evidence').getPublicUrl(uploadData.path).data.publicUrl

          // qty SELALU besar-scale mentah (bukan w.delta) -- stok_waste_reports
          // punya SATU-SATUNYA jalur ke ledger_stok (process_waste_report_approval
          // trigger saat admin approve), dan WasteModal.tsx (jalur laporan waste
          // lain, tak lewat form ini) JUGA mengirim besar-scale mentah tanpa
          // konversi apa pun. Konversi skala HARUS terjadi sekali di trigger DB
          // itu (titik temu kedua jalur), bukan di sini -- kalau di sini JUGA
          // dikonversi, entri dari form ini akan dikonversi dua kali begitu
          // trigger diperbaiki (2026-08-04 §4).
          const wasteRes = await submitWasteReport({
            outlet_id: outletId,
            bahan_baku_id: w.bahanBakuId,
            qty: w.finalQty ?? 0,
            // Kategori murni dari dropdown — TANPA fallback ke teks bebas atau
            // literal karangan. Dijamin terisi oleh guard di atas.
            reason: w.wasteReason!,
            photo_url: photoUrl
          })
          if (!wasteRes.success) {
            throw new Error(wasteRes.error || 'Gagal menyimpan laporan waste')
          }
        }
      }

      const vendorItems = nonWasteItems.filter(i => i.vendorAlokasi?.length)
      const biasaItems = nonWasteItems.filter(i => !i.vendorAlokasi?.length)

      if (vendorItems.length > 0) {
        await addPenyesuaianVendor(vendorItems.flatMap(item =>
          itemRpcPenyesuaian(
            item.bahanBakuId,
            item.tipe as 'adjustment' | 'transfer_keluar',
            item.tipe === 'adjustment' && item.adjDirection === 'in' ? 'masuk' : 'keluar',
            item.vendorAlokasi!,
            item.catatanItem || catatan,
          )))
      }

      if (biasaItems.length > 0) {
        const batchPayload = biasaItems.map(item => ({
          bahanBakuId: item.bahanBakuId,
          tipe: item.tipe,
          qtyAbs: Math.abs(item.delta ?? item.finalQty ?? 0),
          catatan: item.catatanItem || catatan,
          signedOverride: item.tipe === 'adjustment' ? item.delta : undefined
        }))

        await addManualBatch(outletId, createdBy, catatan, batchPayload)
      }

      router.push('/stok/ledger')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="p-6 border border-suka-border/45 rounded-2xl shadow-[0px_4px_12px_rgba(144,77,0,0.03)] space-y-5 bg-white">
      <div className="flex flex-col gap-2">
        <label className="text-xs font-bold text-suka-text-muted/75 uppercase tracking-wide">Tipe Transaksi</label>
        <div className="grid grid-cols-3 gap-2">
          {TIPE_OPTIONS.map(o => {
            const isActive = tipe === o.value;
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => setTipe(o.value)}
                className={`py-2 px-3 rounded-xl font-bold text-xs uppercase tracking-wider text-center transition-all duration-150 cursor-pointer shadow-sm active:scale-95 ${
                  isActive
                    ? 'bg-suka-brown border border-suka-brown text-white'
                    : 'bg-white border border-suka-border/40 text-suka-brown/80 hover:bg-suka-surface-warm/50'
                }`}
              >
                {o.label.split(' ')[0]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-bold text-suka-text-muted/75 uppercase tracking-wide">Pilih Bahan Baku</label>
        <Select
          value={bahanBakuId}
          onChange={(newId) => {
            setBahanBakuId(newId)
            setSelectedUnitType('besar')
          }}
          placeholder="Pilih bahan baku..."
          searchPlaceholder="Cari bahan baku..."
          aria-label="Pilih Bahan Baku"
          triggerClassName="border-suka-border/40 px-4 py-2.5 text-suka-text font-medium shadow-sm"
          options={bahanBaku.map((b) => ({
            value: b.id,
            label: `${b.nama} (${b.satuan})`,
          }))}
        />
      </div>

      {bahanBakuId && selectedBahan && (
        <div className={`flex items-center justify-between px-4 py-2.5 rounded-xl border text-xs font-bold ${existingSaldo <= 0 ? 'bg-suka-danger-soft border-suka-danger/20 text-suka-danger' : 'bg-suka-success-soft border-[#93f997]/40 text-suka-success-deep'}`}>
          <span>Stok Existing System</span>
          <span>
            {formatTriUnitSaldoAdaptive(
              existingSaldo,
              bal?.saldo_is_gram ?? false,
              selectedBahan.satuan,
              selectedBahan.satuan_tengah,
              selectedBahan.faktor_tengah,
              selectedBahan.satuan_kecil,
              selectedBahan.faktor_tampilan
            )}
          </span>
        </div>
      )}

      {bahanBakuId && tipe === 'adjustment' && selectedBahan && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold text-suka-text-muted/75 uppercase tracking-wide">Arah Penyesuaian</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAdjDirection('in')}
              className={`py-2 px-3 rounded-xl font-bold text-xs uppercase tracking-wider text-center transition-all duration-150 cursor-pointer shadow-sm active:scale-95 ${
                adjDirection === 'in'
                  ? 'bg-emerald-600 border border-emerald-600 text-white'
                  : 'bg-white border border-suka-border/40 text-suka-text-muted/80 hover:bg-emerald-50'
              }`}
            >
              + Penambahan Stok
            </button>
            <button
              type="button"
              onClick={() => setAdjDirection('out')}
              className={`py-2 px-3 rounded-xl font-bold text-xs uppercase tracking-wider text-center transition-all duration-150 cursor-pointer shadow-sm active:scale-95 ${
                adjDirection === 'out'
                  ? 'bg-rose-600 border border-rose-600 text-white'
                  : 'bg-white border border-suka-border/40 text-suka-text-muted/80 hover:bg-rose-50'
              }`}
            >
              - Pengurangan Stok
            </button>
          </div>
        </div>
      )}

      {bahanBakuId && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold text-suka-text-muted/75 uppercase tracking-wide">Kuantitas</label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              inputMode="decimal"
              placeholder="Qty"
              value={qty}
              onChange={e => setQty(e.target.value)}
              className="flex-1 px-4 py-2.5 border border-suka-border/40 rounded-xl bg-white text-xs text-suka-text placeholder-suka-text-muted/40 focus:outline-none focus:ring-1 focus:ring-suka-orange focus:border-suka-orange transition-all shadow-sm"
            />
            {selectedBahan && (
              <Select
                value={selectedUnitType}
                onChange={(val) => setSelectedUnitType(val as 'besar' | 'tengah' | 'kecil')}
                aria-label="Pilih Satuan"
                minMenuWidth={130}
                className="min-w-[110px] shrink-0"
                triggerClassName="px-4 py-2.5 border-suka-border/40 text-suka-text shadow-sm"
                options={[
                  { value: 'besar', label: selectedBahan.satuan },
                  ...(selectedBahan.satuan_tengah && selectedBahan.faktor_tengah
                    ? [{ value: 'tengah', label: selectedBahan.satuan_tengah }]
                    : []),
                  ...(selectedBahan.satuan_kecil && selectedBahan.faktor_tampilan
                    ? [{ value: 'kecil', label: selectedBahan.satuan_kecil }]
                    : []),
                ]}
              />
            )}
          </div>

          {preview && (
            <div
              className={`flex flex-col gap-1 px-4 py-2.5 rounded-xl border text-xs font-bold ${
                preview.lipat !== null && preview.lipat >= 10
                  ? 'bg-suka-danger-soft border-suka-danger/20 text-suka-danger'
                  : 'bg-suka-surface-tint border-suka-border/40 text-suka-text-muted'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span>Akan tercatat</span>
                <span className="text-right">
                  {preview.menambah ? '+' : '−'} {formatSaldo(preview.ledger)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 opacity-80">
                <span className="font-semibold">Stok setelah disimpan</span>
                <span className="text-right font-semibold">{formatSaldo(preview.sesudah)}</span>
              </div>
              {preview.lipat !== null && preview.lipat >= 10 && (
                <p className="pt-1 leading-snug font-semibold flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Jumlah ini {preview.lipat.toLocaleString('id-ID', { maximumFractionDigits: 0 })}× stok
                    yang ada sekarang. Periksa lagi pilihan satuannya di sebelah kolom angka — sekarang
                    terpilih <span className="underline">{preview.satuanTerpilih}</span>.
                  </span>
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {pakaiVendor && bahanBakuId && selectedBahan && (
        vendorTakBerhak ? (
          <p className="text-xs font-bold text-suka-danger bg-suka-danger-soft border border-suka-danger/20 p-3 rounded-xl">
            {selectedBahan.nama} punya lebih dari satu vendor. Penyesuaian bahan ini di Gudang Pusat
            hanya untuk kitchen, purchasing, admin, atau owner.
          </p>
        ) : vendorGagal && !bolehVendor ? null : vendorGagal ? (
          <p className="text-xs font-bold text-suka-danger bg-suka-danger-soft border border-suka-danger/20 p-3 rounded-xl">
            Gagal memuat vendor: {vendorGagal}. Muat ulang halaman sebelum menyimpan.
          </p>
        ) : vendorsBahan === undefined ? (
          <p className="text-xs font-medium text-suka-text-muted/60">Memuat vendor…</p>
        ) : butuhVendor ? (
          <div className="flex flex-col gap-1">
            <label className="text-xs font-bold text-suka-text-muted/75 uppercase tracking-wide">
              {arahVendor === 'masuk' ? 'Vendor barang masuk' : 'Dipotong dari vendor'}
            </label>
            <PilihVendorBahan
              vendors={vendorsBahan}
              satuan={selectedBahan.satuan}
              targetQty={qtyBesar}
              alokasi={alokasiNow}
              onChange={setAlokasi}
              galat={isQtyValid ? galatVendor : null}
              abaikanSisa={arahVendor === 'masuk'}
            />
          </div>
        ) : null
      )}

      {tipe === 'waste' && bahanBakuId && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold text-suka-text-muted/75 uppercase tracking-wide">Foto Bukti</label>
          <Input 
            type="file" 
            accept="image/*"
            capture="environment"
            onChange={e => setFile(e.target.files?.[0] || null)}
            className="px-4 py-2.5 border border-suka-border/40 rounded-xl bg-white text-xs text-suka-text placeholder-suka-text-muted/40 focus:outline-none focus:ring-1 focus:ring-suka-orange focus:border-suka-orange transition-all shadow-sm cursor-pointer"
            required
          />
          <p className="text-xs font-medium text-suka-text-muted/60">Upload foto fisik barang yang rusak/terbuang.</p>
        </div>
      )}

      {/* Button to add item to draft list */}
      {bahanBakuId && (
        <button
          type="button"
          disabled={!isCurrentValid}
          onClick={handleAddItem}
          className="w-full py-3 bg-suka-orange hover:bg-orange-600 active:scale-95 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-sm cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
        >
          + Tambah ke Daftar Item
        </button>
      )}

      {/* Draft Items List */}
      {draftItems.length > 0 && (
        <div className="border-t border-suka-border/40 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-suka-brown uppercase tracking-wide">
              Daftar Item Entri ({draftItems.length})
            </h3>
            <button
              type="button"
              onClick={() => setDraftItems([])}
              className="text-xs font-bold text-suka-danger hover:underline cursor-pointer"
            >
              Hapus Semua
            </button>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {draftItems.map((item, idx) => (
              <div
                key={item.id}
                className={`flex items-center justify-between p-3 rounded-xl text-xs ${
                  (item.lipatStok ?? 0) >= 10
                    ? 'bg-suka-danger-soft border border-suka-danger/30'
                    : 'bg-suka-surface-warm border border-suka-border/40'
                }`}
              >
                <div className="space-y-0.5 min-w-0 pr-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-suka-text truncate">{idx + 1}. {item.bahanBakuNama}</span>
                    <span
                      className={`text-xs font-extrabold uppercase px-1.5 py-0.5 rounded-md ${
                        item.tipe === 'adjustment'
                          ? 'bg-amber-100 text-amber-800'
                          : item.tipe === 'waste'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {item.tipe === 'adjustment' ? 'Penyesuaian' : item.tipe === 'waste' ? 'Waste' : 'Transfer'}
                    </span>
                  </div>
                  <p
                    className={`text-xs font-medium ${
                      (item.lipatStok ?? 0) >= 10
                        ? 'text-suka-danger font-semibold'
                        : 'text-suka-text-muted/80 truncate'
                    }`}
                  >
                    {item.summaryText}
                  </p>
                  {(item.lipatStok ?? 0) >= 10 && (
                    <p className="text-xs font-bold text-suka-danger leading-snug flex items-start gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        {item.lipatStok!.toLocaleString('id-ID', { maximumFractionDigits: 0 })}× stok yang ada
                        saat ditambahkan — periksa satuannya sebelum menyimpan.
                      </span>
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveItem(item.id)}
                  className="shrink-0 text-gray-400 hover:text-suka-danger p-1 font-bold transition-colors cursor-pointer text-sm"
                  title="Hapus Item"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label className="text-xs font-bold text-suka-text-muted/75 uppercase tracking-wide">
          {tipe === 'waste' ? 'Alasan Waste' : 'Keterangan'}
        </label>
        {tipe === 'waste' ? (
          <Select
            value={wasteReason}
            onChange={(val) => setWasteReason(val)}
            placeholder="Pilih alasan..."
            searchPlaceholder="Cari alasan waste..."
            aria-label="Alasan Waste"
            triggerClassName="px-4 py-2.5 border-suka-border/40 text-suka-text shadow-sm"
            options={WASTE_REASONS.map((r) => ({ value: r, label: r }))}
          />
        ) : (
          <Input
            placeholder={needsReason ? 'Alasan penyesuaian (wajib)' : 'Catatan tambahan'}
            value={catatan}
            onChange={e => setCatatan(e.target.value)}
            className="px-4 py-2.5 border border-suka-border/40 rounded-xl bg-white text-xs text-suka-text placeholder-suka-text-muted/40 focus:outline-none focus:ring-1 focus:ring-suka-orange focus:border-suka-orange transition-all shadow-sm"
          />
        )}
      </div>

      {errorMsg && <p className="text-xs font-bold text-suka-danger bg-suka-danger-soft border border-suka-danger/20 p-3 rounded-xl">{errorMsg}</p>}

      <Button
        disabled={!isFormSubmittable || busy}
        onClick={submit}
        className="w-full bg-suka-orange hover:bg-orange-600 active:bg-orange-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-sm text-xs uppercase tracking-wider active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
      >
        {busy
          ? 'Menyimpan…'
          : draftItems.length > 0
          ? `Simpan Semua Entri (${draftItems.length + (bahanBakuId && isCurrentValid ? 1 : 0)} Item)`
          : 'Simpan Entri'}
      </Button>
    </Card>
  )
}

'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useSuratJalanDetail } from '@/hooks/useSuratJalanDetail'
import { useFormattedDate } from '@/hooks/useFormattedDate'
import { SignatureFlow } from './SignatureFlow'
import { useAuth } from '@suka/auth'
import { createSupabaseBrowserClient } from '@suka/auth'
import { generatePDFContent, generateSuratJalanPDF, downloadPDF, fetchFotoAsBase64 } from '@/utils/generatePDF'
import { downloadSuratJalanExcel } from '@/utils/generateSuratJalanExcel'
import {
  ArrowLeft,
  FileText,
  Download,
  CheckCircle2,
  AlertTriangle,
  Printer,
  Eye,
  X,
  ShieldCheck,
  Store,
  Calendar,
  Copy,
  Check,
  Clock,
  QrCode,
  Info,
  Building2,
  FileCheck,
  HelpCircle,
  Ban,
  RefreshCw,
  Lock,
  Loader2,
  Bot
} from 'lucide-react'

import { toast } from 'sonner'
import { bisaLihatSemuaSj, isDriver } from '@/lib/peran'
import { BarisPelacakanSj } from '@/components/pelacakan/BarisPelacakanSj'
import { bisaLacakDriver } from '@/lib/peran'
import {
  ambilItemRusakTanpaKurang,
  ambilItemSelisihKurang,
  getLabelResolusiSelisih,
  OPSI_RESOLUSI_SELISIH,
  susunPayloadResolusiSj,
  type PilihanResolusiItem,
} from '@/lib/resolusiSelisihSj'

interface SaldoVendor {
  bahan_baku_id: string
  vendor_id: string
  vendor_nama: string
  sisa: number
  multi: boolean
  aktif: boolean
}

function FormattedDate({ iso, extended }: { iso: string | null | undefined; extended?: boolean }) {
  const text = useFormattedDate(
    iso,
    extended
      ? {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }
      : {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }
  )
  return <>{text}</>
}

function SignatureBlock({ title, sigs }: { title: string; sigs: any[] }) {
  return (
    <div className="bg-white/85 backdrop-blur-md border border-suka-orange/15 rounded-3xl p-5 shadow-xs space-y-3.5">
      <div className="flex justify-between items-center border-b border-suka-brown/10 pb-2.5">
        <p className="text-[10px] font-black text-suka-brown uppercase tracking-wider leading-none">
          {title}
        </p>
        <span className="text-[9px] font-black text-suka-orange bg-suka-orange/10 border border-suka-orange/20 px-2 py-0.5 rounded-full">
          {sigs.length} TTD Sah
        </span>
      </div>

      {sigs.length === 0 ? (
        <div className="py-5 text-center bg-[#fff8f1]/50 rounded-2xl border border-dashed border-suka-brown/15">
          <Clock size={16} className="mx-auto text-suka-gray-400 mb-1" />
          <p className="text-[10px] text-suka-gray-400 font-bold italic">
            Belum ada tanda tangan terverifikasi
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {sigs.map((s, i) => (
            <div
              key={i}
              className="flex items-center gap-3 p-2.5 bg-[#fff8f1] rounded-2xl border border-suka-brown/10 shadow-xs"
            >
              {s.signature_image ? (
                <img
                  src={s.signature_image}
                  alt={s.role}
                  className="h-10 w-16 bg-white border border-suka-brown/15 rounded-xl p-1 object-contain shrink-0 shadow-xs"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={20} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-suka-ink uppercase tracking-wide truncate">
                  {s.signed_by}
                </p>
                <p className="text-[9px] text-suka-gray-500 font-bold mt-0.5 truncate">
                  {s.role} &bull;{' '}
                  {new Date(s.signed_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function SuratJalanDetail({ id }: { id: string }) {
  const router = useRouter()
  const { outletStaff } = useAuth()
  const { data, loading, error, refetch } = useSuratJalanDetail(id)
  const [signatures, setSignatures] = useState<any[]>([])
  const [verifying, setVerifying] = useState(false)
  const [pdfHtml, setPdfHtml] = useState<string | null>(null)
  const [showPdfModal, setShowPdfModal] = useState(false)
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [showLx310Guide, setShowLx310Guide] = useState(false)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [copiedDoc, setCopiedDoc] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const [saldoVendor, setSaldoVendor] = useState<Record<string, SaldoVendor[]>>({})
  const [updatingVendorItem, setUpdatingVendorItem] = useState<string | null>(null)
  const [resolusiPilihan, setResolusiPilihan] = useState<Record<string, PilihanResolusiItem>>({})

  const itemSelisihList = useMemo(
    () => ambilItemSelisihKurang(data?.surat_jalan_item),
    [data?.surat_jalan_item]
  )
  const itemRusakList = useMemo(
    () => ambilItemRusakTanpaKurang(data?.surat_jalan_item),
    [data?.surat_jalan_item]
  )
  const validasiResolusi = useMemo(
    () => susunPayloadResolusiSj(itemSelisihList, resolusiPilihan),
    [itemSelisihList, resolusiPilihan]
  )

  const canCancelPO = ['kitchen', 'purchasing', 'admin', 'owner', 'developer'].includes(outletStaff?.role || '')

  useEffect(() => {
    if (data?.status !== 'draft') return
    const bahanIds = data?.surat_jalan_item?.map((it: any) => it.bahan_baku_id) || []
    if (bahanIds.length === 0) return

    const supabase = createSupabaseBrowserClient()
    supabase
      .rpc('saldo_vendor_gudang', { p_bahan_ids: bahanIds })
      .then(({ data: res, error: rpcErr }: { data: any[] | null; error: any }) => {
        if (rpcErr) {
          console.error('Gagal memuat saldo vendor:', rpcErr)
          return
        }
        const grouped: Record<string, SaldoVendor[]> = {}
        for (const row of res || []) {
          if (!grouped[row.bahan_baku_id]) grouped[row.bahan_baku_id] = []
          grouped[row.bahan_baku_id].push(row)
        }
        setSaldoVendor(grouped)
      })
  }, [data?.status, data?.surat_jalan_item])

  const handleUpdateVendor = async (itemId: string, vendorId: string) => {
    setUpdatingVendorItem(itemId)
    try {
      const supabase = createSupabaseBrowserClient()
      const { error: rpcErr } = await supabase.rpc('update_surat_jalan_item_vendor', {
        p_item_id: itemId,
        p_vendor_id: vendorId,
      })
      if (rpcErr) throw rpcErr
      toast.success('Vendor berhasil diperbarui')
      if (refetch) await refetch()
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengubah vendor')
    } finally {
      setUpdatingVendorItem(null)
    }
  }

  const unassignedMultiVendorItems = useMemo(() => {
    if (data?.status !== 'draft') return []
    return (data?.surat_jalan_item || []).filter((item: any) => {
      const vendors = saldoVendor[item.bahan_baku_id] || []
      const isMulti = vendors.length >= 2 || vendors.some((v) => v.multi)
      return isMulti && !item.vendor_id
    })
  }, [data?.status, data?.surat_jalan_item, saldoVendor])

  const handleCancelPO = async () => {
    setCancelling(true)
    try {
      const supabase = createSupabaseBrowserClient()
      const { data: res, error } = await supabase.rpc('batalkan_surat_jalan_draft', {
        p_surat_jalan_id: id,
        p_alasan: cancelReason.trim() || null,
      })
      if (error) throw error
      if (res && !res.success) {
        throw new Error(res.message || 'Gagal membatalkan PO')
      }
      toast.success(res?.message || 'PO draft berhasil dibatalkan')
      setShowCancelModal(false)
      router.push('/distribusi/surat-jalan')
    } catch (err: any) {
      toast.error(err?.message || 'Gagal membatalkan PO')
    } finally {
      setCancelling(false)
    }
  }

  useEffect(() => {
    if (data?.signatures) {
      setSignatures(data.signatures)
    }
  }, [data?.signatures])

  const buildItemsWithFoto = async (items: any[]) => {
    return Promise.all(
      items.map(async (item: any) => {
        const foto_base64 = item.foto_path ? await fetchFotoAsBase64(item.foto_path) : null

        const b = item.bahan_baku
        const distUnit = b?.satuan_distribusi || b?.satuan
        let factor = 1

        if (b && b.satuan_distribusi) {
          const dist = b.satuan_distribusi.toLowerCase().trim()
          const besar = (b.satuan || '').toLowerCase().trim()
          const st = b.satuan_tengah?.toLowerCase().trim()
          const sk = b.satuan_kecil?.toLowerCase().trim()

          if (dist !== besar) {
            if (st && b.faktor_tengah && (dist === st || (dist === 'bks' && st === 'bungkus') || (dist === 'bungkus' && st === 'bks'))) {
              factor = b.faktor_tengah
            } else if (sk && b.faktor_tampilan && (dist === sk || (dist === 'bks' && sk === 'bungkus') || (dist === 'bungkus' && sk === 'bks'))) {
              factor = b.faktor_tampilan
            } else if (dist === 'kg' && sk === 'gram' && b.faktor_tampilan) {
              factor = b.faktor_tampilan / 1000
            }
          }
        }

        return {
          ...item,
          nama: b?.nama,
          satuan: distUnit,
          kategori: b?.kategori,
          qty_dikirim: Math.round(item.qty_dikirim * factor),
          qty_terima: item.qty_terima != null ? Math.round(item.qty_terima * factor) : null,
          foto_base64,
        }
      })
    )
  }

  useEffect(() => {
    const isPusat = bisaLihatSemuaSj(outletStaff?.role)
    const isSentOrCompleted = data ? ['dikirim', 'dikirim_lengkap', 'diterima_sebagian', 'diterima_lengkap', 'selesai'].includes(data.status) : false
    const hideQR = !isPusat || !isSentOrCompleted

    const loadPdfHtml = async () => {
      if (data) {
        const items = await buildItemsWithFoto(data.surat_jalan_item)
        const htmlContent = await generatePDFContent(
          {
            id: data.id,
            document_number: data.document_number || `SJ-${data.id.substring(0, 8).toUpperCase()}`,
            outlet_name: data.outlets?.name || 'Unknown',
            sender_outlet: 'GUDANG PUSAT (HQ)',
            status: data.status,
            created_at: data.created_at,
            verification_url: `${window.location.origin}/distribusi/terima/${data.id}`,
            verification_code: data.verification_code,
            items,
            signatures: data.signatures || [],
            receipt_signatures: data.receipt_signatures || [],
          },
          { hideQR, copies: 3 }
        )
        setPdfHtml(htmlContent)
      }
    }
    loadPdfHtml()
  }, [data, outletStaff])

  const handleSignatureAdded = (newSignatures: any[]) => {
    setSignatures(newSignatures)
  }

  const handleSent = () => {
    toast.success('Surat Jalan berhasil dikirim!')
    router.push('/distribusi/surat-jalan')
  }

  const handleVerifyPusat = async () => {
    if (itemSelisihList.length > 0 && !validasiResolusi.valid) {
      toast.warning('Pilih resolusi selisih untuk setiap item yang kurang terima terlebih dahulu.')
      return
    }

    setVerifying(true)
    try {
      const supabase = createSupabaseBrowserClient()
      const { data: rpcRes, error: rpcErr } = await supabase.rpc('verifikasi_pusat_surat_jalan', {
        p_surat_jalan_id: id,
        p_resolusi: validasiResolusi.payload,
      })

      if (rpcErr) {
        // Fallback aman hanya jika tidak ada item selisih & RPC migrasi belum diterapkan
        if (itemSelisihList.length === 0 && rpcErr.code === 'PGRST202') {
          const { data: updRows, error: updErr } = await supabase
            .from('surat_jalan')
            .update({ status: 'selesai', updated_at: new Date().toISOString() })
            .eq('id', id)
            .in('status', ['diterima_lengkap', 'diterima_sebagian'])
            .select('id')
          if (updErr) throw updErr
          if (!updRows || updRows.length === 0) {
            throw new Error('Status Surat Jalan sudah berubah atau tidak memenuhi syarat verifikasi akhir.')
          }
        } else {
          throw rpcErr
        }
      }

      const jmlKembali = Number(rpcRes?.jumlah_kembali_gudang || 0)
      const jmlOutlet = Number(rpcRes?.jumlah_koreksi_outlet || 0)
      const ringkasanAksi: string[] = []
      if (jmlKembali > 0) ringkasanAksi.push(`${jmlKembali} item dikembalikan ke stok HQ`)
      if (jmlOutlet > 0) ringkasanAksi.push(`${jmlOutlet} item dikoreksi ke stok Outlet`)

      toast.success(
        ringkasanAksi.length > 0
          ? `Surat Jalan selesai (${ringkasanAksi.join(', ')})!`
          : 'Surat Jalan berhasil diverifikasi & diselesaikan oleh Pusat!'
      )
      setShowConfirmModal(false)
      setTimeout(() => window.location.reload(), 1000)
    } catch (err: any) {
      toast.error(`Gagal memverifikasi: ${err?.message || 'Error'}`)
    } finally {
      setVerifying(false)
    }
  }

  const handleDownloadPDF = async () => {
    if (!data) return
    const isPusat = bisaLihatSemuaSj(outletStaff?.role)
    const isSentOrCompleted = ['dikirim', 'dikirim_lengkap', 'diterima_sebagian', 'diterima_lengkap', 'selesai'].includes(data.status)
    const hideQR = !isPusat || !isSentOrCompleted

    try {
      toast.info('Menyiapkan file PDF Surat Jalan 3-Ply (14 x 12 cm)...')
      const items = await buildItemsWithFoto(data.surat_jalan_item)
      const pdfBlob = await generateSuratJalanPDF(
        {
          id: data.id,
          document_number: data.document_number || `SJ-${data.id.substring(0, 8).toUpperCase()}`,
          outlet_name: data.outlets?.name || 'Unknown',
          sender_outlet: 'GUDANG PUSAT (HQ)',
          status: data.status,
          created_at: data.created_at,
          verification_url: `${window.location.origin}/distribusi/terima/${data.id}`,
          verification_code: data.verification_code,
          items,
          signatures: data.signatures || [],
          receipt_signatures: data.receipt_signatures || [],
        },
        { hideQR, copies: 3 }
      )

      downloadPDF(`Surat-Jalan-3Ply-${data.document_number || data.id.substring(0, 8)}.pdf`, pdfBlob)
      toast.success('PDF 3-Ply (14x12 cm) berhasil diunduh!')
    } catch {
      toast.error('Gagal mengunduh file PDF')
    }
  }

  const handlePrintDotMatrix = async (copies = 1) => {
    if (!data) return
    const isPusat = bisaLihatSemuaSj(outletStaff?.role)
    const isSentOrCompleted = ['dikirim', 'dikirim_lengkap', 'diterima_sebagian', 'diterima_lengkap', 'selesai'].includes(data.status)
    const hideQR = !isPusat || !isSentOrCompleted
    try {
      toast.info(
        copies === 1
          ? 'Menyiapkan cetak langsung ke Epson LX-310 (1x Print Tembus NCR)...'
          : 'Menyiapkan cetak 3 rangkap...'
      )
      const items = await buildItemsWithFoto(data.surat_jalan_item)
      const htmlContent = await generatePDFContent(
        {
          id: data.id,
          document_number: data.document_number || `SJ-${data.id.substring(0, 8).toUpperCase()}`,
          outlet_name: data.outlets?.name || 'Unknown',
          sender_outlet: 'GUDANG PUSAT (HQ)',
          status: data.status,
          created_at: data.created_at,
          verification_url: `${window.location.origin}/distribusi/terima/${data.id}`,
          verification_code: data.verification_code,
          items,
          signatures: data.signatures || [],
          receipt_signatures: data.receipt_signatures || [],
        },
        { hideQR, copies: copies as any }
      )

      const iframe = document.createElement('iframe')
      iframe.style.position = 'fixed'
      iframe.style.right = '0'
      iframe.style.bottom = '0'
      iframe.style.width = '0'
      iframe.style.height = '0'
      iframe.style.border = '0'
      document.body.appendChild(iframe)

      const doc = iframe.contentWindow?.document
      if (doc) {
        doc.open()
        doc.write(htmlContent)
        doc.close()
        setTimeout(() => {
          iframe.contentWindow?.focus()
          iframe.contentWindow?.print()
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
          }, 1500)
        }, 300)
      }
    } catch {
      toast.error('Gagal mencetak ke printer')
    }
  }

  const handleDownloadExcel = async () => {
    if (!data) return
    try {
      toast.info('Membuat file Excel Surat Jalan...')
      await downloadSuratJalanExcel({
        documentNumber: data.document_number || `SJ-${data.id.substring(0, 8).toUpperCase()}`,
        outletName: data.outlets?.name || 'Unknown',
        createdAt: data.created_at,
        status: data.status,
        verificationCode: data.verification_code,
        items: data.surat_jalan_item,
      })
      toast.success('Excel berhasil diunduh!')
    } catch {
      toast.error('Gagal mengunduh file Excel')
    }
  }

  const handleCopyDoc = (docNum: string) => {
    navigator.clipboard.writeText(docNum)
    setCopiedDoc(true)
    toast.success(`No. SJ ${docNum} disalin ke clipboard!`)
    setTimeout(() => setCopiedDoc(false), 2000)
  }

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code)
    setCopiedCode(true)
    toast.success(`Kode Verifikasi ${code} disalin ke clipboard!`)
    setTimeout(() => setCopiedCode(false), 2000)
  }

  // Summary Metrics
  const totalItemCount = data?.surat_jalan_item?.length || 0
  const totalQtyDikirim = useMemo(() => {
    if (!data?.surat_jalan_item) return 0
    return data.surat_jalan_item.reduce((sum: number, it: any) => sum + (it.qty_dikirim || 0), 0)
  }, [data?.surat_jalan_item])

  if (loading) {
    return (
      <div className="flex flex-col min-h-screen justify-center items-center bg-[#fff8f1] text-suka-brown font-medium bg-grain relative">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-suka-orange mb-4" />
        <p className="text-xs font-black uppercase tracking-wider text-suka-brown animate-pulse">
          Memuat Detail Dokumen Logistik...
        </p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#fff8f1] flex items-center justify-center p-4 bg-grain">
        <div className="p-6 text-xs font-bold text-red-700 bg-white/90 border border-red-200 rounded-3xl max-w-md text-center shadow-lg space-y-3">
          <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mx-auto text-red-500">
            <AlertTriangle size={24} />
          </div>
          <h3 className="font-black text-sm text-suka-brown uppercase">Gagal Memuat Dokumen</h3>
          <p className="text-suka-gray-600">{error || 'Data surat jalan tidak ditemukan.'}</p>
          <button
            onClick={() => router.back()}
            className="mt-3 px-5 py-2.5 bg-suka-brown text-white rounded-xl font-black uppercase text-[10px] tracking-wider hover:bg-suka-ink cursor-pointer"
          >
            Kembali ke Daftar
          </button>
        </div>
      </div>
    )
  }

  const isPusatSender = ['kitchen', 'admin', 'admin_hr', 'spv', 'regional_manager', 'owner', 'purchasing', 'developer'].includes(
    outletStaff?.role || ''
  )

  const hasProblem = data.surat_jalan_item?.some(
    (it) => it.kondisi === 'rusak' || (it.qty_terima != null && it.qty_terima < it.qty_dikirim)
  )

  const docNumber = data.document_number || `SJ-${data.id.substring(0, 8).toUpperCase()}`

  // 4-Step Pipeline Status
  const getStepStatus = () => {
    if (data.status === 'dibatalkan') return 0
    if (data.status === 'draft') return 1
    if (data.status === 'dikirim' || data.status === 'dikirim_lengkap') return 2
    if (data.status === 'diterima_lengkap' || data.status === 'diterima_sebagian') return 3
    if (data.status === 'selesai') return 4
    return 1
  }
  const currentStep = getStepStatus()

  const statusBadge: Record<string, { label: string; style: string; dot: string }> = {
    draft: { label: 'Draft (Siap TTD)', style: 'bg-amber-500/10 text-amber-700 border-amber-500/20', dot: 'bg-amber-500' },
    dikirim: { label: 'Dalam Transit', style: 'bg-blue-500/10 text-blue-700 border-blue-500/20', dot: 'bg-blue-500 animate-pulse' },
    dikirim_lengkap: { label: 'Dalam Transit', style: 'bg-blue-500/10 text-blue-700 border-blue-500/20', dot: 'bg-blue-500 animate-pulse' },
    diterima_sebagian: { label: 'Tiba (Ada Selisih)', style: 'bg-orange-500/10 text-orange-700 border-orange-500/20', dot: 'bg-orange-500' },
    diterima_lengkap: { label: 'Tiba di Outlet', style: 'bg-purple-500/10 text-purple-700 border-purple-500/20', dot: 'bg-purple-500' },
    selesai: { label: 'Selesai & Valid', style: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20', dot: 'bg-emerald-500' },
    dibatalkan: { label: 'Dibatalkan', style: 'bg-rose-500/10 text-rose-700 border-rose-500/20', dot: 'bg-rose-500' },
  }

  const currentStatus = statusBadge[data.status] || {
    label: data.status,
    style: 'bg-gray-500/10 text-gray-700 border-gray-500/20',
    dot: 'bg-gray-400',
  }

  return (
    <div className="min-h-screen bg-[#fff8f1]/50 text-[#1e1b15] pb-32 relative overflow-hidden bg-grain select-none">
      {/* Ambient background glow */}
      <div className="absolute top-[-10%] right-[-10%] w-[55vw] h-[55vw] rounded-full bg-suka-orange/5 blur-[140px] pointer-events-none z-0 animate-blob-1" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[55vw] h-[55vw] rounded-full bg-suka-brown/5 blur-[140px] pointer-events-none z-0 animate-blob-2" />

      {/* Top Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-suka-brown/10 px-4 sm:px-8 py-3.5 flex justify-between items-center shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => router.back()}
            className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl bg-white border border-suka-orange/15 text-suka-orange hover:bg-suka-orange/5 active:scale-95 transition-all shadow-xs shrink-0 cursor-pointer"
            title="Kembali"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-black text-sm sm:text-base text-suka-brown uppercase tracking-wider font-display leading-none truncate">
                Detail Surat Jalan
              </h1>
              <span className={`inline-flex items-center gap-1 text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full border ${currentStatus.style}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${currentStatus.dot}`} />
                {currentStatus.label}
              </span>
            </div>
            <p className="text-[10px] text-suka-gray-500 font-bold mt-0.5 truncate">
              {docNumber} &bull; {data.outlets?.name || 'Outlet'}
            </p>
          </div>
        </div>

        {/* Header Action Suite */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => handlePrintDotMatrix(1)}
            className="px-3.5 py-2 bg-suka-orange hover:bg-orange-600 text-white rounded-xl font-black text-xs uppercase tracking-wider transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
            title="Cetak langsung ke Epson LX-310 (1x Lembar Tembus NCR)"
          >
            <Printer size={14} />
            <span className="hidden sm:inline">Cetak</span> LX-310
          </button>
          <button
            onClick={() => setShowPdfModal(true)}
            className="px-3.5 py-2 bg-white border border-suka-brown/20 text-suka-brown hover:bg-suka-brown/5 rounded-xl font-black text-xs uppercase tracking-wider transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
            title="Pratinjau Format Cetak 3-Ply 14x12 cm"
          >
            <Eye size={14} className="text-suka-orange" />
            <span className="hidden sm:inline">Pratinjau</span> 3-Ply
          </button>
          <button
            onClick={handleDownloadPDF}
            className="px-3.5 py-2 bg-suka-brown hover:bg-suka-ink text-white rounded-xl font-black text-xs uppercase tracking-wider transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
            title="Unduh File PDF 3 Rangkap"
          >
            <Download size={14} /> PDF
          </button>

          <button
            onClick={handleDownloadExcel}
            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl font-black text-xs uppercase tracking-wider transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
            title="Unduh Manifes Excel"
          >
            <Download size={14} /> Excel
          </button>

          {data.status === 'draft' && canCancelPO && (
            <button
              onClick={() => setShowCancelModal(true)}
              className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-black text-xs uppercase tracking-wider transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
              title="Batalkan Dokumen PO Draft"
            >
              <Ban size={14} className="text-rose-600" />
              <span className="hidden sm:inline">Batal</span> PO
            </button>
          )}

          {!isPusatSender && !isDriver(outletStaff?.role) && (data.status === 'dikirim' || data.status === 'dikirim_lengkap') && (
            <button
              onClick={() => router.push(`/distribusi/terima/${id}`)}
              className="px-4 py-2 bg-gradient-to-r from-suka-orange to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-md shadow-suka-orange/20 transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
            >
              📝 Verifikasi Sekarang
            </button>
          )}
        </div>
      </header>

      {/* Main 2-Column Responsive Container */}
      <main className="p-4 sm:p-8 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10">

        {/* LEFT COLUMN: Main Manifest & Tracking Pipeline (Span 8) */}
        <div className="lg:col-span-8 space-y-6">

          {/* 1. Document Hero & Shipment Route Card */}
          <div className="bg-white/85 backdrop-blur-md rounded-3xl border border-suka-brown/10 p-6 shadow-sm space-y-5">
            <BarisPelacakanSj
              sjId={id}
              statusSj={data.status}
              tampilan={bisaLacakDriver(outletStaff?.role) || isDriver(outletStaff?.role) ? 'pusat' : 'outlet'}
              tautPeta={bisaLacakDriver(outletStaff?.role)}
            />
            {/* Header info */}
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-suka-brown/10 pb-4">
              <div>
                <span className="text-[9px] font-black text-suka-gray-400 uppercase tracking-widest leading-none">
                  Nomor Surat Jalan Sah
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <h2 className="text-xl font-mono font-black text-suka-ink tracking-tight">
                    {docNumber}
                  </h2>
                  <button
                    onClick={() => handleCopyDoc(docNumber)}
                    className="p-1 rounded-lg bg-[#fff8f1] border border-suka-brown/10 text-suka-gray-600 hover:text-suka-orange transition-colors cursor-pointer"
                    title="Salin Nomor SJ"
                  >
                    {copiedDoc ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5 ${currentStatus.style}`}>
                  <span className={`w-2 h-2 rounded-full ${currentStatus.dot}`} />
                  {currentStatus.label}
                </span>
                {data.auto_verified_at && (
                  <span className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1.5 shadow-2xs">
                    <Bot size={13} className="text-purple-600" /> Auto-Verif Sistem
                  </span>
                )}
                {hasProblem && (
                  <span className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-red-50 text-red-700 border border-red-200 flex items-center gap-1">
                    <AlertTriangle size={13} /> Selisih Terdeteksi
                  </span>
                )}
              </div>

            </div>

            {/* 4-Step Interactive Logistics Pipeline Tracker or Cancelled Banner */}
            {data.status === 'dibatalkan' ? (
              <div className="py-3 px-4 bg-rose-50 rounded-2xl border border-rose-200 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 border border-rose-200">
                  <Ban size={20} />
                </div>
                <div>
                  <p className="text-xs font-black text-rose-800 uppercase tracking-wide">
                    Pengiriman Dibatalkan Pada Status Draft
                  </p>
                  <p className="text-[10px] text-rose-600 font-semibold">
                    Alur logistik dihentikan. Tidak ada pemotongan stok gudang pusat maupun penambahan stok outlet.
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-2">
                <p className="text-[9px] font-black text-suka-gray-400 uppercase tracking-widest mb-3 pl-0.5">
                  Status Alur Logistik:
                </p>
                <div className="grid grid-cols-4 gap-2 sm:gap-4 relative">
                  {[
                    { step: 1, label: '1. Draft & TTD', desc: 'Gudang & Supir' },
                    { step: 2, label: '2. Transit', desc: 'Armada Jalan' },
                    { step: 3, label: '3. Tiba Outlet', desc: 'Pengecekan Fisik' },
                    { step: 4, label: '4. Selesai', desc: 'Validasi Stok' },
                  ].map((s) => {
                    const isDone = currentStep >= s.step
                    const isCurrent = currentStep === s.step
                    return (
                      <div key={s.step} className="flex flex-col items-center text-center space-y-1">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs transition-all duration-300 shadow-xs ${
                            isDone
                              ? 'bg-suka-orange text-white ring-4 ring-suka-orange/20 scale-105'
                              : 'bg-gray-100 text-gray-400 border border-gray-200'
                          }`}
                        >
                          {isDone && currentStep > s.step ? <Check size={16} /> : s.step}
                        </div>
                        <p className={`text-[10px] font-black uppercase tracking-wider ${isCurrent ? 'text-suka-orange' : isDone ? 'text-suka-brown' : 'text-gray-400'}`}>
                          {s.label}
                        </p>
                        <p className="text-[8px] text-suka-gray-400 font-bold hidden sm:block">
                          {s.desc}
                        </p>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Origin & Destination Route Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-suka-brown/10">
              <div className="bg-[#fff8f1] p-4 rounded-2xl border border-suka-brown/10 space-y-1">
                <p className="text-[9px] font-black text-suka-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Building2 size={13} className="text-suka-orange" /> Dikirim Dari
                </p>
                <p className="text-xs font-black text-suka-ink uppercase">GUDANG PUSAT (HQ)</p>
                <p className="text-[9px] text-suka-gray-500 font-medium truncate">Central Kitchen Logistics</p>
              </div>

              <div className="bg-[#fff8f1] p-4 rounded-2xl border border-suka-brown/10 space-y-1">
                <p className="text-[9px] font-black text-suka-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Store size={13} className="text-suka-orange" /> Tujuan Outlet
                </p>
                <p className="text-xs font-black text-suka-ink uppercase truncate">
                  {data.outlets?.name || 'Unknown Outlet'}
                </p>
                <p className="text-[9px] text-suka-gray-500 font-medium">Cabang Penerima</p>
              </div>

              <div className="bg-[#fff8f1] p-4 rounded-2xl border border-suka-brown/10 space-y-1">
                <p className="text-[9px] font-black text-suka-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Calendar size={13} className="text-suka-orange" /> Waktu Dibuat
                </p>
                <p className="text-xs font-black text-suka-ink uppercase">
                  <FormattedDate iso={data.created_at} />
                </p>
                <p className="text-[9px] text-suka-gray-500 font-medium">
                  {new Date(data.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
                </p>
              </div>
            </div>
          </div>

          {/* Warning Banner jika ada bahan multi-vendor belum dipilih */}
          {unassignedMultiVendorItems.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-3xl flex items-start gap-3 shadow-xs">
              <div className="p-2 bg-amber-100 text-amber-700 rounded-xl shrink-0 mt-0.5">
                <AlertTriangle size={18} />
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="font-black text-xs text-amber-900 uppercase tracking-wider font-display">
                  Pilihan Vendor Diperlukan Sebelum Dikirim
                </h4>
                <p className="text-xs text-amber-800 font-medium leading-relaxed">
                  Terdapat <strong>{unassignedMultiVendorItems.length} bahan multi-vendor</strong> yang belum dipilih vendornya ({unassignedMultiVendorItems.map((i: any) => i.bahan_baku?.nama).join(', ')}). Silakan tentukan vendor pada kolom <strong>Vendor</strong> di tabel sebelum mengirim surat jalan.
                </p>
              </div>
            </div>
          )}

          {/* Banner Informasi Auto-Verifikasi Sistem */}
          {data.auto_verified_at && (
            <div className="p-4 bg-purple-50/80 border border-purple-200 rounded-3xl flex items-start gap-3 shadow-xs">
              <div className="p-2 bg-purple-100 text-purple-700 rounded-xl shrink-0 mt-0.5">
                <Bot size={18} />
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="font-black text-xs text-purple-900 uppercase tracking-wider font-display flex flex-wrap items-center gap-2">
                  Diverifikasi Otomatis oleh Sistem
                  <span className="text-[10px] bg-purple-200/80 text-purple-800 px-2 py-0.5 rounded-md font-bold">
                    {new Date(data.auto_verified_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}, {new Date(data.auto_verified_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
                  </span>
                </h4>
                <p className="text-xs text-purple-800 font-medium leading-relaxed">
                  Surat Jalan ini ditutup otomatis oleh sistem karena melewati batas waktu pemeriksaan fisik outlet (pukul 21:00 WIB). Seluruh Qty Terima disesuaikan penuh dengan Qty Kirim dan <strong>angka stok telah dibukukan masuk ke kartu stok outlet</strong>.
                </p>
              </div>
            </div>
          )}

          {/* 2. Manifest Items List (Dense, High-Density Table with Badges) */}

          <div className="bg-white/85 backdrop-blur-md rounded-3xl border border-suka-brown/10 shadow-sm overflow-hidden space-y-0">
            {/* Manifest Header */}
            <div className="px-6 py-4 border-b border-suka-brown/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#fff8f1]/80">
              <div className="flex items-center gap-2.5">
                <FileText size={18} className="text-suka-orange" />
                <h3 className="font-black text-xs sm:text-sm text-suka-brown uppercase tracking-wider font-display leading-none">
                  Manifes Muatan Barang
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black text-suka-brown bg-white border border-suka-brown/10 px-3 py-1 rounded-xl shadow-2xs">
                  {totalItemCount} Jenis Bahan ({totalQtyDikirim} Total Qty)
                </span>
              </div>
            </div>

            {/* Manifest Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#fff8f1]/40 border-b border-suka-brown/10 text-[9px] font-black uppercase text-suka-gray-500 tracking-wider">
                    <th className="py-3 px-4 w-12 text-center">No</th>
                    <th className="py-3 px-4">Nama Bahan Baku</th>
                    <th className="py-3 px-4">Vendor</th>
                    <th className="py-3 px-4 text-center">Satuan</th>
                    <th className="py-3 px-4 text-right">Qty Kirim</th>
                    {data.status !== 'draft' && data.status !== 'dikirim' && (
                      <th className="py-3 px-4 text-right">Qty Terima</th>
                    )}
                    <th className="py-3 px-4 text-center">Status Fisik</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-suka-brown/5">
                  {data.surat_jalan_item?.map((item: any, idx: number) => {
                    const b = item.bahan_baku
                    const distUnit = b?.satuan_distribusi || b?.satuan || 'Unit'
                    let factor = 1
                    if (b && b.satuan_distribusi && b.satuan_distribusi !== b.satuan) {
                      const dist = b.satuan_distribusi.toLowerCase()
                      if (dist === b.satuan_tengah?.toLowerCase() && b.faktor_tengah) factor = b.faktor_tengah
                      else if (dist === b.satuan_kecil?.toLowerCase() && b.faktor_tampilan) factor = b.faktor_tampilan
                      else if (dist === 'kg' && b.satuan_kecil?.toLowerCase() === 'gram' && b.faktor_tampilan) factor = b.faktor_tampilan / 1000
                    }

                    const qtyKirim = Math.round(item.qty_dikirim * factor)
                    const qtyTerima = item.qty_terima != null ? Math.round(item.qty_terima * factor) : null
                    const isKurang = qtyTerima != null && qtyTerima < qtyKirim
                    const isRusak = item.kondisi === 'rusak' || item.kondisi === 'tidak_sesuai'

                    return (
                      <tr key={item.id || idx} className="hover:bg-suka-orange/5 transition-colors">
                        {/* No */}
                        <td className="py-3.5 px-4 text-center font-bold text-suka-gray-400">
                          {idx + 1}
                        </td>

                        {/* Nama & Kategori */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-suka-ink uppercase text-xs">
                                {b?.nama || 'Item'}
                              </span>
                              {b?.kategori && (
                                <span className="text-[8px] font-black text-suka-brown bg-[#fff8f1] border border-suka-brown/10 px-2 py-0.2 rounded uppercase">
                                  {b.kategori}
                                </span>
                              )}
                            </div>
                            {item.catatan && (
                              <p className="text-[10px] text-red-600 font-bold italic">
                                * {item.catatan}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* Vendor */}
                        <td className="py-3.5 px-4">
                          {data.status === 'draft' && isPusatSender ? (
                            (() => {
                              const vendors = saldoVendor[item.bahan_baku_id] || []
                              const isMulti = vendors.length >= 2 || vendors.some((v) => v.multi)
                              if (isMulti) {
                                return (
                                  <div className="flex items-center gap-1.5">
                                    <select
                                      value={item.vendor_id || ''}
                                      onChange={(e) => handleUpdateVendor(item.id, e.target.value)}
                                      disabled={updatingVendorItem === item.id}
                                      className={`text-xs font-bold py-1 px-2 rounded-xl border transition-all cursor-pointer ${
                                        !item.vendor_id
                                          ? 'bg-amber-50 border-amber-300 text-amber-900 ring-2 ring-amber-400/30'
                                          : 'bg-white border-suka-brown/20 text-suka-ink hover:border-suka-orange'
                                      }`}
                                    >
                                      <option value="" disabled>-- Pilih Vendor --</option>
                                      {vendors.map((v) => (
                                        <option key={v.vendor_id} value={v.vendor_id}>
                                          {v.vendor_nama} {v.sisa > 0 ? `(Sisa: ${v.sisa})` : ''}
                                        </option>
                                      ))}
                                    </select>
                                    {updatingVendorItem === item.id && (
                                      <Loader2 size={12} className="animate-spin text-suka-orange shrink-0" />
                                    )}
                                  </div>
                                )
                              }
                              return (
                                <span className="text-[10px] font-bold text-suka-gray-600 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-lg inline-block">
                                  {item.vendor?.nama || vendors[0]?.vendor_nama || '-'}
                                </span>
                              )
                            })()
                          ) : (
                            <span className="text-[10px] font-bold text-suka-gray-600 bg-[#fff8f1] border border-suka-brown/10 px-2.5 py-0.5 rounded-lg inline-block">
                              {item.vendor?.nama || '-'}
                            </span>
                          )}
                        </td>

                        {/* Satuan */}
                        <td className="py-3.5 px-4 text-center text-suka-gray-600 font-bold text-[11px]">
                          {distUnit}
                        </td>

                        {/* Qty Kirim */}
                        <td className="py-3.5 px-4 text-right">
                          <span className="font-black text-suka-brown text-xs bg-[#fff8f1] border border-suka-brown/10 px-2.5 py-1 rounded-xl">
                            {qtyKirim}
                          </span>
                        </td>

                        {/* Qty Terima (jika sudah dicek) */}
                        {data.status !== 'draft' && data.status !== 'dikirim' && (
                          <td className="py-3.5 px-4 text-right">
                            <span
                              className={`font-black text-xs px-2.5 py-1 rounded-xl border ${
                                isKurang
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {qtyTerima ?? '-'}
                            </span>
                          </td>
                        )}

                        {/* Status Fisik */}
                        <td className="py-3.5 px-4 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            {item.verified_at ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider border ${
                                  isRusak || isKurang
                                    ? 'bg-red-50 text-red-700 border-red-200'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                }`}
                              >
                                {isRusak ? 'Rusak' : isKurang ? 'Kurang Kirim' : 'Sesuai'}
                              </span>
                            ) : data.auto_verified_at ? (
                              <span
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200"
                                title="Diverifikasi otomatis oleh sistem (cron)"
                              >
                                <Bot size={11} className="text-purple-600" /> Auto-Verif
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold text-suka-gray-400 bg-gray-100 px-2.5 py-1 rounded-xl">
                                Belum Dicek
                              </span>
                            )}
                            {item.resolusi_selisih && (() => {
                              const resInfo = getLabelResolusiSelisih(item.resolusi_selisih)
                              if (!resInfo) return null
                              return (
                                <span
                                  title={item.resolusi_catatan || resInfo.label}
                                  className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[9px] font-bold border ${resInfo.badgeClass}`}
                                >
                                  {resInfo.label}
                                </span>
                              )
                            })()}
                          </div>
                        </td>

                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Attachment Photo Gallery (Jika ada lampiran) */}
          {data.surat_jalan_item?.some((it: any) => it.foto_path) && (
            <div className="bg-white/85 backdrop-blur-md rounded-3xl border border-suka-brown/10 p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-suka-brown/10 pb-3">
                <FileCheck size={16} className="text-suka-orange" />
                <h3 className="font-black text-xs text-suka-brown uppercase tracking-wider font-display">
                  Lampiran Foto Bukti Serah Terima
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {data.surat_jalan_item
                  ?.filter((it: any) => it.foto_path)
                  .map((it: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-3 bg-[#fff8f1] rounded-2xl border border-suka-brown/10 space-y-2 shadow-2xs"
                    >
                      <p className="text-xs font-black text-suka-ink uppercase truncate">
                        {it.bahan_baku?.nama || 'Item'}
                      </p>
                      <p className="text-[10px] text-suka-gray-500 font-bold">
                        Kondisi: {(it.kondisi || 'baik').toUpperCase()}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Action Suite, TTD, QR, & Verification Hub (Span 4) */}
        <div className="lg:col-span-4 space-y-5">

          {/* 1. Epson LX-310 & 3-Ply Continuous Paper Print Hub Card */}
          <div className="bg-gradient-to-br from-white to-[#fff8f1] rounded-3xl border border-suka-orange/20 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-suka-orange/10 text-suka-orange flex items-center justify-center font-black">
                  🖨️
                </div>
                <div>
                  <h4 className="font-black text-xs text-suka-brown uppercase tracking-wider font-display leading-none">
                    Epson LX-310 (3-Ply)
                  </h4>
                  <p className="text-[9px] text-suka-gray-500 font-bold mt-0.5">
                    Continuous Form 14 x 12 cm
                  </p>
                </div>
              </div>
              <span className="text-[8px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-suka-brown text-white">
                NCR 3-Ply
              </span>
            </div>

            <p className="text-xs text-suka-gray-600 font-medium leading-relaxed">
              Format cetak dot matrix continuous form (*Putih, Merah/Kuning, Hijau/Biru*).
            </p>

            <div className="space-y-2">
              <button
                onClick={() => handlePrintDotMatrix(1)}
                className="w-full py-3 bg-suka-orange hover:bg-orange-600 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-md shadow-suka-orange/20 transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-98"
              >
                <Printer size={15} /> Cetak Langsung Epson LX-310
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setShowPdfModal(true)}
                  className="py-2.5 bg-white border border-suka-brown/20 hover:bg-suka-brown/5 text-suka-brown rounded-2xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-98 shadow-2xs"
                >
                  <Eye size={13} className="text-suka-orange" /> Pratinjau
                </button>

                <button
                  onClick={handleDownloadPDF}
                  className="py-2.5 bg-white border border-suka-brown/20 hover:bg-suka-brown/5 text-suka-brown rounded-2xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-98 shadow-2xs"
                >
                  <Download size={13} /> PDF
                </button>
              </div>

              <button
                onClick={() => setShowLx310Guide(true)}
                className="w-full py-1 text-center text-[10px] text-suka-gray-500 font-bold hover:text-suka-orange flex items-center justify-center gap-1 cursor-pointer"
              >
                <HelpCircle size={12} /> Panduan Setting Driver LX-310 (14x12cm)
              </button>
            </div>
          </div>

          {/* 2. Signature Center (Draft Flow, Dibatalkan, or Verified Signatures) */}
          {data.status === 'draft' ? (
            <div className="space-y-4">
              {isPusatSender && (
                <SignatureFlow
                  suratJalanId={id}
                  signatures={signatures}
                  onSignatureAdded={handleSignatureAdded}
                  onSent={handleSent}
                  unassignedVendorsCount={unassignedMultiVendorItems.length}
                />
              )}

              {canCancelPO && (
                <div className="bg-white/85 backdrop-blur-md rounded-3xl border border-rose-200 p-5 shadow-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <Ban size={16} className="text-rose-600" />
                    <h4 className="font-black text-xs text-rose-700 uppercase tracking-wider font-display">
                      Batalkan Pengiriman PO
                    </h4>
                  </div>
                  <p className="text-xs text-suka-gray-600 font-medium leading-relaxed">
                    Surat jalan ini masih berstatus draft. Jika terdapat revisi atau pembatalan pesanan, Anda dapat membatalkan dokumen ini sebelum dikirim.
                  </p>
                  <button
                    onClick={() => setShowCancelModal(true)}
                    className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-2xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-98"
                  >
                    <Ban size={14} /> Batalkan Dokumen PO
                  </button>
                </div>
              )}
            </div>
          ) : data.status === 'dibatalkan' ? (
            <div className="bg-rose-50/70 backdrop-blur-md rounded-3xl border border-rose-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-rose-700">
                <Ban size={18} />
                <h4 className="font-black text-xs uppercase tracking-wider font-display">
                  Status Dokumen: Dibatalkan
                </h4>
              </div>
              <p className="text-xs text-rose-800 font-medium leading-relaxed">
                Dokumen pengiriman ini telah dibatalkan pada status draft. Seluruh alur serah terima dan tanda tangan dihentikan.
              </p>
              {data.notes && (
                <div className="p-3 bg-white/80 rounded-2xl border border-rose-200 text-xs text-rose-950 space-y-1">
                  <p className="text-[10px] font-black uppercase text-rose-700 tracking-wider">Catatan Dokumen:</p>
                  <p className="font-medium whitespace-pre-line">{data.notes}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <SignatureBlock title="Tanda Tangan Pengirim (Pusat)" sigs={data.signatures || []} />
              <SignatureBlock title="Tanda Tangan Penerima (Outlet)" sigs={data.receipt_signatures || []} />
            </div>
          )}

          {/* 3. Verification QR Code & Code Box */}
          <div className="bg-white/85 backdrop-blur-md rounded-3xl border border-suka-brown/10 p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2 border-b border-suka-brown/10 pb-2.5">
              <QrCode size={16} className="text-suka-orange" />
              <h4 className="font-black text-xs text-suka-brown uppercase tracking-wider font-display">
                Kode Verifikasi Pengiriman
              </h4>
            </div>

            {data.status === 'draft' ? (
              <div className="p-4 bg-amber-50/80 rounded-2xl border border-amber-200 text-center space-y-2.5">
                <div className="w-10 h-10 bg-amber-100 text-amber-700 rounded-xl flex items-center justify-center mx-auto shadow-2xs">
                  <Lock size={18} />
                </div>
                <div>
                  <p className="text-xs font-black text-amber-900 uppercase tracking-wide">
                    Kode & QR Masih Terkunci
                  </p>
                  <p className="text-[11px] text-amber-800 font-medium leading-relaxed mt-1">
                    Kode validasi serah terima dan QR code baru akan dibuka setelah <strong>Admin Gudang</strong> dan <strong>Supir</strong> selesai menandatangani dan mengirim surat jalan ini.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-amber-300/80 rounded-full text-[10px] font-bold text-amber-800 shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                  Status: Draft (Belum Dikirim)
                </div>
              </div>
            ) : data.status === 'dibatalkan' ? (
              <div className="p-4 bg-rose-50/80 rounded-2xl border border-rose-200 text-center space-y-1.5">
                <Ban size={18} className="text-rose-600 mx-auto" />
                <p className="text-xs font-black text-rose-800 uppercase tracking-wide">
                  Dokumen Dibatalkan
                </p>
                <p className="text-[10px] text-rose-700 font-medium">
                  Kode verifikasi tidak berlaku untuk surat jalan yang dibatalkan.
                </p>
              </div>
            ) : (
              <>
                <div className="p-3.5 bg-[#fff8f1] rounded-2xl border border-suka-orange/15 text-center space-y-1">
                  <span className="text-[9px] font-black text-suka-gray-400 uppercase tracking-widest">
                    Kode Validasi Serah Terima
                  </span>
                  <div className="flex items-center justify-center gap-2">
                    <p className="text-lg font-mono font-black text-suka-orange tracking-widest">
                      {data.verification_code || docNumber.substring(docNumber.length - 6)}
                    </p>
                    <button
                      onClick={() =>
                        handleCopyCode(data.verification_code || docNumber.substring(docNumber.length - 6))
                      }
                      className="p-1 rounded-lg bg-white border border-suka-brown/10 text-suka-gray-600 hover:text-suka-orange transition-colors cursor-pointer"
                      title="Salin Kode"
                    >
                      {copiedCode ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-suka-gray-500 font-medium leading-relaxed text-center">
                  Petugas outlet dapat memindai QR pada formulir 3-ply atau memasukkan kode di atas untuk serah terima.
                </p>
              </>
            )}
          </div>

          {/* 4. Finalize Button by Pusat (If Received by Outlet) */}
          {isPusatSender && (data.status === 'diterima_lengkap' || data.status === 'diterima_sebagian') && (
            <div className="bg-gradient-to-br from-white to-emerald-50/50 rounded-3xl border border-emerald-500/30 p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-600" />
                <h4 className="font-black text-xs text-suka-ink uppercase tracking-wider font-display">
                  Verifikasi Akhir Gudang Pusat
                </h4>
              </div>
              <p className="text-xs text-suka-gray-600 font-medium leading-relaxed">
                Barang telah diterima oleh cabang outlet. Silakan tutup Surat Jalan ini untuk membukukan data stok secara permanen.
              </p>
              <button
                onClick={() => setShowConfirmModal(true)}
                className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white font-black uppercase tracking-wider text-xs shadow-md shadow-emerald-600/20 rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-98"
              >
                <CheckCircle2 size={16} /> Verifikasi & Selesaikan Dokumen
              </button>
            </div>
          )}

          {/* 5. SOP & Compliance Card */}
          <div className="p-4 bg-[#fff8f1]/60 rounded-3xl border border-suka-brown/10 space-y-2">
            <div className="flex items-center gap-1.5 text-suka-brown font-black text-[10px] uppercase tracking-wider">
              <Info size={13} className="text-suka-orange" />
              <span>SOP Distribusi Suka Shawarma</span>
            </div>
            <ul className="text-[10px] text-suka-gray-600 space-y-1 font-medium list-disc pl-4 leading-relaxed">
              <li>Pemeriksaan fisik bahan wajib disaksikan bersama kurir.</li>
              <li>Batas pelaporan selisih/kerusakan maksimal 1x24 jam.</li>
              <li>Simpan lembar fisik 3-ply sesuai peruntukan rangkap.</li>
            </ul>
          </div>
        </div>
      </main>

      {/* Modal Panduan Setting Epson LX-310 di Windows */}
      {showLx310Guide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-suka-brown/10 space-y-4">
            <div className="flex items-center justify-between border-b border-suka-brown/10 pb-3">
              <div className="flex items-center gap-2">
                <Printer size={18} className="text-suka-orange" />
                <h4 className="font-black text-sm text-suka-brown uppercase tracking-wide font-display">
                  Setting Driver Epson LX-310 (Windows)
                </h4>
              </div>
              <button
                onClick={() => setShowLx310Guide(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-suka-gray-500 hover:bg-suka-brown/10 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="text-xs text-suka-gray-700 space-y-3">
              <p className="font-bold text-suka-brown">
                Agar printer Epson LX-310 berhenti tepat di garis lipatan (perforasi 12 cm) tanpa membuang kertas:
              </p>

              <ol className="list-decimal pl-5 space-y-2 text-xs leading-relaxed font-medium">
                <li>
                  Buka <b>Control Panel</b> ➔ <b>Devices and Printers</b> di Windows.
                </li>
                <li>
                  Klik printer <b>Epson LX-310</b>, lalu klik menu <b>Print Server Properties</b> di bilah atas.
                </li>
                <li>
                  Centang <i>"Create a new form"</i>, beri nama Form: <code className="bg-[#fff8f1] px-1 py-0.5 rounded font-bold text-suka-orange">3PLY_14X12</code>.
                </li>
                <li>
                  Atur ukuran:
                  <ul className="list-disc pl-4 mt-1">
                    <li><b>Width (Lebar):</b> 14.00 cm</li>
                    <li><b>Height (Tinggi):</b> 12.00 cm</li>
                    <li><b>Margin (Left/Right/Top/Bottom):</b> 0.00 cm</li>
                  </ul>
                </li>
                <li>Klik <b>Save Form</b> ➔ <b>OK</b>.</li>
                <li>
                  Klik kanan pada printer <b>Epson LX-310</b> ➔ <b>Printing Preferences</b> ➔ pilih Paper Size: <b>3PLY_14X12</b> dan Paper Source: <b>Tractor Feed</b>.
                </li>
              </ol>

              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 text-emerald-800 text-[11px] font-medium">
                💡 <b>Kertas 3-Ply NCR:</b> Saat mencetak dengan kertas rangkap 3, jarum printer akan otomatis menembus 3 lembar sekaligus, sehingga cukup cetak 1 kali (1 pass).
              </div>
            </div>

            <button
              onClick={() => setShowLx310Guide(false)}
              className="w-full py-2.5 bg-suka-brown hover:bg-suka-ink text-white font-black text-xs uppercase tracking-wider rounded-xl cursor-pointer"
            >
              Mengerti & Tutup Panduan
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Finalize (+ Resolusi Selisih bila diterima_sebagian) */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div
            className={`bg-white rounded-3xl p-6 w-full shadow-2xl border border-suka-brown/10 space-y-4 max-h-[90vh] overflow-y-auto ${
              itemSelisihList.length > 0 || itemRusakList.length > 0 ? 'max-w-lg text-left' : 'max-w-sm text-center'
            }`}
          >
            {itemSelisihList.length === 0 ? (
              <>
                <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <ShieldCheck size={28} />
                </div>
                <div className="space-y-1 text-center">
                  <h4 className="font-black text-sm text-suka-brown uppercase tracking-wide font-display">
                    Konfirmasi Verifikasi Pusat
                  </h4>
                  <p className="text-xs text-suka-gray-600 font-medium leading-relaxed">
                    Apakah Anda yakin ingin memvalidasi dan menyelesaikan Surat Jalan ini dari pihak Pusat?
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-suka-brown/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center shrink-0">
                      <AlertTriangle size={20} />
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-suka-brown uppercase tracking-wide font-display">
                        Verifikasi Akhir & Resolusi Selisih
                      </h4>
                      <p className="text-[11px] text-suka-gray-600 font-medium">
                        Tentukan nasib fisik {itemSelisihList.length} bahan yang diterima kurang agar stok HQ & Outlet akurat.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowConfirmModal(false)}
                    disabled={verifying}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-suka-gray-500 hover:bg-suka-brown/10 cursor-pointer shrink-0"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-3">
                  {itemSelisihList.map((it) => {
                    const current = resolusiPilihan[it.id] || { tipe: '', catatan: '' }
                    const qtyLabel = `${it.qtySelisih} ${it.satuan}`.trim()

                    return (
                      <div
                        key={it.id}
                        className="rounded-2xl border border-suka-brown/15 bg-[#fff8f1]/50 p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="text-xs font-black text-suka-ink">{it.nama}</span>
                            {it.vendorNama && (
                              <span className="text-[10px] font-bold text-suka-brown bg-white border border-suka-brown/15 px-2 py-0.5 rounded-full">
                                {it.vendorNama}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full tabular-nums">
                            Kirim {it.qtyDikirim} · Terima {it.qtyTerima} · Kurang {qtyLabel}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {OPSI_RESOLUSI_SELISIH.map((opsi) => {
                            const selected = current.tipe === opsi.tipe
                            return (
                              <button
                                key={opsi.tipe}
                                type="button"
                                onClick={() =>
                                  setResolusiPilihan((prev) => ({
                                    ...prev,
                                    [it.id]: { ...current, tipe: opsi.tipe },
                                  }))
                                }
                                className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/15'
                                    : 'bg-white/70 border-suka-brown/15 hover:border-suka-orange/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-suka-ink">{opsi.judul}</span>
                                  <span
                                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                      selected ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-gray-300'
                                    }`}
                                  >
                                    {selected && <Check size={10} />}
                                  </span>
                                </div>
                                <p className="text-[11px] text-suka-gray-600 mt-0.5">{opsi.ringkas}</p>
                                <p className="text-[10px] font-semibold text-suka-brown mt-0.5">
                                  → {opsi.dampakStok(qtyLabel)}
                                </p>
                              </button>
                            )
                          })}
                        </div>

                        <input
                          type="text"
                          value={current.catatan}
                          onChange={(e) =>
                            setResolusiPilihan((prev) => ({
                              ...prev,
                              [it.id]: { ...current, catatan: e.target.value },
                            }))
                          }
                          placeholder="Catatan singkat (opsional, mis. ketinggalan di freezer / kirim susulan)"
                          className="w-full px-3 py-2 text-xs bg-white border border-suka-brown/15 rounded-xl focus:outline-none focus:border-suka-orange"
                        />
                      </div>
                    )
                  })}
                </div>
              </>
            )}

            {itemRusakList.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 space-y-1.5 text-left">
                <div className="flex items-center gap-1.5 text-amber-800 text-xs font-black">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>Perhatian: {itemRusakList.length} item dilaporkan rusak (qty terima tetap penuh)</span>
                </div>
                <ul className="space-y-1 text-[11px] text-amber-900/90">
                  {itemRusakList.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-1.5">
                      <span className="font-bold">
                        {r.nama}
                        {r.vendorNama ? ` (${r.vendorNama})` : ''}
                      </span>
                      <span className="text-[10px] font-semibold">
                        {r.catatan || 'Kondisi rusak'}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-[10px] text-amber-800/80">
                  Pastikan tindak lanjut retur/waste outlet sudah dicatat terpisah bila barang rusak tidak dapat dipakai.
                </p>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                disabled={verifying}
                className="flex-1 py-2.5 border border-suka-brown/20 text-suka-brown rounded-xl text-xs font-bold uppercase hover:bg-suka-gray-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleVerifyPusat}
                disabled={verifying || (itemSelisihList.length > 0 && !validasiResolusi.valid)}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {verifying ? 'Memproses...' : 'Ya, Selesaikan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen PDF 3-Ply Modal Preview */}
      {showPdfModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl h-[90vh] flex flex-col overflow-hidden border border-suka-brown/15">
            <div className="px-5 py-3 border-b border-suka-brown/10 flex justify-between items-center bg-[#fff8f1]">
              <div className="flex items-center gap-2">
                <FileText size={18} className="text-suka-orange" />
                <div>
                  <h3 className="font-black text-xs sm:text-sm text-suka-brown uppercase tracking-wider font-display leading-none">
                    Pratinjau Surat Jalan (3-Ply 14 x 12 cm)
                  </h3>
                  <p className="text-[9px] text-suka-gray-500 font-bold mt-0.5">
                    Format Kertas Continuous Form / NCR 3 Rangkap (Putih, Merah/Kuning, Hijau/Biru)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePrintDotMatrix(1)}
                  className="px-3 py-1.5 bg-suka-orange text-white text-[10px] font-bold uppercase rounded-xl flex items-center gap-1 shadow-xs hover:bg-orange-600 cursor-pointer active:scale-95 transition-all"
                  title="Cetak 1 pass ke LX-310"
                >
                  <Printer size={12} /> Cetak LX-310 (1x)
                </button>
                <button
                  onClick={() => handlePrintDotMatrix(3)}
                  className="px-3 py-1.5 bg-white border border-suka-brown/20 text-suka-brown text-[10px] font-bold uppercase rounded-xl flex items-center gap-1 shadow-xs hover:bg-suka-brown/5 cursor-pointer active:scale-95 transition-all"
                  title="Cetak 3 lembar terpisah"
                >
                  <Printer size={12} /> Cetak 3 Rangkap
                </button>
                <button
                  onClick={handleDownloadPDF}
                  className="px-3 py-1.5 bg-suka-brown text-white text-[10px] font-bold uppercase rounded-xl flex items-center gap-1 shadow-xs hover:bg-suka-ink cursor-pointer active:scale-95 transition-all"
                >
                  <Download size={12} /> Unduh PDF
                </button>
                <button
                  onClick={() => setShowPdfModal(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-suka-gray-500 hover:bg-suka-brown/10 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-900/90 p-4 overflow-auto flex justify-center">
              {pdfHtml ? (
                <iframe
                  id="preview-pdf-frame"
                  srcDoc={pdfHtml}
                  className="w-full max-w-[150mm] h-full border-0 bg-transparent rounded-xl"
                  title="Pratinjau PDF Surat Jalan 3-Ply"
                />
              ) : (
                <div className="flex items-center justify-center h-full text-xs font-bold text-white/50">
                  Memuat dokumen PDF 3-Ply...
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Batalkan PO Draft */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-suka-brown/10 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
                <Ban size={24} />
              </div>
              <div>
                <h3 className="text-base font-black text-suka-ink font-display uppercase tracking-wide">
                  Batalkan Dokumen PO
                </h3>
                <p className="text-xs text-suka-gray-500 font-medium">
                  {docNumber} &bull; {data.outlets?.name || 'Outlet'}
                </p>
              </div>
            </div>

            <p className="text-xs text-suka-gray-600 leading-relaxed">
              Tindakan ini akan membatalkan Surat Jalan draft dan mengembalikan status permintaan bahan terkait ke status dibatalkan. Stok gudang tidak akan terpotong.
            </p>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-suka-ink uppercase tracking-wider">
                Alasan Pembatalan (Opsional)
              </label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Contoh: Salah pilih item / jumlah pesanan direvisi / batal pesan..."
                className="w-full text-xs p-3 rounded-xl border border-suka-brown/15 focus:outline-hidden focus:border-rose-500 min-h-[80px] text-suka-ink"
                disabled={cancelling}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setShowCancelModal(false)
                  setCancelReason('')
                }}
                disabled={cancelling}
                className="px-4 py-2.5 text-xs font-bold text-suka-gray-600 hover:bg-suka-sand rounded-xl transition-colors cursor-pointer"
              >
                Kembali
              </button>
              <button
                onClick={handleCancelPO}
                disabled={cancelling}
                className="px-4 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-all shadow-md shadow-rose-600/20 active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {cancelling ? (
                  <>
                    <RefreshCw size={13} className="animate-spin" /> Membatalkan...
                  </>
                ) : (
                  <>
                    <Ban size={14} /> Ya, Batalkan PO
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

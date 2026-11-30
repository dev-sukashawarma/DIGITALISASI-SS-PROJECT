'use server'

import { revalidatePath } from 'next/cache'
import { getPosSupabase } from '@/lib/supabase-pos'
import {
  requireOpexUser,
  fetchOpexSummary,
  createManualExpenseRecord,
  updateManualExpenseRecord,
  updateOpexItemRecord,
  deleteManualExpenseRecord,
  requestOpexReceiptUploadUrl,
  type OpexFormInput,
} from '@/lib/opex-service'
import type { OpexSummary, ActionState } from '@/lib/opex-constants'
import type { LinkUnggah, PermintaanLink } from '@/lib/upload'

/**
 * Mengambil ringkasan dan daftar seluruh realisasi OPEX Marcom pada bulan dan tahun tertentu
 */
export async function getOpexData(
  month: number,
  year: number,
  outletFilter?: string
): Promise<OpexSummary> {
  return fetchOpexSummary(month, year, outletFilter)
}

/**
 * Menambahkan pengeluaran manual baru
 */
export async function createMarcomExpense(
  _prevState: ActionState,
  formData: OpexFormInput
): Promise<ActionState> {
  const auth = await requireOpexUser()
  if (!auth.ok) return { error: auth.error }

  const res = await createManualExpenseRecord(formData)
  revalidatePath('/dashboard/budget')
  revalidatePath('/dashboard/budget/opex')
  return res
}

/**
 * Memperbarui pengeluaran manual yang ada
 */
export async function updateMarcomExpense(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const auth = await requireOpexUser()
  if (!auth.ok) return { error: auth.error }

  const res = await updateManualExpenseRecord(formData)
  revalidatePath('/dashboard/budget')
  revalidatePath('/dashboard/budget/opex')
  return res
}

/**
 * Menghapus pengeluaran manual
 */
export async function deleteMarcomExpense(idStr: string): Promise<ActionState> {
  const auth = await requireOpexUser()
  if (!auth.ok) return { error: auth.error }

  const res = await deleteManualExpenseRecord(idStr)
  if (res.success) {
    revalidatePath('/dashboard/budget')
    revalidatePath('/dashboard/budget/opex')
  }
  return res
}

/**
 * Memperbarui item pengeluaran OPEX secara umum (Manual, Endorsement, atau Ads)
 */
export async function updateOpexItem(
  _prevState: ActionState,
  formData: OpexFormInput
): Promise<ActionState> {
  const auth = await requireOpexUser()
  if (!auth.ok) return { error: auth.error }

  const res = await updateOpexItemRecord(formData)
  if (res.success || res.error?.includes('sinkron ke Finance gagal')) {
    revalidatePath('/dashboard/budget')
    revalidatePath('/dashboard/budget/opex')
    revalidatePath('/dashboard/endorsements')
    revalidatePath('/dashboard/ads')
  }
  return res
}

/**
 * Signed upload URL untuk foto/PDF nota OPEX Marcom.
 */
export async function mintaLinkUnggahNotaOpex(permintaan: PermintaanLink): Promise<LinkUnggah> {
  const auth = await requireOpexUser()
  if (!auth.ok) return { ok: false, pesan: auth.error }
  return requestOpexReceiptUploadUrl(permintaan)
}

/**
 * Mengunggah foto bukti / nota pengeluaran ke storage Supabase (legacy fallback)
 */
export async function uploadOpexReceipt(formData: FormData): Promise<{ url?: string; error?: string }> {
  const auth = await requireOpexUser()
  if (!auth.ok) return { error: auth.error }

  const file = formData.get('file') as File | null
  if (!file || !(file instanceof File) || file.size === 0) {
    return { error: 'File foto bukti nota tidak ditemukan atau kosong' }
  }

  if (file.size > 10 * 1024 * 1024) {
    return { error: 'Ukuran foto maksimal 10MB' }
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'pdf']
  if (!allowedExtensions.includes(ext)) {
    return { error: 'Format file tidak didukung. Harap upload gambar (JPG, PNG, WEBP, HEIC) atau PDF.' }
  }

  try {
    const supabase = getPosSupabase()
    const fileName = `opex-nota-${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    let contentType = file.type
    if (!contentType) {
      if (ext === 'pdf') contentType = 'application/pdf'
      else if (ext === 'png') contentType = 'image/png'
      else if (ext === 'webp') contentType = 'image/webp'
      else if (ext === 'heic') contentType = 'image/heic'
      else contentType = 'image/jpeg'
    }

    const { error: uploadError } = await supabase.storage
      .from('opex-invoices')
      .upload(fileName, buffer, { contentType, upsert: true })

    if (uploadError) {
      console.error('[uploadOpexReceipt] Upload error:', uploadError)
      return { error: `Gagal upload foto nota: ${uploadError.message}` }
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from('opex-invoices').getPublicUrl(fileName)

    return { url: publicUrl }
  } catch (err: unknown) {
    console.error('[uploadOpexReceipt] Error:', err)
    const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto bukti'
    return { error: msg }
  }
}

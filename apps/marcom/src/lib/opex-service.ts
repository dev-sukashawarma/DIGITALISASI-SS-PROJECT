import { prisma } from '@/lib/prisma'
import { getCurrentUser, type AppUser } from '@/lib/auth'
import { isMelani } from '@/lib/access-control'
import { getPosSupabase } from '@/lib/supabase-pos'
import {
  syncManualExpenseOpex,
  syncEndorsementOpex,
  syncAdOpex,
  deleteOpexByExpenseId,
  deleteBiayaRab,
} from '@/lib/sync-finance-opex'
import {
  type OpexItemSource,
  type OpexItem,
  type OpexSummary,
  type ActionState,
  MARCOM_EXPENSE_CATEGORIES,
  isSumberDanaRab,
} from '@/lib/opex-constants'
import { buatLinkUnggah, type LinkUnggah, type PermintaanLink } from '@/lib/upload'

export type OpexFormInput = FormData | Record<string, string | number | null | undefined>

export type OpexAuthResult =
  | { ok: true; user: AppUser }
  | { ok: false; status: 401 | 403; error: string }

export async function requireOpexUser(): Promise<OpexAuthResult> {
  const user = await getCurrentUser()
  if (!user) {
    return {
      ok: false,
      status: 401,
      error: 'Sesi login berakhir atau belum login. Silakan login kembali.',
    }
  }
  if (isMelani(user.email)) {
    return {
      ok: false,
      status: 403,
      error: 'Akses ditolak untuk modul OPEX Marcom.',
    }
  }
  return { ok: true, user }
}

export function bacaField(input: OpexFormInput, key: string): string {
  if (typeof FormData !== 'undefined' && input instanceof FormData) {
    const val = input.get(key)
    return typeof val === 'string' ? val : ''
  }
  const raw = (input as Record<string, string | number | null | undefined>)?.[key]
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw)
  return typeof raw === 'string' ? raw : ''
}

function parseValidDate(raw: string): Date | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return null
  return date
}

function parseSafeBigInt(raw: string): bigint | null {
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  try {
    return BigInt(trimmed)
  } catch {
    return null
  }
}

function parseNominal(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '')
  if (!cleaned) return Number.NaN
  return Number.parseFloat(cleaned)
}

/**
 * Mengambil ringkasan dan daftar seluruh realisasi OPEX Marcom pada bulan dan tahun tertentu.
 * Query Prisma menggunakan select spesifik dan aggregate di DB agar ringan dan cepat.
 */
export async function fetchOpexSummary(
  month: number,
  year: number,
  outletFilter?: string
): Promise<OpexSummary> {
  const safeMonth = Number.isInteger(month) && month >= 1 && month <= 12 ? month : new Date().getMonth() + 1
  const safeYear = Number.isInteger(year) && year >= 2020 && year <= 2100 ? year : new Date().getFullYear()

  const startDateStr = `${safeYear}-${String(safeMonth).padStart(2, '0')}-01`
  const lastDay = new Date(safeYear, safeMonth, 0).getDate()
  const endDateStr = `${safeYear}-${String(safeMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`

  const startDate = new Date(`${startDateStr}T00:00:00.000Z`)
  const endDate = new Date(`${endDateStr}T23:59:59.999Z`)

  const isGlobalOnly = outletFilter === 'GLOBAL'
  const outletIdBigInt =
    outletFilter && outletFilter !== 'ALL' && !isGlobalOnly
      ? parseSafeBigInt(outletFilter) ?? undefined
      : undefined

  const [budgetAgg, endorsements, ads, manualExpenses] = await Promise.all([
    // 1. Total Target Budget (agregasi langsung di PostgreSQL)
    isGlobalOnly
      ? Promise.resolve({ _sum: { targetBudget: null } })
      : prisma.outletBudget.aggregate({
          where: {
            periodMonth: safeMonth,
            periodYear: safeYear,
            ...(outletIdBigInt ? { outletId: outletIdBigInt } : {}),
          },
          _sum: {
            targetBudget: true,
          },
        }),

    // 2. Endorsements (Rate Card, Ongkir Sample, HPP Menu)
    isGlobalOnly
      ? Promise.resolve([])
      : prisma.endorsement.findMany({
          where: {
            scheduleDate: { gte: startDate, lte: endDate },
            ...(outletIdBigInt ? { outletId: outletIdBigInt } : {}),
          },
          select: {
            id: true,
            outletId: true,
            scheduleDate: true,
            rateCard: true,
            shippingCost: true,
            hppMenu: true,
            paymentStatus: true,
            paymentDate: true,
            paymentNotes: true,
            type: true,
            isShipped: true,
            shippingDate: true,
            courierResi: true,
            menuGiven: true,
            kol: { select: { name: true } },
            outlet: { select: { name: true } },
          },
          orderBy: { scheduleDate: 'desc' },
        }),

    // 3. Ads & Paid Traffic (hanya yang memiliki spent > 0)
    prisma.ad.findMany({
      where: {
        scheduleDate: { gte: startDate, lte: endDate },
        spent: { gt: 0 },
        ...(isGlobalOnly
          ? { outletId: null }
          : outletIdBigInt
          ? { outletId: outletIdBigInt }
          : {}),
      },
      select: {
        id: true,
        outletId: true,
        platform: true,
        accountName: true,
        scheduleDate: true,
        spent: true,
        adUrl: true,
        outlet: { select: { name: true } },
      },
      orderBy: { scheduleDate: 'desc' },
    }),

    // 4. Manual Expenses
    prisma.marcomExpense.findMany({
      where: {
        expenseDate: { gte: startDate, lte: endDate },
        ...(isGlobalOnly
          ? { outletId: null }
          : outletIdBigInt
          ? { outletId: outletIdBigInt }
          : {}),
      },
      select: {
        id: true,
        outletId: true,
        category: true,
        amount: true,
        description: true,
        expenseDate: true,
        paymentSource: true,
        receiptUrl: true,
        outlet: { select: { name: true } },
      },
      orderBy: { expenseDate: 'desc' },
    }),
  ])

  const items: OpexItem[] = []

  let totalEndorsement = 0
  let totalAds = 0
  let totalManual = 0
  let totalHppMenu = 0
  let totalRab = 0

  for (const e of endorsements) {
    const rateCard = Number(e.rateCard) || 0
    const shippingCost = Number(e.shippingCost) || 0
    const hppMenu = Number(e.hppMenu) || 0
    const dateStr = e.scheduleDate.toISOString().split('T')[0]
    const outletName = e.outlet?.name || 'Kantor Pusat'
    const kolName = e.kol?.name || 'KOL'

    if (e.paymentStatus === 'PAID' && rateCard > 0) {
      totalEndorsement += rateCard
      items.push({
        id: `endorsement-rate-${e.id}`,
        source: 'ENDORSEMENT',
        sourceId: e.id.toString(),
        date: e.paymentDate ? e.paymentDate.toISOString().split('T')[0] : dateStr,
        category: 'endorsement',
        categoryLabel: 'Endorsement (Rate Card)',
        description: `Fee Rate Card: ${kolName}${e.paymentNotes ? ` - ${e.paymentNotes}` : ''}`,
        outletId: e.outletId.toString(),
        outletName,
        amount: rateCard,
        paymentSource: 'transfer_pusat',
        paymentStatus: 'PAID',
        receiptUrl: null,
        isEditable: false,
      })
    }

    if (e.type === 'DELIVERY' && e.isShipped && shippingCost > 0) {
      totalEndorsement += shippingCost
      const shipDateStr = e.shippingDate ? e.shippingDate.toISOString().split('T')[0] : dateStr
      items.push({
        id: `endorsement-ship-${e.id}`,
        source: 'ENDORSEMENT',
        sourceId: e.id.toString(),
        date: shipDateStr,
        category: 'transport',
        categoryLabel: 'Ongkir Sample Delivery',
        description: `Ongkir Sample untuk ${kolName}${e.courierResi ? ` (Resi: ${e.courierResi})` : ''}`,
        outletId: e.outletId.toString(),
        outletName,
        amount: shippingCost,
        paymentSource: 'transfer_pusat',
        paymentStatus: 'PAID',
        receiptUrl: null,
        isEditable: false,
      })
    }

    if (hppMenu > 0) {
      totalHppMenu += hppMenu
      items.push({
        id: `endorsement-hpp-${e.id}`,
        source: 'ENDORSEMENT',
        sourceId: e.id.toString(),
        date: dateStr,
        category: 'HPP_MENU',
        categoryLabel: 'HPP Menu Jatah KOL',
        description: `Jatah Menu KOL: ${kolName}${e.menuGiven ? ` (${e.menuGiven})` : ''}`,
        outletId: e.outletId.toString(),
        outletName,
        amount: hppMenu,
        paymentSource: 'cogs_internal',
        paymentStatus: 'PAID',
        receiptUrl: null,
        isEditable: false,
      })
    }
  }

  for (const a of ads) {
    const spent = Number(a.spent) || 0
    if (spent > 0) {
      totalAds += spent
      const dateStr = a.scheduleDate.toISOString().split('T')[0]
      const outletName = a.outlet?.name || 'Kantor Pusat / Global'
      const accountInfo = a.accountName ? ` - ${a.accountName}` : ''
      items.push({
        id: `ad-${a.id}`,
        source: 'ADS',
        sourceId: a.id.toString(),
        date: dateStr,
        category: 'ads',
        categoryLabel: `Ads (${a.platform})`,
        description: `Iklan Berbayar ${a.platform}${accountInfo}`,
        outletId: a.outletId ? a.outletId.toString() : null,
        outletName,
        amount: spent,
        paymentSource: 'transfer_pusat',
        paymentStatus: 'PAID',
        receiptUrl: a.adUrl || null,
        isEditable: false,
      })
    }
  }

  for (const m of manualExpenses) {
    const amount = Number(m.amount) || 0
    // Dana RAB = informasi saja: tampil di daftar, tidak masuk total maupun pagu budget.
    if (isSumberDanaRab(m.paymentSource)) totalRab += amount
    else totalManual += amount
    const dateStr = m.expenseDate.toISOString().split('T')[0]
    const outletName = m.outlet?.name || 'Kantor Pusat / Global'
    const categoryLabel = MARCOM_EXPENSE_CATEGORIES[m.category] || m.category

    items.push({
      id: `manual-${m.id}`,
      source: 'MANUAL',
      sourceId: m.id.toString(),
      date: dateStr,
      category: m.category,
      categoryLabel,
      description: m.description,
      outletId: m.outletId ? m.outletId.toString() : null,
      outletName,
      amount,
      paymentSource: m.paymentSource || 'transfer_pusat',
      paymentStatus: 'PAID',
      receiptUrl: m.receiptUrl || null,
      isEditable: true,
    })
  }

  items.sort((a, b) => b.date.localeCompare(a.date))

  const totalOpex = totalEndorsement + totalAds + totalManual + totalHppMenu
  const totalBudget = Number(budgetAgg._sum.targetBudget || 0)
  const remainingBudget = totalBudget - totalOpex

  return {
    periodMonth: safeMonth,
    periodYear: safeYear,
    totalOpex,
    totalEndorsement,
    totalAds,
    totalManual,
    totalHppMenu,
    totalRab,
    totalBudget,
    remainingBudget,
    items,
  }
}

export async function createManualExpenseRecord(formData: OpexFormInput): Promise<ActionState> {
  const expenseDateStr = bacaField(formData, 'expenseDate')
  const outletIdStr = bacaField(formData, 'outletId')
  const category = bacaField(formData, 'category').trim() || 'LAINNYA'
  const amountStr = bacaField(formData, 'amount')
  const description = bacaField(formData, 'description').trim()
  const paymentSource = bacaField(formData, 'paymentSource').trim() || 'transfer_pusat'
  const receiptUrl = bacaField(formData, 'receiptUrl').trim() || null

  if (!expenseDateStr || !description) {
    return { error: 'Tanggal pengeluaran dan deskripsi wajib diisi' }
  }

  const expenseDate = parseValidDate(expenseDateStr)
  if (!expenseDate) {
    return { error: 'Format tanggal pengeluaran tidak valid' }
  }

  const rawAmount = parseNominal(amountStr)
  if (Number.isNaN(rawAmount) || rawAmount <= 0) {
    return { error: 'Nominal pengeluaran harus lebih besar dari 0' }
  }

  // Dana RAB dicatat ke Buku Kas sebagai pengeluaran outlet (tidak dihitung OPEX):
  // wajib satu outlet, bukan Pusat/Global.
  if (isSumberDanaRab(paymentSource) && (!outletIdStr || outletIdStr === 'GLOBAL')) {
    return { error: 'Sumber dana "Dana RAB" wajib dialokasikan ke satu outlet, bukan Pusat/Global.' }
  }

  let outletId: bigint | null = null
  if (outletIdStr && outletIdStr !== 'GLOBAL') {
    const parsedOutlet = parseSafeBigInt(outletIdStr)
    if (parsedOutlet === null) {
      return { error: 'Alokasi outlet tidak valid' }
    }
    outletId = parsedOutlet
  }

  try {
    const created = await prisma.marcomExpense.create({
      data: {
        expenseDate,
        outletId,
        category,
        amount: rawAmount,
        description,
        paymentSource,
        receiptUrl,
      },
      select: { id: true },
    })

    const sync = await syncManualExpenseOpex(created.id)
    if (!sync.success) {
      return {
        error: `Pengeluaran tersimpan di Marcom, tetapi sinkron ke Finance gagal (${sync.error}). Buka catatannya lalu simpan ulang.`,
      }
    }

    return { success: true }
  } catch (err: unknown) {
    console.error('Error in createManualExpenseRecord:', err)
    const msg = err instanceof Error ? err.message : 'Gagal menyimpan pengeluaran'
    return { error: msg }
  }
}

export async function updateManualExpenseRecord(formData: OpexFormInput): Promise<ActionState> {
  const idStr = bacaField(formData, 'id')
  const id = parseSafeBigInt(idStr)
  if (id === null) return { error: 'ID pengeluaran tidak valid' }

  const expenseDateStr = bacaField(formData, 'expenseDate')
  const outletIdStr = bacaField(formData, 'outletId')
  const category = bacaField(formData, 'category').trim() || 'LAINNYA'
  const amountStr = bacaField(formData, 'amount')
  const description = bacaField(formData, 'description').trim()
  const paymentSource = bacaField(formData, 'paymentSource').trim() || 'transfer_pusat'
  const receiptUrl = bacaField(formData, 'receiptUrl').trim() || null

  if (!expenseDateStr || !description) {
    return { error: 'Tanggal pengeluaran dan deskripsi wajib diisi' }
  }

  const expenseDate = parseValidDate(expenseDateStr)
  if (!expenseDate) {
    return { error: 'Format tanggal pengeluaran tidak valid' }
  }

  const rawAmount = parseNominal(amountStr)
  if (Number.isNaN(rawAmount) || rawAmount <= 0) {
    return { error: 'Nominal pengeluaran harus lebih besar dari 0' }
  }

  if (isSumberDanaRab(paymentSource) && (!outletIdStr || outletIdStr === 'GLOBAL')) {
    return { error: 'Sumber dana "Dana RAB" wajib dialokasikan ke satu outlet, bukan Pusat/Global.' }
  }

  let outletId: bigint | null = null
  if (outletIdStr && outletIdStr !== 'GLOBAL') {
    const parsedOutlet = parseSafeBigInt(outletIdStr)
    if (parsedOutlet === null) {
      return { error: 'Alokasi outlet tidak valid' }
    }
    outletId = parsedOutlet
  }

  try {
    await prisma.marcomExpense.update({
      where: { id },
      data: {
        expenseDate,
        outletId,
        category,
        amount: rawAmount,
        description,
        paymentSource,
        receiptUrl,
      },
      select: { id: true },
    })

    const sync = await syncManualExpenseOpex(id)
    if (!sync.success) {
      return {
        error: `Perubahan tersimpan di Marcom, tetapi sinkron ke Finance gagal (${sync.error}). Coba simpan ulang.`,
      }
    }

    return { success: true }
  } catch (err: unknown) {
    console.error('Error in updateManualExpenseRecord:', err)
    const msg = err instanceof Error ? err.message : 'Gagal memperbarui pengeluaran'
    return { error: msg }
  }
}

export async function updateOpexItemRecord(formData: OpexFormInput): Promise<ActionState> {
  const source = bacaField(formData, 'source') as OpexItemSource
  const sourceId = bacaField(formData, 'sourceId')
  const category = bacaField(formData, 'category').trim() || ''
  const amountStr = bacaField(formData, 'amount')
  const dateStr = bacaField(formData, 'date') || bacaField(formData, 'expenseDate')
  const description = bacaField(formData, 'description').trim() || ''

  if (!sourceId || !source) {
    return { error: 'Data item pengeluaran tidak valid' }
  }

  const id = parseSafeBigInt(sourceId)
  if (id === null) {
    return { error: 'ID item pengeluaran tidak valid' }
  }

  const amount = parseNominal(amountStr)
  if (Number.isNaN(amount) || amount < 0) {
    return { error: 'Nominal pengeluaran tidak valid' }
  }

  const parsedDate = dateStr ? parseValidDate(dateStr) : null
  if (dateStr && !parsedDate) {
    return { error: 'Format tanggal pengeluaran tidak valid' }
  }

  try {
    if (source === 'MANUAL') {
      if (!parsedDate || !description) {
        return { error: 'Tanggal pengeluaran dan deskripsi wajib diisi' }
      }
      if (amount <= 0) {
        return { error: 'Nominal pengeluaran harus lebih besar dari 0' }
      }

      const outletIdStr = bacaField(formData, 'outletId')
      const paymentSource = bacaField(formData, 'paymentSource').trim() || 'transfer_pusat'
      const receiptUrl = bacaField(formData, 'receiptUrl').trim() || null

      if (isSumberDanaRab(paymentSource) && (!outletIdStr || outletIdStr === 'GLOBAL')) {
        return { error: 'Sumber dana "Dana RAB" wajib dialokasikan ke satu outlet, bukan Pusat/Global.' }
      }

      let outletId: bigint | null = null
      if (outletIdStr && outletIdStr !== 'GLOBAL') {
        const parsedOutlet = parseSafeBigInt(outletIdStr)
        if (parsedOutlet === null) {
          return { error: 'Alokasi outlet tidak valid' }
        }
        outletId = parsedOutlet
      }

      await prisma.marcomExpense.update({
        where: { id },
        data: {
          expenseDate: parsedDate,
          outletId,
          category: category || 'LAINNYA',
          amount,
          description,
          paymentSource,
          receiptUrl,
        },
        select: { id: true },
      })

      const sync = await syncManualExpenseOpex(id)
      if (!sync.success) {
        return {
          error: `Perubahan tersimpan di Marcom, tetapi sinkron ke Finance gagal (${sync.error}). Coba simpan ulang.`,
        }
      }
    } else if (source === 'ENDORSEMENT') {
      if (category === 'HPP_MENU') {
        await prisma.endorsement.update({
          where: { id },
          data: {
            hppMenu: amount,
            ...(description ? { menuGiven: description } : {}),
            ...(parsedDate ? { scheduleDate: parsedDate } : {}),
          },
          select: { id: true },
        })
      } else if (category === 'transport') {
        await prisma.endorsement.update({
          where: { id },
          data: {
            shippingCost: amount,
            ...(parsedDate ? { shippingDate: parsedDate } : {}),
          },
          select: { id: true },
        })
      } else {
        await prisma.endorsement.update({
          where: { id },
          data: {
            rateCard: amount,
            ...(description ? { paymentNotes: description } : {}),
            ...(parsedDate ? { paymentDate: parsedDate } : {}),
          },
          select: { id: true },
        })
      }
      await syncEndorsementOpex(id)
    } else if (source === 'ADS') {
      await prisma.ad.update({
        where: { id },
        data: {
          spent: amount,
          ...(parsedDate ? { scheduleDate: parsedDate } : {}),
          ...(description ? { accountName: description } : {}),
        },
        select: { id: true },
      })
      await syncAdOpex(id)
    } else {
      return { error: 'Sumber item pengeluaran tidak dikenal' }
    }

    return { success: true }
  } catch (err: unknown) {
    console.error('Error in updateOpexItemRecord:', err)
    const msg = err instanceof Error ? err.message : 'Gagal memperbarui data pengeluaran'
    return { error: msg }
  }
}

export async function deleteManualExpenseRecord(idStr: string): Promise<ActionState> {
  const id = parseSafeBigInt(idStr)
  if (id === null) return { error: 'ID pengeluaran tidak valid' }

  try {
    const existing = await prisma.marcomExpense.findUnique({
      where: { id },
      select: { id: true, expenseId: true },
    })

    if (!existing) return { error: 'Data pengeluaran tidak ditemukan' }

    if (existing.expenseId) {
      await deleteOpexByExpenseId(existing.expenseId)
    }
    await deleteBiayaRab(id)

    await prisma.marcomExpense.delete({
      where: { id },
    })

    return { success: true }
  } catch (err: unknown) {
    console.error('Error in deleteManualExpenseRecord:', err)
    const msg = err instanceof Error ? err.message : 'Gagal menghapus pengeluaran'
    return { error: msg }
  }
}

export async function requestOpexReceiptUploadUrl(permintaan: PermintaanLink): Promise<LinkUnggah> {
  try {
    return await buatLinkUnggah({
      supabase: getPosSupabase(),
      bucket: 'opex-invoices',
      folder: 'invoices',
      permintaan,
    })
  } catch (err: unknown) {
    console.error('[requestOpexReceiptUploadUrl] Error:', err)
    const msg = err instanceof Error ? err.message : 'Gagal menyiapkan unggahan bukti nota'
    return { ok: false, pesan: msg }
  }
}

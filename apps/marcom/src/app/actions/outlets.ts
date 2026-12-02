'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/auth'
import { getPosSupabase } from '@/lib/supabase-pos'
import { rencanakanSinkronOutlet } from '@/lib/outletPosSync'
import { statusOutletMarcom, statusOutletPos, type MarcomOutletStatus } from '@/lib/outletAktif'
import { resetAutoSyncOutletCache, terapkanRencanaSinkronOutlet } from '@/lib/outletPosSyncServer'

export type ActionState = {
  success?: boolean
  error?: string
  data?: any
}

function revalidateAllOutletConsumers() {
  revalidatePath('/dashboard/outlets')
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/endorsements')
  revalidatePath('/dashboard/budget')
  revalidatePath('/dashboard/budget/opex')
  revalidatePath('/dashboard/ads')
  revalidatePath('/dashboard/calendar')
  revalidatePath('/dashboard/content-planner')
}

export async function syncOutletsFromPosSupabase(): Promise<ActionState> {
  const user = await getCurrentUser()
  if (!user) {
    return { error: 'Unauthorized: Harap login terlebih dahulu' }
  }

  try {
    const supabase = getPosSupabase()
    const { data: sbOutlets, error } = await supabase
      .from('outlets')
      .select('id, name, type, region, address, phone, is_active, status, deleted_at')
      .order('name', { ascending: true })

    if (error || !sbOutlets) {
      return { error: `Gagal mengambil data outlet dari Supabase: ${error?.message || 'Unknown error'}` }
    }

    const marcomOutlets = await prisma.outlet.findMany({
      select: {
        id: true,
        name: true,
        type: true,
        posOutletId: true,
        posName: true,
        posType: true,
        region: true,
        address: true,
        phone: true,
        status: true,
        isActive: true,
      },
    })
    const plan = rencanakanSinkronOutlet(
      sbOutlets.map((o) => {
        const status = statusOutletPos(o)
        return {
          id: String(o.id),
          name: String(o.name || ''),
          type: String(o.type || 'outlet'),
          region: o.region,
          address: o.address,
          phone: o.phone,
          status,
          isActive: status === 'active',
          isDeleted: o.deleted_at != null,
        }
      }),
      marcomOutlets,
      'penuh'
    )
    await terapkanRencanaSinkronOutlet(plan)
    resetAutoSyncOutletCache()
    revalidateAllOutletConsumers()

    return {
      success: true,
      data: {
        updated: plan.updates.length,
        created: plan.creates.length,
        skipped: plan.skipped,
        total: sbOutlets.length,
      },
    }
  } catch (err: any) {
    console.error('Failed to sync outlets from POS:', err)
    return { error: err?.message || 'Gagal menyinkronkan outlet dari Supabase' }
  }
}

export async function createOutlet(
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await getCurrentUser()
  if (!user) {
    return { error: 'Unauthorized: Harap login terlebih dahulu' }
  }

  const name = (formData.get('name') as string)?.trim()
  const type = (formData.get('type') as string) || 'INTERNAL'
  const posOutletId = (formData.get('posOutletId') as string)?.trim() || null
  const region = (formData.get('region') as string)?.trim() || null
  const address = (formData.get('address') as string)?.trim() || null
  const phone = (formData.get('phone') as string)?.trim() || null
  const rawStatus = formData.get('status') as string | null
  const isActiveParam = formData.get('isActive')
  const status: MarcomOutletStatus = rawStatus
    ? statusOutletMarcom({ status: rawStatus })
    : isActiveParam === 'false'
    ? 'inactive'
    : 'active'
  const isActive = status === 'active'

  if (!name) {
    return { error: 'Nama cabang/outlet wajib diisi' }
  }

  try {
    const existing = await prisma.outlet.findUnique({
      where: { name },
      select: { id: true },
    })

    if (existing) {
      return { error: `Outlet dengan nama "${name}" sudah terdaftar` }
    }

    await prisma.outlet.create({
      data: {
        name,
        type,
        posOutletId,
        region,
        address,
        phone,
        status,
        isActive,
      },
    })

    revalidateAllOutletConsumers()
    return { success: true }
  } catch (err: any) {
    console.error('Failed to create outlet:', err)
    return { error: err?.message || 'Gagal menambahkan outlet' }
  }
}

export async function updateOutlet(
  id: string,
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await getCurrentUser()
  if (!user) {
    return { error: 'Unauthorized: Harap login terlebih dahulu' }
  }

  const name = (formData.get('name') as string)?.trim()
  const type = (formData.get('type') as string) || 'INTERNAL'
  const posOutletId = (formData.get('posOutletId') as string)?.trim() || null
  const region = (formData.get('region') as string)?.trim() || null
  const address = (formData.get('address') as string)?.trim() || null
  const phone = (formData.get('phone') as string)?.trim() || null
  const rawStatus = formData.get('status') as string | null
  const isActiveParam = formData.get('isActive')
  const status: MarcomOutletStatus = rawStatus
    ? statusOutletMarcom({ status: rawStatus })
    : isActiveParam === 'true'
    ? 'active'
    : 'inactive'
  const isActive = status === 'active'

  if (!name) {
    return { error: 'Nama cabang/outlet wajib diisi' }
  }

  try {
    const outletId = BigInt(id)

    const existing = await prisma.outlet.findFirst({
      where: {
        name,
        NOT: { id: outletId },
      },
      select: { id: true },
    })

    if (existing) {
      return { error: `Outlet dengan nama "${name}" sudah digunakan` }
    }

    await prisma.outlet.update({
      where: { id: outletId },
      data: {
        name,
        type,
        posOutletId,
        region,
        address,
        phone,
        status,
        isActive,
      },
    })

    revalidateAllOutletConsumers()
    return { success: true }
  } catch (err: any) {
    console.error('Failed to update outlet:', err)
    return { error: err?.message || 'Gagal mengubah outlet' }
  }
}

export async function updateOutletStatus(id: string, nextStatus: MarcomOutletStatus): Promise<ActionState> {
  const user = await getCurrentUser()
  if (!user) {
    return { error: 'Unauthorized' }
  }

  const normalized = statusOutletMarcom({ status: nextStatus })
  try {
    const outletId = BigInt(id)
    await prisma.outlet.update({
      where: { id: outletId },
      data: {
        status: normalized,
        isActive: normalized === 'active',
      },
    })

    revalidateAllOutletConsumers()
    return { success: true }
  } catch (err: any) {
    console.error('Failed to update outlet status:', err)
    return { error: err?.message || 'Gagal mengubah status outlet' }
  }
}

export async function toggleOutletActive(id: string, currentStatus: boolean): Promise<ActionState> {
  return updateOutletStatus(id, currentStatus ? 'inactive' : 'active')
}

export async function deleteOutlet(id: string): Promise<ActionState> {
  const user = await getCurrentUser()
  if (!user) {
    return { error: 'Unauthorized' }
  }

  try {
    const outletId = BigInt(id)

    const [endorsementCount, adCount] = await Promise.all([
      prisma.endorsement.count({ where: { outletId } }),
      prisma.ad.count({ where: { outletId } }),
    ])

    if (endorsementCount > 0 || adCount > 0) {
      return {
        error: `Tidak dapat menghapus outlet ini karena masih memiliki ${endorsementCount} data endorsement dan ${adCount} data ads. Anda dapat menonaktifkan statusnya saja.`,
      }
    }

    await prisma.outlet.delete({
      where: { id: outletId },
    })

    revalidateAllOutletConsumers()
    return { success: true }
  } catch (err: any) {
    console.error('Failed to delete outlet:', err)
    return { error: err?.message || 'Gagal menghapus outlet' }
  }
}

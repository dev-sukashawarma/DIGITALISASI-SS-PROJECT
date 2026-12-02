import { getCurrentUser } from '@/lib/auth'
import { getMonthlyBudgetMatrix } from '@/app/actions/budgets'
import { getOpexData } from '@/app/actions/opex'
import { prisma, ensureDatabaseSchema } from '@/lib/prisma'
import { statusOutletMarcom } from '@/lib/outletAktif'
import { isHiddenOutlet } from '@/lib/outletPosSync'
import { pastikanOutletPosTersinkron } from '@/lib/outletPosSyncServer'
import BudgetMatrixView from './BudgetMatrixView'

export const dynamic = 'force-dynamic'

export default async function BudgetPage() {
  await ensureDatabaseSchema()
  await pastikanOutletPosTersinkron()

  const user = await getCurrentUser()
  const now = new Date()
  const defaultMonth = now.getMonth() + 1
  const defaultYear = now.getFullYear()

  const [data, opexSummary, outlets] = await Promise.all([
    getMonthlyBudgetMatrix(defaultMonth, defaultYear),
    getOpexData(defaultMonth, defaultYear),
    prisma.outlet.findMany({
      where: {
        NOT: {
          OR: [
            { posType: { in: ['test', 'system'] } },
            { name: { contains: 'tes', mode: 'insensitive' } },
          ],
        },
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, type: true, posType: true, status: true, isActive: true },
    }),
  ])

  const serializedOutlets = outlets
    .filter((o) => !isHiddenOutlet(o.name, o.posType))
    .map((o) => {
      const status = statusOutletMarcom(o)
      return {
        id: o.id.toString(),
        name: o.name,
        type: o.type,
        status,
        isActive: status === 'active',
      }
    })

  return (
    <BudgetMatrixView
      initialData={data}
      initialOpexSummary={opexSummary}
      outlets={serializedOutlets}
      userRole={user?.role || 'MARCOM'}
    />
  )
}

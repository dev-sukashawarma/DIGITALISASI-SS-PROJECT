'use server'

import { requireRole, PERAN_KEUANGAN } from '@/lib/authz'
import { createServiceClient } from '@/lib/supabase/server'
import { ambilDataProrata, type ProrataAuxiliaryData } from '@/lib/server/dataProrata'

// Tipe sengaja TIDAK di-re-export dari berkas 'use server' (transform server action
// menjadikannya nilai runtime → ReferenceError). Impor tipenya dari lib/server/dataProrata.

/**
 * Data pelengkap kalkulasi prorata OPEX untuk layar (Laba Rugi, Buku Kas).
 * Memuat slip gaji & gaji master per orang — hanya untuk peran keuangan.
 */
export async function getProrataAuxiliaryDataAction({
  from,
  to,
}: {
  from: string
  to: string
}): Promise<ProrataAuxiliaryData> {
  await requireRole(PERAN_KEUANGAN)
  // Pola `const supabase = …` dipertahankan: tes paritas finance menukar baris ini
  // dengan getServiceSupabase() (apps/finance/src/lib/profit.parity.test.ts).
  const supabase = createServiceClient()
  return ambilDataProrata(supabase, { from, to })
}

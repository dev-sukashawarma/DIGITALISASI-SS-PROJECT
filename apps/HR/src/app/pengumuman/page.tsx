'use client'

import { useState } from 'react'
import { useAuth } from '@suka/auth'
import { HalamanPengumuman } from '@suka/design-system'
import { createClient } from '@/lib/supabase'

export default function PengumumanPage() {
  const { outletStaff, loading } = useAuth()
  const [supabase] = useState(() => createClient())

  return <HalamanPengumuman supabase={supabase} role={loading ? undefined : (outletStaff?.role ?? null)} />
}

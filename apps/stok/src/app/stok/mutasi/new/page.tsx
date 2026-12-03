'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { MutasiForm } from '@/components/stok/MutasiForm'
import { Skeleton } from '@suka/design-system'

export default function NewMutasiPage() {
  const { outletStaff } = useAuth()
  const { selectedOutletId } = useOutletScope()

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Ajukan Mutasi"
          subtitle="Kirim pengajuan transfer stok antar outlet"
          backHref="/stok/mutasi"
          backLabel="Kembali ke Daftar Mutasi"
        />

        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6">
          {!outletStaff ? (
            <div className="space-y-4">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-56 w-full rounded-2xl" />
            </div>
          ) : !selectedOutletId ? (
            <div className="bg-suka-surface border border-suka-border/60 rounded-2xl p-8 text-center space-y-4">
              <p className="text-sm font-bold text-suka-danger">Pilih outlet terlebih dahulu</p>
              <Link
                href="/stok/mutasi"
                className="inline-flex items-center justify-center min-h-11 px-5 py-2.5 bg-suka-orange hover:bg-suka-orange-dark text-white rounded-xl text-sm font-bold transition-colors"
              >
                Kembali ke Daftar Mutasi
              </Link>
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="space-y-4">
                  <Skeleton className="h-12 w-full rounded-xl" />
                  <Skeleton className="h-48 w-full rounded-2xl" />
                </div>
              }
            >
              <MutasiForm outletId={selectedOutletId} />
            </Suspense>
          )}
        </div>
      </div>
    </AppLayout>
  )
}

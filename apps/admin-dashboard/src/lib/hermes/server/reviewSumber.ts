// Loader data Google Reviews (SukaReview) untuk Hermes Agent.
// Terhubung ke Supabase SukaReview (jika SUKAREVIEW_SUPABASE_URL disetel) atau Supabase pusat (svc).
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { jakartaDate } from '@/lib/ownerDashboardCache'
import type {
  AlertReviewBaris,
  FilterAlertReview,
  FilterReview,
  KonteksReview,
  OutletRatingBaris,
  ReviewBaris,
} from '../review/tipe'

const DEFAULT_SUKAREVIEW_URL = 'https://scvnmaelsamtreuetcpa.supabase.co'
const DEFAULT_SUKAREVIEW_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNjdm5tYWVsc2FtdHJldWV0Y3BhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MjE4Mzc0MywiZXhwIjoyMTA3NzU5NzQzfQ.epXlCRJsHC32myEDQfJ0hacWqii3IWW3vTa4H-gnlS4'

function dapatkanClientSukaReview(svcDefault: SupabaseClient): SupabaseClient {
  let url = process.env.SUKAREVIEW_SUPABASE_URL || DEFAULT_SUKAREVIEW_URL
  let key =
    process.env.SUKAREVIEW_SERVICE_ROLE_KEY ||
    process.env.SUKAREVIEW_SUPABASE_ANON_KEY ||
    DEFAULT_SUKAREVIEW_KEY

  // Tangkis jika environment variable masih membawa project lama yang dibekukan Supabase
  if (url.includes('ajvzmicqtwgrcknovubf')) {
    url = DEFAULT_SUKAREVIEW_URL
    key = DEFAULT_SUKAREVIEW_KEY
  }

  if (url && key) {
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
  return svcDefault
}

export function buatKonteksReview(svc: SupabaseClient, sekarang: Date): KonteksReview {
  const hariIni = jakartaDate(sekarang)
  const client = dapatkanClientSukaReview(svc)

  let cacheOutlets: Promise<OutletRatingBaris[]> | null = null

  return {
    hariIni,

    outlets: () =>
      (cacheOutlets ??= (async () => {
        try {
          // Prioritas 1: Ambil dari business_locations (data live Google Business Profile dari PantauReview)
          const { data: bizData, error: bizError } = await client
            .from('business_locations')
            .select('id, name, slug, city, rating_average, review_count, is_active')
            .order('name', { ascending: true })

          if (!bizError && bizData && bizData.length > 0) {
            return (bizData as any[]).map((r): OutletRatingBaris => {
              const totalUlasan = Number(r.review_count) || 0
              const ratingRataRata = totalUlasan > 0 ? (Number(r.rating_average) || 0) : 0
              return {
                id: r.id,
                nama: r.name ?? 'Cabang',
                slug: r.slug ?? '',
                kota: r.city ?? null,
                ratingRataRata,
                totalUlasan,
                statusOperasional:
                  totalUlasan === 0
                    ? 'no_reviews'
                    : ratingRataRata >= 4.5
                      ? 'good'
                      : ratingRataRata >= 4.0
                        ? 'watch'
                        : ratingRataRata >= 3.5
                          ? 'attention'
                          : 'critical',
                isActive: Boolean(r.is_active ?? true),
              }
            })
          }

          // Prioritas 2: Ambil dari tabel outlets SukaReview
          const { data, error } = await client
            .from('outlets')
            .select('id, name, slug, city, current_rating, total_reviews, status, is_active')
            .order('name', { ascending: true })

          if (!error && data && data.length > 0) {
            return ((data ?? []) as any[]).map((r): OutletRatingBaris => {
              const totalUlasan = Number(r.total_reviews) || 0
              const ratingRataRata = totalUlasan > 0 ? (Number(r.current_rating) || 0) : 0
              return {
                id: r.id,
                nama: r.name ?? 'Cabang',
                slug: r.slug ?? '',
                kota: r.city ?? null,
                ratingRataRata,
                totalUlasan,
                statusOperasional: r.status ?? 'good',
                isActive: Boolean(r.is_active ?? true),
              }
            })
          }

          // Prioritas 3: Fallback ke Supabase pusat jika di database review belum ada data cabang
          console.warn('[hermes-review] fallback ke Supabase pusat untuk outlets')
          const { data: centralData, error: centralError } = await svc
            .from('outlets')
            .select('id, name, slug, region, is_active')
            .order('name', { ascending: true })

          if (!centralError && centralData && centralData.length > 0) {
            return (centralData as any[]).map((r): OutletRatingBaris => ({
              id: r.id,
              nama: r.name ?? 'Cabang',
              slug: r.slug ?? '',
              kota: r.region ?? null,
              ratingRataRata: 0,
              totalUlasan: 0,
              statusOperasional: 'good',
              isActive: Boolean(r.is_active ?? true),
            }))
          }

          return []
        } catch (e) {
          console.warn('[hermes-review] gagal ambil outlets:', e)
          return []
        }
      })()),

    reviews: async (filter?: FilterReview): Promise<ReviewBaris[]> => {
      try {
        const limit = Math.min(Math.max(filter?.limit ?? 50, 1), 1000)

        // Prioritas 1: Schema PantauReview (business_locations, review_text, author_name, review_created_at)
        let q = client
          .from('reviews')
          .select('id, google_review_id, location_id, author_name, rating, review_text, sentiment, urgency, review_created_at, business_locations:location_id(name)')
          .order('review_created_at', { ascending: false })

        if (filter?.outletId) q = q.eq('location_id', filter.outletId)
        if (filter?.hanyaNegatif) {
          q = q.or('rating.lte.2,sentiment.eq.negative')
        } else {
          if (filter?.minRating !== undefined) q = q.gte('rating', filter.minRating)
          if (filter?.maxRating !== undefined) q = q.lte('rating', filter.maxRating)
          if (filter?.sentimen) q = q.eq('sentiment', filter.sentimen)
        }
        if (filter?.sinceIso) q = q.gte('review_created_at', filter.sinceIso)
        q = q.limit(limit)

        const { data, error } = await q
        if (!error && data && data.length > 0) {
          return (data as any[]).map((r): ReviewBaris => ({
            id: r.id,
            googleReviewId: r.google_review_id,
            outletId: r.location_id,
            outletNama: r.business_locations?.name ?? 'Cabang Suka Shawarma',
            reviewer: r.author_name ?? 'Google User',
            rating: Number(r.rating) || 0,
            komentar: r.review_text ?? null,
            sentimen: r.sentiment ?? null,
            ringkasanAi: null,
            urgensi: r.urgency ?? null,
            kategori: [],
            googleCreatedAt: r.review_created_at,
          }))
        }

        // Prioritas 2: Schema SukaReview lama (outlets, comment, reviewer_name, google_created_at)
        const terapkanFilterSukaReview = (builder: any, kolomTanggal: string) => {
          let b = builder
          if (filter?.outletId) b = b.eq('outlet_id', filter.outletId)
          if (filter?.hanyaNegatif) {
            b = b.or('rating.lte.2,sentiment.eq.negative')
          } else {
            if (filter?.minRating !== undefined) b = b.gte('rating', filter.minRating)
            if (filter?.maxRating !== undefined) b = b.lte('rating', filter.maxRating)
            if (filter?.sentimen) b = b.eq('sentiment', filter.sentimen)
          }
          if (filter?.sinceIso) b = b.gte(kolomTanggal, filter.sinceIso)
          return b.limit(limit)
        }

        const qFallback = terapkanFilterSukaReview(
          client
            .from('reviews')
            .select('id, google_review_id, outlet_id, reviewer_name, rating, comment, sentiment, ai_summary, urgency, google_created_at, outlets(name), review_categories(category)')
            .order('google_created_at', { ascending: false }),
          'google_created_at',
        )

        let resFallback: any = await qFallback
        if (resFallback.error && resFallback.error.code === 'PGRST200') {
          resFallback = await terapkanFilterSukaReview(
            client
              .from('reviews')
              .select('id, outlet_id, rating, comment, reviewer_name, created_at, sentiment, ai_summary, urgency')
              .order('created_at', { ascending: false }),
            'created_at',
          )
        }

        if (resFallback.error) {
          console.warn('[hermes-review] reviews query warn:', resFallback.error.message)
          return []
        }

        return ((resFallback.data ?? []) as any[]).map((r): ReviewBaris => {
          const kategoriArr: string[] = Array.isArray(r.review_categories)
            ? r.review_categories.map((c: any) => c.category).filter(Boolean)
            : []

          return {
            id: r.id,
            googleReviewId: r.google_review_id,
            outletId: r.outlet_id,
            outletNama: r.outlets?.name ?? 'Cabang Suka Shawarma',
            reviewer: r.reviewer_name ?? 'Google User',
            rating: Number(r.rating) || 0,
            komentar: r.comment ?? null,
            sentimen: r.sentiment ?? null,
            ringkasanAi: r.ai_summary ?? null,
            urgensi: r.urgency ?? null,
            kategori: kategoriArr,
            googleCreatedAt: r.google_created_at || r.created_at,
          }
        })
      } catch (e) {
        console.warn('[hermes-review] gagal ambil reviews:', e)
        return []
      }
    },

    alerts: async (filter?: FilterAlertReview): Promise<AlertReviewBaris[]> => {
      try {
        let q = client
          .from('alerts')
          .select('id, outlet_id, type, severity, title, message, status, created_at, resolved_at, outlets(name)')
          .order('created_at', { ascending: false })

        if (filter?.status) q = q.eq('status', filter.status)
        if (filter?.severity) q = q.eq('severity', filter.severity)
        if (filter?.outletId) q = q.eq('outlet_id', filter.outletId)

        const limit = Math.min(Math.max(filter?.limit ?? 20, 1), 50)
        q = q.limit(limit)

        const { data, error } = await q
        if (error) {
          console.warn('[hermes-review] alerts query warn:', error.message)
          return []
        }

        return ((data ?? []) as any[]).map((r): AlertReviewBaris => ({
          id: r.id,
          outletId: r.outlet_id,
          outletNama: r.outlets?.name ?? 'Cabang Suka Shawarma',
          tipe: r.type,
          severity: r.severity,
          judul: r.title,
          pesan: r.message,
          status: r.status,
          createdAt: r.created_at,
          resolvedAt: r.resolved_at ?? null,
        }))
      } catch (e) {
        console.warn('[hermes-review] gagal ambil alerts:', e)
        return []
      }
    },
  }
}

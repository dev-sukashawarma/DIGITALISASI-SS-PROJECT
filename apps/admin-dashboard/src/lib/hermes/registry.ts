import { z } from 'zod'
import type { KonteksPenjualan } from '@/lib/sukaBot/alat/penjualan'
import type { Domain } from './domain'
import type { AlatMcp, HasilAlat } from './mcp'
import type { KonteksAbsensi, KonteksHrRinci } from './absensi/tipe'
import type { KonteksFinance } from './finance/tipe'
import type { KonteksStokHermes } from './stok/tipe'
import type { KonteksSistemHermes } from './sistem/tipe'
import type { KonteksReview } from './review/tipe'
import type { KonteksMitra } from './mitra/tipe'
import type { KonteksFinance2 } from './finance2/tipe'
import type { KonteksPersediaan } from './persediaan/tipe'
import type { KonteksHppTarget } from './hppTarget/tipe'
import type { KonteksAppRetail } from './appRetail/tipe'
import { ALAT_PENJUALAN } from './alat/penjualan'
import { ALAT_ABSENSI } from './alat/absensi'
import { ALAT_HR_RINCI } from './alat/hrRinci'
import { ALAT_FINANCE } from './alat/finance'
import { ALAT_STOK } from './alat/stok'
import { ALAT_SISTEM } from './alat/sistem'
import { ALAT_REVIEW } from './alat/review'
import { ALAT_PNL } from './alat/pnl'
import { ALAT_MITRA } from './alat/mitra'
import { ALAT_RINGKASAN_KAS } from './alat/ringkasanKas'
import { ALAT_PERSEDIAAN } from './alat/persediaan'
import { ALAT_HPP_TARGET } from './alat/hppTarget'
import { ALAT_APP_RETAIL } from './alat/appRetail'

export interface KonteksHermes {
  penjualan: KonteksPenjualan
  absensi: KonteksAbsensi
  hrRinci: KonteksHrRinci
  finance: KonteksFinance
  stok: KonteksStokHermes
  sistem: KonteksSistemHermes
  review: KonteksReview
  mitra: KonteksMitra
  finance2: KonteksFinance2
  persediaan: KonteksPersediaan
  hppTarget: KonteksHppTarget
  appRetail: KonteksAppRetail
  sekarang: Date
}

export interface DefinisiAlat {
  nama: string
  domain: Domain
  deskripsi: string
  /** Nama layar sumber angka (meta.sumber). Default 'Rangkuman Penjualan'. */
  sumber?: string
  /** Catatan tetap untuk pembaca (meta.catatan), mis. batasan rumus. */
  catatanMeta?: string
  skema: z.ZodType
  /** Argumen contoh yang sah — dipakai test gerbang §6 (larangan data). */
  contoh: Record<string, unknown>
  jalankan(ctx: KonteksHermes, a: any): Promise<Record<string, unknown>>
}

export const ALAT_HERMES: DefinisiAlat[] = [
  ...ALAT_PENJUALAN,
  ...ALAT_ABSENSI,
  ...ALAT_HR_RINCI,
  ...ALAT_FINANCE,
  ...ALAT_STOK,
  ...ALAT_SISTEM,
  ...ALAT_REVIEW,
  ...ALAT_PNL,
  ...ALAT_MITRA,
  ...ALAT_RINGKASAN_KAS,
  ...ALAT_PERSEDIAAN,
  ...ALAT_HPP_TARGET,
  ...ALAT_APP_RETAIL,
]

export function skemaJson(s: z.ZodType): Record<string, unknown> {
  const toJson = (
    z as unknown as {
      toJSONSchema?: (schema: z.ZodType, opts?: { io?: 'input' | 'output' }) => Record<string, unknown>
    }
  ).toJSONSchema
  if (typeof toJson !== 'function') {
    return { type: 'object', properties: {} }
  }
  const { $schema: _abaikan, ...sisa } = toJson(s, { io: 'input' })
  return sisa
}

/**
 * Normalisasi argumen ringan agar panggilan dari ChatGPT/Claude (strict mode / alias)
 * lebih tahan banting:
 * - Buang nilai `null`, `undefined`, atau string kosong `""` pada field opsional.
 * - Peta alias `periode: "custom"` -> `"rentang"`.
 * - Bila alat punya field `periode` dan pemanggil mengirim `dari`/`sampai` tanpa `periode`,
 *   otomatis isi `periode: "rentang"`.
 */
export function normalisasiArgumenAlat(
  args: unknown,
  skemaInput: Record<string, unknown>,
): unknown {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return args
  const props =
    skemaInput && typeof skemaInput.properties === 'object' && skemaInput.properties
      ? (skemaInput.properties as Record<string, unknown>)
      : {}
  const required = new Set<string>(Array.isArray(skemaInput?.required) ? (skemaInput.required as string[]) : [])

  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(args as Record<string, unknown>)) {
    if (v === undefined || v === null) continue
    if (v === '' && !required.has(k)) continue
    out[k] = v
  }

  if ('periode' in props) {
    if (out.periode === 'custom') {
      out.periode = 'rentang'
    } else if (out.periode === undefined && (typeof out.dari === 'string' || typeof out.sampai === 'string')) {
      out.periode = 'rentang'
    }
  }

  return out
}

function formatIsuZod(i: any): string {
  const path = Array.isArray(i?.path) && i.path.length > 0 ? i.path.join('.') : '(akar)'
  if (i?.code === 'unrecognized_keys' && Array.isArray(i.keys) && i.keys.length > 0) {
    return `${path} kunci tidak dikenal: ${i.keys.join(', ')}`
  }
  const opsi = Array.isArray(i?.values) ? i.values : Array.isArray(i?.options) ? i.options : null
  if (opsi && opsi.length > 0) {
    return `${path} harus salah satu dari [${opsi.join(', ')}]`
  }
  if (i?.code === 'invalid_type' && i?.expected) {
    return `${path} harus bertipe ${String(i.expected)}`
  }
  return `${path} ${String(i?.message || 'tidak valid')}`
}

function adaCatatan(c: unknown): boolean {
  return Array.isArray(c) ? c.length > 0 : Boolean(c)
}

function bungkus(def: DefinisiAlat, ambilKonteks: () => Promise<KonteksHermes>): AlatMcp {
  const skemaInput = skemaJson(def.skema)
  return {
    nama: def.nama,
    domain: def.domain,
    deskripsi: def.deskripsi,
    skemaInput,
    async jalankan(args: unknown): Promise<HasilAlat> {
      const normalized = normalisasiArgumenAlat(args ?? {}, skemaInput)
      const p = def.skema.safeParse(normalized)
      if (!p.success) {
        return { ok: false, pesan: `Argumen tidak valid: ${p.error.issues.map(formatIsuZod).join('; ')}` }
      }
      try {
        const ctx = await ambilKonteks()
        const hasil = await def.jalankan(ctx, p.data)
        if (hasil.status === 'galat') return { ok: false, pesan: `Data tidak tersedia: ${String(hasil.pesan ?? 'galat')}` }
        return {
          ok: true,
          data: {
            ...hasil,
            meta: {
              sumber: def.sumber ?? 'Rangkuman Penjualan',
              dihitung_pada: ctx.sekarang.toISOString(),
              // `catatan` diisi alat SUKA Bot bila periode masih berjalan (hari ini/minggu ini).
              // Daftar kosong ([]) = tidak ada catatan; `[]` truthy di JS, jadi cek panjangnya.
              kelengkapan: adaCatatan(hasil.catatan) ? 'sebagian' : 'lengkap',
              ...(def.catatanMeta ? { catatan: def.catatanMeta } : {}),
            },
          },
        }
      } catch (e) {
        return { ok: false, pesan: `Data tidak tersedia: ${e instanceof Error ? e.message : String(e)}` }
      }
    },
  }
}

/** Konteks diambil malas & sekali per permintaan: initialize/tools/list tidak menyentuh DB. */
export function bangunAlatMcp(ambilKonteks: () => Promise<KonteksHermes>): AlatMcp[] {
  let janji: Promise<KonteksHermes> | null = null
  const sekali = () => (janji ??= ambilKonteks())
  return ALAT_HERMES.map((d) => bungkus(d, sekali))
}

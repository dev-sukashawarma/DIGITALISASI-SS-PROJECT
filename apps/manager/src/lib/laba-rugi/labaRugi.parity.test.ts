import { readdirSync, readFileSync, existsSync, statSync } from 'fs'
import { join, relative, resolve, sep } from 'path'
import { describe, expect, it } from 'vitest'

/**
 * Kontrak paritas Laba Rugi manager ↔ admin-dashboard.
 *
 * `apps/manager/src/lib/laba-rugi/**` adalah salinan berkas admin-dashboard dengan
 * jalur impor ditulis ulang (`@/lib/X` → `@/lib/laba-rugi/X`). Tanpa tes ini perbaikan
 * di admin (mis. STAFF_MASTER_FALLBACK_SEJAK, pilihTargetSisaHari, biaya Xendit)
 * diam-diam tidak ikut ke manager. Ubah berkas di admin, lalu salin ke sini.
 *
 * Peta jalur:
 *   lib/laba-rugi/closing/mitraPnlClosingData*.ts → admin src/app/actions/mitraPnlClosingData*.ts
 *   lib/laba-rugi/X                               → admin src/lib/X
 */

const MANAGER_LR = resolve(__dirname)
const ADMIN_SRC = resolve(__dirname, '../../../../admin-dashboard/src')

/** Berkas yang memang berbeda dari admin (atau tak punya padanan). Wajib beri alasan. */
const DIKECUALIKAN: Record<string, string> = {
  'bukuKasLink.ts': 'Tautan ke halaman Buku Kas memakai rute app manager, bukan admin.',
  'export/profitExportFetcher.ts': 'Ekspor manager memanggil Server Action manager (app/actions/labaRugi.ts), admin memakai klien browser.',
  'export/profitExportService.ts': 'Mengikuti profitExportFetcher manager (Server Action manager).',
  'zipStore.ts': 'Pembuat ZIP khusus ekspor manager (admin tak punya modul ini).',
  'logoBase64.ts': 'Aset khusus manager.',
  'useProfitFilter.ts': 'Store filter periode khusus app manager (admin tak punya modul ini).',
  'server/labaRugiQueries.ts': 'Kueri server manager untuk Server Action (admin memakai hook klien per kueri).',
  'server/prorataAuxiliaryCore.ts': 'Padanan admin lib/server/dataProrata.ts dengan nama fungsi berbeda (fetchProrataAuxiliaryDataCore); isinya disalin manual.',
}

/**
 * Penyesuaian baris yang sah per berkas: [teks di manager, teks di admin].
 * Dipakai hanya bila manager tak punya modul yang sama dengan admin.
 */
const PENYESUAIAN: Record<string, [string, string][]> = {
  'opexProrata.ts': [
    [
      "import type { ExpenseRow } from '@/components/laba-rugi/hooks'",
      "import type { ExpenseRow } from '@/hooks/useExpenses'",
    ],
  ],
  'labaRugi/biayaXendit.ts': [
    [
      "// Manager belum punya port hitung.ts admin; tipe disalin di sini (sama persis). Dijaga labaRugi.parity.test.ts.\n" +
        'export type BiayaXenditHarian = { outlet_id: string; tanggal: string; biaya: number }',
      "import type { BiayaXenditHarian } from './hitung'",
    ],
  ],
}

const norm = (s: string) => s.replace(/\r\n/g, '\n').trimEnd()

function normalisasiManager(rel: string, isi: string): string {
  let s = norm(isi)
    .replace(/@\/lib\/laba-rugi\/closing\/mitraPnl/g, '@/app/actions/mitraPnl')
    .replace(/@\/lib\/laba-rugi\//g, '@/lib/')
  for (const [m, a] of PENYESUAIAN[rel] ?? []) {
    if (!s.includes(m)) throw new Error(`Penyesuaian untuk ${rel} tidak ditemukan lagi — perbarui PENYESUAIAN: ${m}`)
    s = s.replace(m, a)
  }
  return s
}

function padananAdmin(rel: string): string {
  const nama = rel.split('/').pop()!
  if (rel.startsWith('closing/') && nama.startsWith('mitraPnlClosingData')) {
    return join(ADMIN_SRC, 'app/actions', nama)
  }
  return join(ADMIN_SRC, 'lib', rel)
}

function daftarBerkas(dir: string): string[] {
  const hasil: string[] = []
  for (const nama of readdirSync(dir)) {
    const p = join(dir, nama)
    if (statSync(p).isDirectory()) hasil.push(...daftarBerkas(p))
    else if (/\.tsx?$/.test(nama) && !/\.test\.tsx?$/.test(nama)) hasil.push(p)
  }
  return hasil
}

const SEMUA = daftarBerkas(MANAGER_LR)
  .map(p => relative(MANAGER_LR, p).split(sep).join('/'))
  .sort()
const DIBANDINGKAN = SEMUA.filter(rel => !(rel in DIKECUALIKAN))

describe('Paritas Laba Rugi manager ↔ admin-dashboard', () => {
  it('setiap berkas lib/laba-rugi punya padanan admin atau masuk DIKECUALIKAN', () => {
    const tanpaPadanan = DIBANDINGKAN.filter(rel => !existsSync(padananAdmin(rel)))
    expect(tanpaPadanan).toEqual([])
  })

  it('daftar DIKECUALIKAN tidak memuat berkas yang sudah tidak ada', () => {
    const basi = Object.keys(DIKECUALIKAN).filter(rel => !SEMUA.includes(rel))
    expect(basi).toEqual([])
  })

  it.each(DIBANDINGKAN.filter(rel => existsSync(padananAdmin(rel))))('%s identik dengan admin', rel => {
    const manager = normalisasiManager(rel, readFileSync(join(MANAGER_LR, rel), 'utf8'))
    const admin = norm(readFileSync(padananAdmin(rel), 'utf8'))
    expect(manager).toBe(admin)
  })
})

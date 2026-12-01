import { describe, it, expect } from 'vitest'
import { filterSetelah, fetchAllPagesKeyset } from './keyset'

describe('filterSetelah', () => {
  it('dua kolom naik', () => {
    expect(filterSetelah(['created_at', 'id'], ['2026-11-20T03:00:00.123456+00:00', 'u1'], 'asc')).toBe(
      'created_at.gt."2026-11-20T03:00:00.123456+00:00",and(created_at.eq."2026-11-20T03:00:00.123456+00:00",id.gt."u1")'
    )
  })

  it('dua kolom turun memakai lt', () => {
    expect(filterSetelah(['created_at', 'id'], ['T', 'u1'], 'desc')).toBe('created_at.lt."T",and(created_at.eq."T",id.lt."u1")')
  })

  it('satu kolom', () => {
    expect(filterSetelah(['id'], ['u9'], 'asc')).toBe('id.gt."u9"')
  })

  it('tiga kolom berjenjang', () => {
    expect(filterSetelah(['a', 'b', 'c'], ['1', '2', '3'], 'asc')).toBe(
      'a.gt."1",and(a.eq."1",b.gt."2"),and(a.eq."1",b.eq."2",c.gt."3")'
    )
  })
})

/** Klien palsu PostgREST: memahami .order/.or(keyset dua kolom)/.limit secukupnya untuk uji. */
function klienPalsu(rows: { created_at: string; id: string }[]) {
  const panggilan: string[] = []
  const build = () => {
    let filter: string | null = null
    let lim = Infinity
    const q: any = {
      order: () => q,
      or: (f: string) => {
        filter = f
        return q
      },
      gte: () => q,
      lte: () => q,
      limit: (n: number) => {
        lim = n
        return q
      },
      then: (res: any) => {
        panggilan.push(filter ?? '(awal)')
        let data = [...rows].sort((a, b) => (a.created_at === b.created_at ? (a.id < b.id ? -1 : 1) : a.created_at < b.created_at ? -1 : 1))
        if (filter) {
          const m = /^created_at\.gt\."([^"]+)",and\(created_at\.eq\."[^"]+",id\.gt\."([^"]+)"\)$/.exec(filter)!
          const [c, i] = [m[1], m[2]]
          data = data.filter((r) => r.created_at > c || (r.created_at === c && r.id > i))
        }
        return Promise.resolve({ data: data.slice(0, lim), error: null }).then(res)
      },
    }
    return q
  }
  return { build, panggilan }
}

describe('fetchAllPagesKeyset', () => {
  const pad = (n: number) => String(n).padStart(5, '0')
  // 1.200 baris berbagi created_at yang sama -> batas halaman jatuh di tengah kelompok kembar
  const rows = Array.from({ length: 2500 }, (_, n) => ({
    created_at: n < 1200 ? '2026-11-20T03:00:00.123456+00:00' : `2026-11-21T00:00:00.${pad(n)}0+00:00`,
    id: `id-${pad(n)}`,
  }))

  it('mengambil semua baris tanpa dobel dan urut', async () => {
    const { build, panggilan } = klienPalsu(rows)
    const hasil = await fetchAllPagesKeyset<any>(build, ['created_at', 'id'], 'asc', 1000)
    expect(hasil.length).toBe(2500)
    expect(new Set(hasil.map((r) => r.id)).size).toBe(2500)
    expect(hasil.map((r) => r.id)).toEqual(rows.map((r) => r.id))
    expect(panggilan.length).toBe(3)
  })

  it('berhenti saat setelahHalaman mengembalikan true', async () => {
    const { build, panggilan } = klienPalsu(rows)
    const dilihat: number[] = []
    const hasil = await fetchAllPagesKeyset<any>(build, ['created_at', 'id'], 'asc', 1000, {
      setelahHalaman: (hal) => {
        dilihat.push(hal.length)
        return true
      },
    })
    expect(hasil.length).toBe(1000)
    expect(dilihat).toEqual([1000])
    expect(panggilan.length).toBe(1)
  })

  it('maksHalaman membatasi jumlah halaman', async () => {
    const { build, panggilan } = klienPalsu(rows)
    const hasil = await fetchAllPagesKeyset<any>(build, ['created_at', 'id'], 'asc', 1000, { maksHalaman: 2 })
    expect(hasil.length).toBe(2000)
    expect(panggilan.length).toBe(2)
  })

  it('halaman lanjutan memasang batas kolom pertama agar indeks terpakai', async () => {
    const batas: string[] = []
    let halaman = 0
    const build = () => {
      const q: any = {
        or: () => q,
        gte: (k: string, v: string) => (batas.push(`gte ${k} ${v}`), q),
        lte: (k: string, v: string) => (batas.push(`lte ${k} ${v}`), q),
        limit: () => q,
        // Halaman pertama 1 baris, berikutnya kosong (batas panggilan agar uji tak menggantung).
        then: (res: any) =>
          Promise.resolve({ data: halaman++ % 2 === 0 ? [{ created_at: 'T1', id: 'a' }] : [], error: null }).then(res),
      }
      return q
    }
    await fetchAllPagesKeyset<any>(build, ['created_at', 'id'], 'asc', 1)
    expect(batas).toEqual(['gte created_at T1'])
    batas.length = 0
    await fetchAllPagesKeyset<any>(build, ['created_at', 'id'], 'desc', 1)
    expect(batas).toEqual(['lte created_at T1'])
  })

  it('mengulang halaman yang kena statement timeout, lalu menyerah dengan galat', async () => {
    let gagal = 2
    const build = () => {
      const q: any = {
        limit: () => q,
        then: (res: any) =>
          Promise.resolve(
            gagal-- > 0 ? { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } } : { data: [{ id: 'x' }], error: null }
          ).then(res),
      }
      return q
    }
    expect(await fetchAllPagesKeyset<any>(build, ['id'], 'asc', 1000)).toEqual([{ id: 'x' }])

    gagal = 99
    await expect(fetchAllPagesKeyset<any>(build, ['id'], 'asc', 1000)).rejects.toMatchObject({ code: '57014' })
  })

  it('galat selain timeout tidak diulang', async () => {
    let panggil = 0
    const build = () => {
      const q: any = {
        limit: () => q,
        then: (res: any) => (panggil++, Promise.resolve({ data: null, error: { code: '42P01', message: 'x' } }).then(res)),
      }
      return q
    }
    await expect(fetchAllPagesKeyset<any>(build, ['id'], 'asc', 1000)).rejects.toMatchObject({ code: '42P01' })
    expect(panggil).toBe(1)
  })

  it('kursor memakai string mikrodetik apa adanya', async () => {
    const { build, panggilan } = klienPalsu(rows)
    await fetchAllPagesKeyset<any>(build, ['created_at', 'id'], 'asc', 1000)
    expect(panggilan[1]).toContain('2026-11-20T03:00:00.123456+00:00')
  })
})

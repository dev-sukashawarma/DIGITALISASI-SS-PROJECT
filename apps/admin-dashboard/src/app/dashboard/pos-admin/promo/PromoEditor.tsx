'use client'

import type { ReactNode } from 'react'
import { ArrowRight, Ban, CalendarClock, Gift, Info, Percent, Receipt, Smartphone, Store, Tag, Wallet } from 'lucide-react'
import { CurrencyInput } from '@suka/design-system'
import { DateTimeField, Segmented, Stepper, Switch, TimeInput } from '@/components/ui/controls'
import { formatWib, fromWibInputValue, toWibInputValue, WIB_LABEL } from '@/lib/timezone'
import { getPromoStatus } from '@/lib/promoSchedule'
import { nonMainShawarmaMenuIds } from '@/lib/promoEligibility'
import { FOOD_APPS, PILIHAN_PEMBULATAN, adaFoodAppAktif, foodAppAktif, hargaPromoPerKanal, kunciPembulatan, pembulatanKanal, petaPembulatanEfektif } from '@/lib/hargaPromoPerKanal'
import PromoDailyScheduleEditor from './PromoDailyScheduleEditor'
import { MenuExclusionPicker, MenuThumb, OutletQuotaEditor, OutletScopeBadge, OutletScopePicker, RewardMenuPicker, StatusBadge, promoRule, rupiah } from './promoParts'
import type { MenuItem, Outlet, OutletPromo, PromoField } from './promoTypes'

const INPUT =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none transition-colors placeholder:font-medium placeholder:text-slate-400 focus:border-suka-orange focus:ring-2 focus:ring-suka-orange/15'

function Section({ icon, title, hint, children }: { icon: ReactNode; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-slate-100 pt-5 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-suka-orange/10 text-suka-brown">{icon}</span>
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
          {hint && <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{hint}</p>}
        </div>
      </div>
      <div className="sm:pl-11">{children}</div>
    </section>
  )
}

function SwitchRow({ title, hint, checked, onChange }: { title: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-800">{title}</p>
        <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
      </div>
      <Switch size="sm" checked={checked} onChange={onChange} label={title} />
    </div>
  )
}

/**
 * Saklar Food Apps per aplikasi. Tiap aplikasi dihitung dari harga channel-nya
 * sendiri; tombol di judul menyalakan/mematikan keempatnya sekaligus.
 */
function FoodAppsSwitches({ promo, onChange }: { promo: OutletPromo; onChange: (field: PromoField, value: any) => void }) {
  const jumlahAktif = FOOD_APPS.filter(app => foodAppAktif(promo, app.kolom)).length
  const semua = jumlahAktif === FOOD_APPS.length
  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-800">Food Apps</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {jumlahAktif === 0 ? 'Belum ada aplikasi yang dipilih.' : `${jumlahAktif} dari ${FOOD_APPS.length} aplikasi menyala.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange('apply_to_food_apps', !semua)}
          className="shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-bold text-suka-brown hover:bg-suka-orange/10"
        >
          {semua ? 'Matikan semua' : 'Nyalakan semua'}
        </button>
      </div>
      <ul className="divide-y divide-slate-100">
        {FOOD_APPS.map(app => (
          <li key={app.kolom} className="flex items-center justify-between gap-4 px-3.5 py-2.5">
            <span className="text-sm font-semibold text-slate-700">{app.nama}</span>
            <Switch
              size="sm"
              checked={foodAppAktif(promo, app.kolom)}
              onChange={v => onChange(app.kolom, v)}
              label={`Promo di ${app.nama}`}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Harga sebelum → sesudah promo untuk tiap kanal yang menyala. Tiap kanal
 * dihitung dari harganya sendiri (kasir, GoFood, TikTok Go, …), sama seperti POS.
 */
function PratinjauHargaKanal({ menu, promo }: { menu: MenuItem; promo: OutletPromo }) {
  const baris = hargaPromoPerKanal(menu, promo)
  if (baris.length === 0) {
    return <p className="text-xs font-semibold text-slate-600">Nyalakan kanal penjualan di bawah untuk melihat harga promonya.</p>
  }
  return (
    <dl className="w-full max-w-md divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white text-xs">
      {baris.map(b => (
        <div key={b.label} className="flex items-center justify-between gap-3 px-3 py-2">
          <dt className="min-w-0 truncate font-semibold text-slate-700">{b.label}</dt>
          <dd className="shrink-0 tabular-nums">
            <span className="text-slate-500 line-through">{rupiah(b.hargaAwal)}</span>{' '}
            <span className="font-bold text-emerald-700">{rupiah(b.hargaPromo)}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

const OPSI_PEMBULATAN = PILIHAN_PEMBULATAN.map(k => ({ value: String(k), label: k === 0 ? 'Tidak' : rupiah(k) }))

/**
 * Pembulatan harga promo per kanal yang menyala. Kasir Toko & Order Website
 * memakai pembulatan_harga; tiap Food App punya pilihannya sendiri
 * (pembulatan_per_kanal), karena GoFood, GrabFood, dan ShopeeFood membulatkan
 * harga promo dengan cara berbeda (mis. 12%: Grab 45.760, GoFood 45.800,
 * ShopeeFood 46.000).
 */
function PembulatanHarga({ promo, onChange }: { promo: OutletPromo; onChange: (field: PromoField, value: any) => void }) {
  const diKasir = promo.apply_to_offline !== false
  const diWebsite = Boolean(promo.sync_to_order_online)
  const baris: { kunci: string; label: string; nilai: number; ubah: (v: number) => void }[] = []
  if (diKasir || diWebsite) {
    baris.push({
      kunci: 'kasir',
      label: diKasir && diWebsite ? 'Kasir Toko & Website' : diKasir ? 'Kasir Toko' : 'Order Website',
      nilai: pembulatanKanal(promo, null),
      ubah: v => onChange('pembulatan_harga', v > 0 ? v : null),
    })
  }
  for (const app of FOOD_APPS) {
    if (!foodAppAktif(promo, app.kolom)) continue
    baris.push({
      kunci: app.kolom,
      label: app.nama,
      nilai: pembulatanKanal(promo, app.kolom),
      ubah: v => onChange('pembulatan_per_kanal', { ...petaPembulatanEfektif(promo), [kunciPembulatan(app.kolom)]: v }),
    })
  }
  if (baris.length === 0) return null
  const tunggal = baris.length === 1

  return (
    <div className="space-y-1.5">
      <span className="text-xs font-bold text-slate-600">Bulatkan harga promo ke atas</span>
      {tunggal ? (
        <Segmented label="Bulatkan harga promo ke atas" value={String(baris[0].nilai)} onChange={v => baris[0].ubah(Number(v))} options={OPSI_PEMBULATAN} />
      ) : (
        <div className="space-y-2">
          {baris.map(b => (
            <div key={b.kunci} className="grid items-center gap-1.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
              <span className="text-xs font-bold text-slate-700">{b.label}</span>
              <Segmented label={`Pembulatan ${b.label}`} value={String(b.nilai)} onChange={v => b.ubah(Number(v))} options={OPSI_PEMBULATAN} />
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-slate-500">
        {!tunggal
          ? 'Samakan dengan harga promo di masing-masing aplikasi. Hasilnya terlihat di pratinjau harga di atas; tidak pernah melebihi harga normal.'
          : baris[0].nilai > 0
            ? `Contoh: Rp 55.440 jadi ${rupiah(Math.ceil(55440 / baris[0].nilai) * baris[0].nilai)}. Tidak pernah melebihi harga normal.`
            : 'Harga sesudah diskon dipakai apa adanya, mis. Rp 55.440.'}
      </p>
    </div>
  )
}

/**
 * Daftar kanal aktif untuk ringkasan, mis. "Food Apps saja", "GoFood, GrabFood"
 * atau "Kasir Toko, Food Apps". Keempat Food App menyala → disingkat "Food Apps".
 */
export function kanalAktifLabel(promo: OutletPromo): string {
  if (promo.discount_type === 'buy_one_get_one') return 'Kasir Toko saja'
  const apps = FOOD_APPS.filter(app => foodAppAktif(promo, app.kolom)).map(app => app.nama)
  const kanal = [
    promo.apply_to_offline !== false ? 'Kasir Toko' : null,
    ...(apps.length === FOOD_APPS.length ? ['Food Apps'] : apps),
    promo.sync_to_order_online ? 'Order Website' : null,
  ].filter(Boolean) as string[]
  if (kanal.length === 0) return 'belum ada kanal'
  return kanal.length === 1 ? `${kanal[0]} saja` : kanal.join(', ')
}

/** Kartu ringkasan berbentuk tiket: aturan promo dalam satu kalimat. */
export function PromoTicket({
  promo,
  rule,
  trigger,
  reward,
  outlets,
  outletIds,
  mounted,
  now,
  stacked = false,
}: {
  promo: OutletPromo
  rule: string
  trigger?: MenuItem
  reward?: MenuItem
  outlets: Outlet[]
  outletIds: string[]
  mounted: boolean
  now: number
  /** Kolom sempit: gambar di atas, kalimat aturan di bawah. */
  stacked?: boolean
}) {
  const isBxgy = promo.discount_type === 'buy_one_get_one'
  return (
    <div className="relative overflow-hidden rounded-2xl border border-suka-orange/25 bg-suka-cream/70">
      <div className={stacked ? "flex flex-col items-start gap-3 p-4" : "flex items-center gap-3 p-4"}>
        {isBxgy && trigger && reward ? (
          <div className="flex shrink-0 items-center gap-1.5">
            <MenuThumb menu={trigger} size={44} className="h-11 w-11 rounded-xl ring-2 ring-white" />
            <ArrowRight className="h-4 w-4 text-suka-orange" />
            <MenuThumb menu={reward} size={44} className="h-11 w-11 rounded-xl ring-2 ring-white" />
          </div>
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-suka-orange shadow-sm">
            {isBxgy ? <Gift className="h-5 w-5" /> : <Tag className="h-5 w-5" />}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-suka-brown/60">{promo.promo_name?.trim() || 'Ringkasan promo'}</p>
          <p className="font-display text-lg leading-tight text-suka-brown sm:text-xl">{rule}</p>
        </div>
      </div>
      {/* Garis sobek tiket */}
      <div className="relative mx-4 border-t-2 border-dashed border-suka-orange/25">
        <span className="absolute -left-6 -top-[9px] h-4 w-4 rounded-full bg-white" />
        <span className="absolute -right-6 -top-[9px] h-4 w-4 rounded-full bg-white" />
      </div>
      <div className="flex flex-wrap items-center gap-1.5 px-4 py-3">
        {mounted && <StatusBadge status={getPromoStatus(promo, now)} />}
        <OutletScopeBadge outlets={outlets} selectedIds={outletIds} />
        {isBxgy ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
            <Store className="h-3 w-3" /> Hanya kasir offline
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
            <Smartphone className="h-3 w-3" /> {kanalAktifLabel(promo)}
          </span>
        )}
      </div>
    </div>
  )
}

function PercentInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="relative w-full sm:w-48">
      <input
        aria-label="Persentase diskon"
        inputMode="decimal"
        value={value ? String(value) : ''}
        placeholder="0"
        onChange={e => {
          const n = Number(e.target.value.replace(',', '.').replace(/[^\d.]/g, ''))
          onChange(Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0)
        }}
        className={`${INPUT} pr-10 text-base`}
      />
      <Percent className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  )
}

export default function PromoEditor({
  promo,
  menu,
  menuItems,
  outlets,
  outletIds,
  rewardId,
  onChange,
  mounted,
  now,
  hideTicket = false,
  takenOutlets = {},
}: {
  promo: OutletPromo
  /** Menu pemicu (hanya promo per menu). */
  menu?: MenuItem
  menuItems: MenuItem[]
  outlets: Outlet[]
  outletIds: string[]
  rewardId: string | null
  onChange: (field: PromoField, value: any) => void
  mounted: boolean
  now: number
  /** Modal per menu menampilkan tiket di kolom kiri, bukan di atas form. */
  hideTicket?: boolean
  /** Outlet yang sudah dipakai promo lain untuk menu yang sama (id → nama promo). */
  takenOutlets?: Record<string, string>
}) {
  const isGlobal = promo.scope === 'global'
  const isBxgy = promo.discount_type === 'buy_one_get_one'
  const isAccumulativeGlobalBxgy = isGlobal && isBxgy && Boolean(promo.is_accumulative)
  const lockedExcludedIds = isAccumulativeGlobalBxgy ? nonMainShawarmaMenuIds(menuItems) : []
  const effectiveExcludedIds = Array.from(
    new Set([...(Array.isArray(promo.excluded_menu_item_ids) ? promo.excluded_menu_item_ids : []), ...lockedExcludedIds]),
  )
  const reward = menuItems.find(m => m.id === rewardId)
  const rule = promoRule(promo, reward?.name || 'menu gratis')
  const today = mounted ? toWibInputValue(new Date(now).toISOString()).slice(0, 10) : undefined
  const hasDailyHours = !!(promo.daily_start_time || promo.daily_end_time)
  const quotaShared = isBxgy && promo.quota_scope === 'global'
  const isCustomOutletQuota = !quotaShared && promo.outlet_usage_limits != null
  const quotaMode: 'uniform' | 'custom' | 'global' = quotaShared ? 'global' : isCustomOutletQuota ? 'custom' : 'uniform'

  const handleQuotaModeChange = (nextMode: 'uniform' | 'custom' | 'global') => {
    if (nextMode === 'global') {
      onChange('quota_scope', 'global')
      onChange('outlet_usage_limits', null)
      return
    }
    if (nextMode === 'custom') {
      const nextLimits: Record<string, number | null> = {}
      for (const id of outletIds) {
        const existing = promo.outlet_usage_limits && Object.prototype.hasOwnProperty.call(promo.outlet_usage_limits, id)
          ? promo.outlet_usage_limits[id]
          : (promo.usage_limit ?? null)
        nextLimits[id] = existing ?? null
      }
      onChange('quota_scope', 'per_outlet')
      onChange('outlet_usage_limits', nextLimits)
      return
    }
    const firstCustomLimit = promo.outlet_usage_limits
      ? Object.values(promo.outlet_usage_limits).find((v): v is number => typeof v === 'number' && v > 0) ?? null
      : null
    onChange('quota_scope', 'per_outlet')
    if (!promo.usage_limit && firstCustomLimit) {
      onChange('usage_limit', firstCustomLimit)
    }
    onChange('outlet_usage_limits', null)
  }

  const typeOptions = [
    { value: 'percentage' as const, label: 'Diskon %', icon: <Percent className="h-3.5 w-3.5" /> },
    { value: 'nominal' as const, label: 'Potongan Rp', icon: <Wallet className="h-3.5 w-3.5" /> },
    { value: 'buy_one_get_one' as const, label: 'Beli X Gratis Y', icon: <Gift className="h-3.5 w-3.5" /> },
  ]

  return (
    <div className="space-y-6">
      {!hideTicket && <PromoTicket promo={promo} rule={rule} trigger={menu} reward={reward} outlets={outlets} outletIds={outletIds} mounted={mounted} now={now} />}

      <Section icon={<Tag className="h-4 w-4" />} title="Jenis promo">
        <div className="space-y-4">
          <Segmented label="Jenis promo" value={promo.discount_type} options={typeOptions} onChange={v => onChange('discount_type', v)} />

          {promo.discount_type === 'percentage' && (
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-slate-600">Besar diskon</span>
              <PercentInput value={promo.discount_value || 0} onChange={v => onChange('discount_value', v)} />
              {menu && promo.discount_value > 0 && <PratinjauHargaKanal menu={menu} promo={promo} />}
            </div>
          )}

          {promo.discount_type === 'nominal' && (
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-slate-600">Besar potongan</span>
              <div className="w-full sm:w-56">
                <CurrencyInput aria-label="Besar potongan" value={promo.discount_value || 0} onChange={v => onChange('discount_value', v)} className={`${INPUT} pl-10 text-base`} />
              </div>
              {menu && promo.discount_value > 0 && <PratinjauHargaKanal menu={menu} promo={promo} />}
            </div>
          )}

          {!isBxgy && <PembulatanHarga promo={promo} onChange={onChange} />}

          {isBxgy && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-14 text-xs font-bold uppercase tracking-wide text-slate-500">Beli</span>
                <Stepper value={promo.buy_quantity ?? 1} onChange={v => onChange('buy_quantity', v)} label="jumlah beli" />
                <span className="min-w-0 text-sm font-bold text-slate-800">{menu ? menu.name : 'menu apa saja'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-14 text-xs font-bold uppercase tracking-wide text-emerald-700">Gratis</span>
                <Stepper value={promo.get_quantity ?? 1} onChange={v => onChange('get_quantity', v)} label="jumlah gratis" />
              </div>
              <RewardMenuPicker menuItems={menuItems} value={rewardId} onChange={id => onChange('reward_menu_item_id', id)} />
              <div className="space-y-1.5 pt-1">
                <span className="block text-xs font-bold text-slate-600">Pola pemberian hadiah</span>
                <Segmented
                  label="Pola pemberian hadiah"
                  value={promo.is_accumulative ? 'accumulative' : 'single'}
                  onChange={v => onChange('is_accumulative', v === 'accumulative')}
                  options={[
                    { value: 'single', label: 'Sekali per transaksi' },
                    { value: 'accumulative', label: 'Kelipatan jumlah beli' },
                  ]}
                />
              </div>
              <p className="flex items-start gap-1.5 text-xs text-slate-500">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {promo.is_accumulative
                  ? isGlobal
                    ? `Menu gratis otomatis masuk keranjang kasir seharga Rp 0 dan bertambah sesuai kelipatan beli menu utama (Shawarma, Suka Suka, Chick N Chips; contoh: beli ${(promo.buy_quantity ?? 1) * 3} gratis ${(promo.get_quantity ?? 1) * 3}). ADD-ON, Topping, Suka Drink, Paket/Combo, dan menu Rp 0 otomatis tidak dihitung.`
                    : `Menu gratis otomatis masuk keranjang kasir seharga Rp 0 dan bertambah sesuai kelipatan beli (contoh: beli ${(promo.buy_quantity ?? 1) * 3} gratis ${(promo.get_quantity ?? 1) * 3}). Tidak digabung promo lain.`
                  : 'Menu gratis otomatis masuk keranjang kasir seharga Rp 0. Maksimal sekali per transaksi, tidak digabung promo lain. Kalau menu gratis sedang habis, promo tidak berlaku.'}
              </p>
            </div>
          )}
        </div>
      </Section>

      <Section icon={<Receipt className="h-4 w-4" />} title="Nama promo" hint="Tampil di struk & laporan. Wajib untuk promo terjadwal.">
        <input
          value={promo.promo_name || ''}
          onChange={e => onChange('promo_name', e.target.value)}
          placeholder={menu ? `Contoh: Promo ${menu.name}` : 'Contoh: Promo Kemerdekaan'}
          className={INPUT}
        />
      </Section>

      <Section
        icon={<Store className="h-4 w-4" />}
        title="Outlet"
        hint={isGlobal ? 'Outlet lain bisa punya promo semua menu yang berbeda — tambah promo baru di daftar.' : 'Outlet lain bisa punya promo berbeda untuk menu ini — tambah varian di kolom kiri.'}
      >
        <OutletScopePicker outlets={outlets} selectedIds={outletIds} onChange={ids => onChange('outlet_ids', ids)} takenBy={takenOutlets} />
      </Section>

      {isGlobal && (
        <Section
          icon={<Ban className="h-4 w-4" />}
          title="Menu yang dikecualikan"
          hint={
            isAccumulativeGlobalBxgy
              ? 'Untuk B1G1 kelipatan, hanya menu utama (Shawarma, Suka Suka, Chick N Chips) yang dihitung. ADD-ON, Topping, Suka Drink, Combo/Bundling, dan menu Rp 0 otomatis dikunci di luar promo. Anda masih bisa mengecualikan menu utama tertentu bila perlu.'
              : isBxgy
                ? 'Menu yang dipilih di sini tidak ikut memicu promo Beli X Gratis Y.'
                : 'Menu ini tidak mendapat diskon. Kalau menu tersebut punya promo per menu, promo itulah yang dipakai.'
          }
        >
          <MenuExclusionPicker
            menuItems={menuItems}
            selectedIds={effectiveExcludedIds}
            lockedIds={lockedExcludedIds}
            onChange={ids => onChange('excluded_menu_item_ids', ids)}
          />
        </Section>
      )}

      <Section icon={<CalendarClock className="h-4 w-4" />} title={`Jadwal (${WIB_LABEL})`} hint="Kosongkan semua agar promo berlaku selama dinyalakan.">
        <div className="space-y-4">
          {/* Satu kolom: panel editor sempit, dua kolom membuat tanggal patah. */}
          <div className="grid grid-cols-1 gap-3">
            <DateTimeField
              label="Mulai"
              emptyLabel="Langsung berlaku"
              defaultTime="00:00"
              today={today}
              value={mounted ? toWibInputValue(promo.start_date) : ''}
              onChange={v => onChange('start_date', fromWibInputValue(v))}
            />
            <DateTimeField
              label="Selesai"
              emptyLabel="Tanpa batas akhir"
              defaultTime="23:59"
              today={today}
              value={mounted ? toWibInputValue(promo.end_date) : ''}
              onChange={v => onChange('end_date', fromWibInputValue(v))}
            />
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-800">Jam tertentu setiap hari</p>
                <p className="mt-0.5 text-xs text-slate-500">Happy hour — di luar jam ini promo mati walau tanggal masih berlaku.</p>
              </div>
              <Switch
                size="sm"
                checked={hasDailyHours}
                label="Jam tertentu setiap hari"
                onChange={on => {
                  onChange('daily_start_time', on ? '17:00:00' : null)
                  onChange('daily_end_time', on ? '20:00:00' : null)
                }}
              />
            </div>
            {hasDailyHours && (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-500">Dari jam</span>
                  <TimeInput value={promo.daily_start_time?.slice(0, 5) || ''} label="Jam mulai harian" onChange={t => onChange('daily_start_time', `${t}:00`)} />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-500">Sampai jam</span>
                  <TimeInput value={promo.daily_end_time?.slice(0, 5) || ''} label="Jam selesai harian" onChange={t => onChange('daily_end_time', `${t}:00`)} />
                </div>
              </div>
            )}
            <div className="border-t border-slate-100 pt-3">
              <PromoDailyScheduleEditor
                value={promo.daily_schedule}
                startDate={promo.start_date}
                dailyStartTime={promo.daily_start_time}
                dailyEndTime={promo.daily_end_time}
                onChange={value => onChange('daily_schedule', value)}
              />
            </div>
          </div>

          {mounted && (
            <p className="text-xs font-medium text-slate-500">
              {promo.daily_schedule && promo.daily_schedule.length > 0
                ? `Aktif di ${promo.daily_schedule.length} tanggal terdaftar.`
                : !promo.start_date && !promo.end_date
                  ? 'Tanpa jadwal — berlaku selama promo dinyalakan.'
                  : `${promo.start_date ? `Mulai ${formatWib(promo.start_date)}` : 'Mulai sejak dinyalakan'} · ${promo.end_date ? `selesai ${formatWib(promo.end_date)}` : 'tanpa batas akhir'}`}
            </p>
          )}
        </div>
      </Section>

      <Section icon={<Wallet className="h-4 w-4" />} title="Syarat & kuota">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {!isBxgy && (
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-slate-600">Minimum belanja</span>
              <CurrencyInput
                aria-label="Minimum belanja"
                value={promo.min_purchase || 0}
                onChange={v => onChange('min_purchase', v || null)}
                className={`${INPUT} pl-10`}
              />
              <p className="text-[11px] text-slate-500">Biarkan 0 jika tanpa minimum.</p>
            </div>
          )}
          {(isGlobal || isBxgy) && (
            <div className={`space-y-2.5 ${isCustomOutletQuota || isBxgy ? 'lg:col-span-2' : ''}`}>
              <span className="block text-xs font-bold text-slate-600">Batas kuota pemakaian</span>
              <Segmented
                label="Pola kuota"
                value={quotaMode}
                onChange={handleQuotaModeChange}
                options={
                  isBxgy
                    ? [
                        { value: 'uniform', label: 'Sama tiap outlet' },
                        { value: 'custom', label: 'Beda tiap outlet' },
                        { value: 'global', label: 'Gabungan outlet' },
                      ]
                    : [
                        { value: 'uniform', label: 'Sama tiap outlet' },
                        { value: 'custom', label: 'Beda tiap outlet' },
                      ]
                }
              />

              {isCustomOutletQuota ? (
                <OutletQuotaEditor
                  outlets={outlets}
                  selectedIds={outletIds}
                  limits={promo.outlet_usage_limits || {}}
                  usages={promo.outlet_usages}
                  defaultLimit={promo.usage_limit}
                  onChangeLimit={(outletId, limit) => {
                    const next: Record<string, number | null> = {}
                    for (const id of outletIds) {
                      next[id] =
                        id === outletId
                          ? limit
                          : promo.outlet_usage_limits && Object.prototype.hasOwnProperty.call(promo.outlet_usage_limits, id)
                            ? promo.outlet_usage_limits[id]
                            : (promo.usage_limit ?? null)
                    }
                    onChange('outlet_usage_limits', next)
                  }}
                  onApplyAll={limit => {
                    const next: Record<string, number | null> = {}
                    for (const id of outletIds) next[id] = limit
                    onChange('usage_limit', limit)
                    onChange('outlet_usage_limits', next)
                  }}
                />
              ) : (
                <div className="max-w-md space-y-1.5">
                  <input
                    aria-label="Batas kuota"
                    inputMode="numeric"
                    placeholder="Tanpa batas"
                    value={promo.usage_limit || ''}
                    onChange={e => {
                      const n = Number(e.target.value.replace(/\D/g, ''))
                      onChange('usage_limit', n > 0 ? n : null)
                    }}
                    className={INPUT}
                  />
                  <p className="text-[11px] text-slate-500">
                    {quotaShared
                      ? 'Satu kuota dipakai bersama seluruh outlet yang dipilih.'
                      : 'Setiap outlet terpilih mendapat batas kuota yang sama. Kosongkan jika tak terbatas.'}
                  </p>
                  {promo.usage_limit ? (
                    <div className="space-y-1">
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-suka-orange transition-[width] duration-300"
                          style={{ width: `${Math.min(100, ((promo.current_usage || 0) / promo.usage_limit) * 100)}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-semibold text-slate-600">
                        Terpakai{quotaShared ? ' semua outlet' : ' tertinggi per outlet'}: {promo.current_usage || 0} / {promo.usage_limit}
                      </p>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          )}
        </div>
      </Section>

      <Section icon={<Smartphone className="h-4 w-4" />} title="Kanal penjualan">
        {isBxgy ? (
          <p className="rounded-xl bg-slate-50 px-3.5 py-3 text-xs font-medium text-slate-600">
            Beli X Gratis Y hanya berlaku di kasir POS (offline & endorse). Food Apps, TikTok Go, dan Order Website otomatis tidak ikut.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-slate-600">
              Nyalakan kanal tempat promo ini berlaku. Masing-masing bisa dipilih sendiri, misalnya Food Apps saja.
            </p>
            <SwitchRow
              title="Kasir Toko (Walk-in & Kiosk)"
              hint="Pembeli yang datang langsung ke outlet, lewat kasir maupun kiosk."
              checked={promo.apply_to_offline !== false}
              onChange={v => onChange('apply_to_offline', v)}
            />
            <FoodAppsSwitches promo={promo} onChange={onChange} />
            <SwitchRow
              title="Order Website"
              hint="Sinkron ke Order Online. Promo terjadwal dikirim nonaktif — simpan ulang saat jadwalnya tiba."
              checked={promo.sync_to_order_online || false}
              onChange={v => onChange('sync_to_order_online', v)}
            />
            {promo.apply_to_offline === false && !adaFoodAppAktif(promo) && !promo.sync_to_order_online ? (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800">
                Belum ada kanal yang dipilih — promo ini tidak akan berlaku di mana pun. Nyalakan minimal satu.
              </p>
            ) : (
              <p className="text-xs font-semibold text-slate-700">
                Berlaku di: {kanalAktifLabel(promo)}
              </p>
            )}
          </div>
        )}
      </Section>
    </div>
  )
}

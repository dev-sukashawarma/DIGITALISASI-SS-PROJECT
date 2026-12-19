import {
  DoorClosed,
  LayoutDashboard, Users, Store, Activity,
  CalendarClock, CalendarHeart, Banknote,
  PieChart, DollarSign, Target, BellRing, Tags, Wallet, BookOpen,
  Package, FileText, Settings, ShoppingCart, Truck, TrendingDown, Printer, Table2, HeartHandshake, Camera, type LucideIcon, MessageSquare, ArrowRightLeft, UploadCloud, UserCheck, Percent, BadgeCheck, ClipboardList, Smartphone, GalleryHorizontal, ImagePlus, Settings2,
  CalendarDays, Megaphone, FileCheck, AlertTriangle, Award, Coins, Ticket, Sparkles, KeyRound, Sliders, Tablet, HelpCircle
} from 'lucide-react'

export type Role = 'ADMIN_HR' | 'OWNER' | 'ADMIN' | 'MITRA' | 'LEADER' | 'AREA_MANAGER' | 'PURCHASING' | 'MARCOM'

export type NavItem = {
  href: string
  label: string
  shortLabel?: string
  icon: LucideIcon
  roles: Role[]
  /** Role yang menampilkan item ini di tab bar mobile. Maksimal 4 item per role. */
  primary?: Role[]
  /**
   * Sub-menu satu tingkat. Induknya tetap punya `href` sendiri (halaman
   * gabungan), anak-anaknya menyempitkan tampilan itu. Anak TIDAK boleh punya
   * `children` lagi — dijaga oleh test.
   */
  children?: NavItem[]
}
/** Sebuah "pintu" navigasi — kelompok besar berlabel bahasa awam. */
export type NavGroup = {
  title: string
  icon: LucideIcon
  items: NavItem[]
  roles: Role[]
  /** Satu item saja: sidebar menampilkannya sebagai tautan langsung, tanpa dropdown. */
  langsung?: boolean
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Leader Dashboard',
    icon: Store,
    roles: ['LEADER'],
    items: [
      { href: '/dashboard/leader', label: 'Ringkasan Leader', shortLabel: 'Overview', icon: LayoutDashboard, roles: ['LEADER'] },
      { href: '/dashboard/leader/petty-cash', label: 'Top Up Petty Cash', shortLabel: 'Petty Cash', icon: Banknote, roles: ['LEADER'] },
      { href: '/dashboard/leader/sales', label: 'Penjualan & Target', shortLabel: 'Penjualan', icon: Target, roles: ['LEADER'] },
      { href: '/dashboard/leader/stock', label: 'Stok Cabang', shortLabel: 'Stok', icon: Package, roles: ['LEADER'] },
    ],
  },
  {
    title: 'Area Manager Dashboard',
    icon: Store,
    roles: ['AREA_MANAGER'],
    items: [
      { href: '/dashboard/area-manager/petty-cash', label: 'Approval Petty Cash', shortLabel: 'Petty Cash', icon: Banknote, roles: ['AREA_MANAGER'] },
    ],
  },
  {

    title: 'Portal Mitra',
    icon: HeartHandshake,
    roles: ['MITRA'],
    items: [
      { href: '/dashboard/mitra', label: 'Dashboard Saya', shortLabel: 'Dashboard', icon: LayoutDashboard, roles: ['MITRA'] },
      { href: '/dashboard/mitra/transfer', label: 'Transfer Bagi Hasil', shortLabel: 'Bukti TF', icon: ArrowRightLeft, roles: ['MITRA'] },
      { href: '/dashboard/mitra/tim', label: 'Tim Outlet', shortLabel: 'Tim', icon: Users, roles: ['MITRA'] },
      { href: '/dashboard/mitra/saran', label: 'Saran & Kritik', shortLabel: 'Saran', icon: MessageSquare, roles: ['MITRA'] },
      { href: '/dashboard/mitra/panduan', label: 'Panduan & FAQ', shortLabel: 'Panduan', icon: HelpCircle, roles: ['MITRA'] },
    ],
  },
  {
    title: 'Laporan Internal',
    icon: Wallet,
    roles: ['OWNER', 'ADMIN'],
    items: [
      { href: '/dashboard/owner', label: 'Ringkasan Bisnis', shortLabel: 'Ringkasan', icon: PieChart, roles: ['OWNER', 'ADMIN'], primary: ['ADMIN'] },
      { href: '/dashboard/owner/rekap-absensi', label: 'Rekap Absensi (Stealth)', shortLabel: 'Absensi Stealth', icon: Camera, roles: ['OWNER'] },
      {
        href: '/dashboard/owner/profit',
        label: 'Laba Rugi',
        shortLabel: 'Laba Rugi',
        icon: DollarSign,
        roles: ['OWNER', 'ADMIN'],
        children: [
          { href: '/dashboard/owner/profit/internal', label: 'Laba Rugi Internal', shortLabel: 'Internal', icon: Store, roles: ['OWNER', 'ADMIN'] },
          { href: '/dashboard/owner/profit/mitra', label: 'Laba Rugi Mitra', shortLabel: 'Mitra', icon: HeartHandshake, roles: ['OWNER', 'ADMIN'] },
        ],
      },
      // Sepasang: yang satu untuk MENCATAT, yang satu untuk MENGANALISIS.
      // Sengaja bertetangga supaya orang tak perlu menebak ada di pintu mana.
      { href: '/dashboard/reports/input-pengeluaran', label: 'Buku Kas (OPEX)', shortLabel: 'Buku Kas', icon: Wallet, roles: ['OWNER', 'ADMIN'] },
      { href: '/dashboard/owner/petty-cash', label: 'Petty Cash (Khusus)', shortLabel: 'Petty Cash', icon: Banknote, roles: ['OWNER', 'ADMIN'] },
      { href: '/dashboard/owner/expenses', label: 'Analisis Pengeluaran', shortLabel: 'Biaya', icon: TrendingDown, roles: ['OWNER', 'ADMIN'] },
      // Rincian dari satu irisan kategori di Analisis Pengeluaran — ditaruh
      // tepat di bawahnya supaya pendalamannya tak berpindah pintu.
      { href: '/dashboard/owner/waste', label: 'Kerugian Waste', shortLabel: 'Waste', icon: TrendingDown, roles: ['OWNER', 'ADMIN'] },
      { href: '/dashboard/owner/targets', label: 'Target & Pesan', shortLabel: 'Target', icon: Target, roles: ['OWNER', 'ADMIN'] },
      { href: '/dashboard/budget-outlet', label: 'Budget Outlet', shortLabel: 'Budget', icon: Wallet, roles: ['OWNER', 'ADMIN'] },
      { href: '/dashboard/owner/kelola-mitra', label: 'Dashboard Kemitraan', shortLabel: 'Kemitraan', icon: HeartHandshake, roles: ['ADMIN'] },
      { href: '/dashboard/bahan-baku', label: 'Master Bahan Baku', shortLabel: 'Bahan Baku', icon: Tags, roles: ['OWNER'] },
    ],
  },
  {
    title: 'Penjualan & Kinerja',
    icon: FileText,
    roles: ['OWNER', 'ADMIN'],
    items: [
      { href: '/dashboard/reports/pos', label: 'Rangkuman Penjualan', shortLabel: 'Penjualan', icon: PieChart, roles: ['OWNER', 'ADMIN'], primary: ['ADMIN'] },
      { href: '/dashboard/reports/rekap-struk', label: 'Rekap Cetak Struk', shortLabel: 'Struk', icon: Printer, roles: ['OWNER', 'ADMIN'] },
      // "Selisih Stok" (/dashboard/reports/shrinkage) sengaja dilepas dari nav
      // atas permintaan owner — halamannya TETAP ADA dan masih bisa dibuka
      // lewat URL. Kembalikan barisnya di sini kalau mau ditampilkan lagi.
      { href: '/dashboard/reports/target-harian', label: 'Target Harian', shortLabel: 'Target', icon: Target, roles: ['OWNER', 'ADMIN'] },
      { href: '/dashboard/reports/crew-bonus', label: 'Bonus Crew', shortLabel: 'Bonus', icon: UserCheck, roles: ['OWNER', 'ADMIN'] },
      { href: '/dashboard/owner/rekap-bulanan', label: 'Rekap Bulanan', shortLabel: 'Rekap', icon: Table2, roles: ['OWNER', 'ADMIN'] },
      { href: '/dashboard/owner/closing-hub', label: 'EOM Closing HUB', shortLabel: 'Closing HUB', icon: FileCheck, roles: ['OWNER', 'ADMIN'] },
    ],
  },
  {
    title: 'Manajemen Produk',
    icon: Package,
    roles: ['ADMIN'],
    // "Monitoring Stok" (/dashboard/stok-monitoring) & "Detail Opname Outlet"
    // (/dashboard/opname) dilepas dari nav atas permintaan owner — halamannya
    // TETAP ADA dan masih bisa dibuka lewat URL.
    items: [
      { href: '/dashboard/bahan-baku', label: 'Master Bahan Baku', shortLabel: 'Bahan Baku', icon: Tags, roles: ['ADMIN'] },
      { href: '/dashboard/resep', label: 'Manajemen Resep', shortLabel: 'Resep', icon: BookOpen, roles: ['ADMIN'] },
    ],
  },
  {
    title: 'Manajemen Outlet',
    icon: Store,
    roles: ['ADMIN'],
    langsung: true,
    items: [
      // Satu menu bertab: Semua Outlet (/outlets) + Persiapan (/pembukaan-outlet).
      { href: '/dashboard/outlets', label: 'Outlet', shortLabel: 'Outlet', icon: Store, roles: ['ADMIN'] },
    ],
  },
  {
    title: 'Pembelian',
    icon: ShoppingCart,
    roles: ['ADMIN', 'PURCHASING'],
    items: [
      { href: '/dashboard/pembelian/perlu-dibeli', label: 'Perlu Dibeli', shortLabel: 'Perlu Dibeli', icon: BellRing, roles: ['ADMIN', 'PURCHASING'] },
      { href: '/dashboard/pembelian', label: 'Purchase Order', shortLabel: 'PO', icon: ShoppingCart, roles: ['ADMIN', 'PURCHASING'], primary: ['ADMIN'] },
      { href: '/dashboard/pembelian/permintaan', label: 'Permintaan Pembelian', shortLabel: 'Permintaan', icon: FileText, roles: ['ADMIN', 'PURCHASING'] },
      { href: '/dashboard/pembelian/supplier', label: 'Master Supplier', shortLabel: 'Supplier', icon: Truck, roles: ['ADMIN', 'PURCHASING'] },
      { href: '/dashboard/bahan-baku', label: 'Master Bahan Baku', shortLabel: 'Bahan Baku', icon: Tags, roles: ['PURCHASING'] },
      { href: '/dashboard/reports/pembelian', label: 'Laporan Pembelian', shortLabel: 'Laporan', icon: PieChart, roles: ['ADMIN', 'PURCHASING'] },
    ],
  },
  {
    title: 'Kemitraan',
    icon: HeartHandshake,
    roles: ['OWNER'],
    items: [
      { href: '/dashboard/owner/kelola-mitra', label: 'Dashboard Kemitraan', shortLabel: 'Kemitraan', icon: HeartHandshake, roles: ['OWNER'] },
      { href: '/dashboard/pembukaan-outlet', label: 'Pembukaan Outlet', shortLabel: 'Buka Outlet', icon: Sparkles, roles: ['OWNER'] },
      { href: '/dashboard/penutupan-outlet', label: 'Penutupan Outlet', shortLabel: 'Tutup Outlet', icon: DoorClosed, roles: ['OWNER'] },
    ],
  },
  {
    title: 'POS',
    icon: Store,
    roles: ['ADMIN', 'MARCOM'],
    items: [
      { href: '/dashboard/pos-admin/menu', label: 'Daftar Menu POS', shortLabel: 'Menu', icon: Package, roles: ['ADMIN', 'MARCOM'], primary: ['MARCOM'] },
      { href: '/dashboard/pos-admin/categories', label: 'Kategori Menu POS', shortLabel: 'Kategori', icon: Tags, roles: ['ADMIN', 'MARCOM'] },
      { href: '/dashboard/pos-admin/promo', label: 'Manajemen Promo POS', shortLabel: 'Promo', icon: Banknote, roles: ['ADMIN', 'MARCOM'] },
      { href: '/dashboard/pos-admin/users', label: 'Pengguna POS', shortLabel: 'Pengguna', icon: Users, roles: ['ADMIN'] },
      { href: '/dashboard/bukti-qris', label: 'Bukti QRIS', shortLabel: 'Bukti QRIS', icon: FileText, roles: ['ADMIN'] },
    ],
  },
  {
    title: 'App Retail',
    icon: Smartphone,
    roles: ['OWNER', 'ADMIN', 'MARCOM'],
    items: [
      { href: '/dashboard/app-retail', label: 'Ringkasan App Retail', shortLabel: 'Ringkasan', icon: LayoutDashboard, roles: ['OWNER', 'ADMIN', 'MARCOM'] },
      { href: '/dashboard/app-retail/menu', label: 'Pengaturan Menu Aplikasi', shortLabel: 'Menu App', icon: Tags, roles: ['OWNER', 'ADMIN', 'MARCOM'] },
      { href: '/dashboard/app-retail/outlet', label: 'Outlet Aplikasi', shortLabel: 'Outlet App', icon: Store, roles: ['OWNER', 'ADMIN'] },
      { href: '/dashboard/app-retail/pesanan', label: 'Pesanan Aplikasi', shortLabel: 'Pesanan App', icon: ShoppingCart, roles: ['OWNER', 'ADMIN'] },
      { href: '/dashboard/app-retail/banner', label: 'Banner Aplikasi', shortLabel: 'Banner App', icon: GalleryHorizontal, roles: ['OWNER', 'ADMIN', 'MARCOM'] },
      { href: '/dashboard/app-retail/splash', label: 'Splash Aplikasi', shortLabel: 'Splash App', icon: ImagePlus, roles: ['OWNER', 'ADMIN', 'MARCOM'] },
      { href: '/dashboard/app-retail/voucher', label: 'Voucher Aplikasi', shortLabel: 'Voucher App', icon: Ticket, roles: ['OWNER', 'ADMIN', 'MARCOM'] },
      { href: '/dashboard/app-retail/pengaturan', label: 'Pengaturan Aplikasi', shortLabel: 'Setelan App', icon: Settings2, roles: ['OWNER', 'ADMIN'] },
    ],
  },
  {
    title: 'Karyawan',
    icon: Users,
    roles: ['ADMIN_HR', 'ADMIN'],
    items: [
      { href: '/dashboard/hr', label: 'Ringkasan HR', shortLabel: 'HR', icon: LayoutDashboard, roles: ['ADMIN_HR', 'ADMIN'], primary: ['ADMIN'] },
      { href: '/dashboard/hr/staff', label: 'Database Karyawan', shortLabel: 'Karyawan', icon: Users, roles: ['ADMIN_HR', 'ADMIN'] },
      { href: '/dashboard/hr/attendance', label: 'Absensi & Shift', shortLabel: 'Absensi', icon: CalendarClock, roles: ['ADMIN_HR', 'ADMIN'] },
      { href: '/dashboard/hr/roster', label: 'Jadwal Roster Shift', shortLabel: 'Roster', icon: CalendarDays, roles: ['ADMIN_HR', 'ADMIN'] },
      { href: '/dashboard/hr/leave', label: 'Cuti & Izin', shortLabel: 'Cuti', icon: CalendarHeart, roles: ['ADMIN_HR', 'ADMIN'] },
      { href: '/dashboard/hr/payroll', label: 'Payroll & Kasbon', shortLabel: 'Payroll', icon: Banknote, roles: ['ADMIN_HR', 'ADMIN'] },
      { href: '/dashboard/hr/crew-bonus', label: 'Insentif & Bonus', shortLabel: 'Bonus HR', icon: Coins, roles: ['ADMIN_HR', 'ADMIN'] },
      { href: '/dashboard/hr/contracts', label: 'Kontrak PKWT', shortLabel: 'Kontrak', icon: FileCheck, roles: ['ADMIN_HR', 'ADMIN'] },
      { href: '/dashboard/hr/discipline', label: 'Disiplin & SP', shortLabel: 'Disiplin', icon: AlertTriangle, roles: ['ADMIN_HR', 'ADMIN'] },
      { href: '/dashboard/hr/performance', label: 'Evaluasi Kinerja', shortLabel: 'Kinerja', icon: Award, roles: ['ADMIN_HR', 'ADMIN'] },
      { href: '/dashboard/pengumuman', label: 'Pengumuman', shortLabel: 'Pengumuman', icon: Megaphone, roles: ['ADMIN_HR', 'ADMIN'] },
      { href: '/dashboard/owner/rekap-absensi', label: 'Rekap Absensi (Stealth)', shortLabel: 'Absensi Stealth', icon: Camera, roles: ['ADMIN'] },
    ],
  },
  {
    title: 'Sistem',
    icon: Settings,
    roles: ['OWNER', 'ADMIN'],
    items: [
      { href: '/dashboard/pos-admin/settings', label: 'Pengaturan Brand', shortLabel: 'Brand', icon: Sparkles, roles: ['ADMIN', 'OWNER'] },
      { href: '/dashboard/sistem/pengaturan-halaman', label: 'Pengaturan Halaman', shortLabel: 'Halaman', icon: Sliders, roles: ['ADMIN', 'OWNER'] },
      { href: '/dashboard/monitoring', label: 'Monitoring Aktivitas', shortLabel: 'Monitoring', icon: Activity, roles: ['ADMIN', 'OWNER'] },
      { href: '/dashboard/panduan', label: 'Panduan Sistem', shortLabel: 'Panduan', icon: BookOpen, roles: ['ADMIN', 'OWNER'] },
      { href: '/dashboard/push-center', label: 'Pusat Notifikasi', shortLabel: 'Notifikasi', icon: BellRing, roles: ['ADMIN'] },
      { href: '/dashboard/petty-cash-balance', label: 'Penyesuaian Petty Cash', shortLabel: 'Petty Cash', icon: Banknote, roles: ['ADMIN'] },
      { href: '/dashboard/system-health', label: 'Kesehatan Sistem', shortLabel: 'Sistem', icon: Activity, roles: ['ADMIN'] },
      // Khusus role developer (disaring di Sidebar, dijaga page + RPC DB).
      { href: '/dashboard/sistem/perangkat-tablet', label: 'Perangkat Tablet', shortLabel: 'Tablet', icon: Tablet, roles: ['ADMIN'] },
      {
        href: '/dashboard/sistem/agents-ss', label: 'Agents SS', shortLabel: 'Agents SS', icon: MessageSquare, roles: ['ADMIN', 'OWNER'],
        children: [
          { href: '/dashboard/sistem/hermes', label: 'Kunci Hermes', shortLabel: 'Hermes', icon: KeyRound, roles: ['ADMIN', 'OWNER'] },
          { href: '/dashboard/sistem/bot-telegram', label: 'Akses Bot Telegram', shortLabel: 'Bot Telegram', icon: UserCheck, roles: ['ADMIN', 'OWNER'] },
        ],
      },
      { href: '/dashboard/printer', label: 'Pengaturan Printer', shortLabel: 'Printer', icon: Printer, roles: ['ADMIN'] },



      { href: '/dashboard/platform-settlement', label: 'Settlement Food Apps', shortLabel: 'Food Apps', icon: Percent, roles: ['ADMIN'] },
      { href: '/dashboard/xendit-pembayaran', label: 'Validasi Xendit (Website)', shortLabel: 'Xendit', icon: BadgeCheck, roles: ['ADMIN'] },
      { href: '/dashboard/data-validate', label: 'Data Validate', shortLabel: 'Data Validate', icon: ClipboardList, roles: ['ADMIN'] },
    ],
  },
  {
    title: 'Migrasi Data',
    icon: UploadCloud,
    roles: ['OWNER'],
    items: [



      { href: '/dashboard/platform-settlement', label: 'Settlement Food Apps', shortLabel: 'Food Apps', icon: Percent, roles: ['OWNER'] },
      { href: '/dashboard/xendit-pembayaran', label: 'Validasi Xendit (Website)', shortLabel: 'Xendit', icon: BadgeCheck, roles: ['OWNER'] },
      { href: '/dashboard/data-validate', label: 'Data Validate', shortLabel: 'Data Validate', icon: ClipboardList, roles: ['OWNER'] },
    ],
  },
]

/** Flattened list of nav items the given role can access. */
/**
 * Item beserta sub-menunya, diratakan: induk lalu anak-anaknya, urut tampilan.
 * Referensi objeknya sengaja dipertahankan apa adanya (tanpa salinan) supaya
 * pembanding identitas — mis. `primaryItems` vs `accessibleItems` — tetap sah.
 */
function flattenForRole(items: NavItem[], role: Role): NavItem[] {
  return items
    .filter((i) => i.roles.includes(role))
    .flatMap((i) => [i, ...(i.children ?? []).filter((c) => c.roles.includes(role))])
}

export function accessibleItems(role: Role): NavItem[] {
  return NAV_GROUPS.filter((g) => g.roles.includes(role)).flatMap((g) =>
    flattenForRole(g.items, role)
  )
}

/**
 * Empat item untuk tab bar mobile. Item bertanda `primary` untuk role tsb
 * didahulukan; sisanya diisi menurut urutan `accessibleItems(role)`, sehingga
 * role tanpa penandaan berperilaku persis seperti `slice(0, 4)` sebelumnya.
 */
export function primaryItems(role: Role): NavItem[] {
  const items = accessibleItems(role)
  const marked = items.filter((i) => i.primary?.includes(role))
  const rest = items.filter((i) => !i.primary?.includes(role))
  return [...marked, ...rest].slice(0, 4)
}

/** Pintu (group) yang bisa diakses role, beserta item & sub-menu yang sudah difilter. */
export function accessibleGroups(role: Role): NavGroup[] {
  return NAV_GROUPS.filter((g) => g.roles.includes(role))
    .map((g) => ({
      ...g,
      items: g.items
        .filter((i) => i.roles.includes(role))
        .map((i) =>
          i.children
            ? { ...i, children: i.children.filter((c) => c.roles.includes(role)) }
            : i,
        ),
    }))
    .filter((g) => g.items.length > 0)
}

/** Active-route resolution shared by sidebar & bottom nav. */
export function isItemActive(href: string, pathname: string): boolean {
  if (
    href === '/dashboard/hr' ||
    href === '/dashboard/owner' ||
    href === '/dashboard/leader' ||
    href === '/dashboard/area-manager' ||
    href === '/dashboard' ||
    href === '/dashboard/mitra' ||
    href === '/dashboard/owner/expenses' ||
    // Punya sub-menu (/internal, /mitra): induknya hanya aktif pada path persis,
    // supaya baris induk & anak tidak menyala berbarengan.
    href === '/dashboard/owner/profit' ||
    href === '/dashboard/pembelian'
  ) {
    return pathname === href
  }
  // Menu "Outlet" juga menyala di tab Persiapan & Penutupan beserta papan/wizard-nya.
  if (
    href === '/dashboard/outlets' &&
    ['/dashboard/pembukaan-outlet', '/dashboard/penutupan-outlet'].some(
      (p) => pathname === p || pathname.startsWith(p + '/'),
    )
  ) {
    return true
  }
  return pathname === href || pathname.startsWith(href + '/')
}

/** Judul halaman (bahasa awam) untuk header, berdasarkan path aktif. */
export function labelForPath(pathname: string): string {
  let best: { href: string; label: string } | null = null
  for (const g of NAV_GROUPS) {
    for (const parent of g.items) {
      for (const it of [parent, ...(parent.children ?? [])]) {
        if (isItemActive(it.href, pathname) && (!best || it.href.length > best.href.length)) {
          best = { href: it.href, label: it.label }
        }
      }
    }
  }
  return best?.label ?? 'Dashboard'
}

/** Portal URL, localhost-aware for dev. */
export function resolvePortalUrl(): string {
  const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://app.sukashawarma.com'
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return 'http://localhost:3010'
  }
  return portalUrl
}

/** POS Kasir base URL, localhost-aware for dev (pos-kasir runs on :3004). */
export function resolvePosKasirUrl(): string {
  const posUrl = process.env.NEXT_PUBLIC_APP_URL_POS_KASIR || 'https://pos.sukashawarma.com'
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return 'http://localhost:3004'
  }
  return posUrl
}

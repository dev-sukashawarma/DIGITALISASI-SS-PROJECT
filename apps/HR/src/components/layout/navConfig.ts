import {
  LayoutDashboard,
  Users,
  CalendarClock,
  CalendarHeart,
  CreditCard,
  Banknote,
  FileText,
  Calendar,
  CalendarOff,
  AlertTriangle,
  Award,
  Sparkles,
  GraduationCap,
  FileCheck,
  ClipboardCheck,
  Wrench,
  ListChecks,
  ArrowRightLeft,
  PieChart,
  Building2,
  ShoppingBag,
  Megaphone,
  type LucideIcon,
} from 'lucide-react'

export type NavItem = {
  href: string
  label: string
  shortLabel?: string
  icon: LucideIcon
  /** Halaman berisi data gaji: hanya tampil bila `bolehLihatGaji`. */
  butuhIzinGaji?: true
  /** Hanya untuk HR, Admin, dan Developer (Owner tidak bisa membuat pengumuman). */
  butuhPembuatPengumuman?: true
}

export type NavGroup = {
  title: string
  icon: LucideIcon
  items: NavItem[]
  /** Garis pemisah di atas grup ini (memisahkan grup PT lain dari menu Suka Shawarma). */
  pemisahSebelum?: true
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Ringkasan',
    icon: LayoutDashboard,
    items: [
      { href: '/', label: 'Ringkasan HR', shortLabel: 'Overview', icon: LayoutDashboard },
    ],
  },
  {
    title: 'Personalia',
    icon: Users,
    items: [
      { href: '/staff', label: 'Database Karyawan Suka Shawarma', shortLabel: 'Karyawan', icon: Users },
      { href: '/onboarding', label: 'Onboarding & Training', shortLabel: 'Training', icon: GraduationCap },
      { href: '/contracts', label: 'Monitoring Kontrak', shortLabel: 'Kontrak', icon: FileText },
      { href: '/pengumuman', label: 'Pengumuman', icon: Megaphone, butuhPembuatPengumuman: true },
    ],
  },
  {
    title: 'Kehadiran & Jadwal',
    icon: CalendarClock,
    items: [
      { href: '/attendance', label: 'Absensi & Log Foto', shortLabel: 'Absensi', icon: CalendarClock },
      { href: '/emergency-backup', label: 'Penugasan Darurat (BKO)', shortLabel: 'BKO Darurat', icon: ArrowRightLeft },
      { href: '/roster', label: 'Shift Roster', shortLabel: 'Roster', icon: Calendar },
      { href: '/hari-libur', label: 'Hari Libur', shortLabel: 'Libur', icon: CalendarOff },
    ],
  },
  {
    title: 'Perizinan',
    icon: FileCheck,
    items: [
      { href: '/perizinan/izin', label: 'Izin & Cuti', shortLabel: 'Izin', icon: CalendarHeart },
      { href: '/perizinan/kasbon', label: 'Kasbon & Pinjaman', shortLabel: 'Kasbon', icon: CreditCard, butuhIzinGaji: true },
    ],
  },
  {
    title: 'Kompensasi',
    icon: Banknote,
    items: [
      { href: '/eom-closing', label: 'EOM Closing HUB', shortLabel: 'EOM Closing', icon: FileCheck, butuhIzinGaji: true },
      { href: '/payroll', label: 'Payroll & Slip Gaji Suka Shawarma', shortLabel: 'Payroll', icon: Banknote, butuhIzinGaji: true },
      { href: '/crew-bonus', label: 'Bonus & Insentif Penjualan', shortLabel: 'Bonus Insentif', icon: Sparkles, butuhIzinGaji: true },
    ],
  },
  {
    title: 'Laporan',
    icon: PieChart,
    items: [
      { href: '/penjualan', label: 'Rangkuman Penjualan', shortLabel: 'Penjualan', icon: PieChart },
    ],
  },
  {
    title: 'Performa & Disiplin',
    icon: Award,
    items: [
      { href: '/discipline', label: 'Catatan SP & Disiplin', shortLabel: 'Disiplin', icon: AlertTriangle },
      { href: '/performance', label: 'Evaluasi KPI & Bonus', shortLabel: 'KPI & Bonus', icon: Award },
    ],
  },
  {
    title: 'Operasional Outlet',
    icon: ClipboardCheck,
    items: [
      { href: '/inventaris', label: 'Laporan Inventaris', shortLabel: 'Inventaris', icon: ClipboardCheck },
      { href: '/inventaris/pengingat', label: 'Pengingat Aset', shortLabel: 'Pengingat', icon: Wrench },
      { href: '/ceklist-harian', label: 'Ceklist Harian AM', shortLabel: 'Ceklist', icon: ListChecks },
    ],
  },
  // PT lain (keputusan owner 11 Des 2026): database karyawan & payroll masing-masing.
  {
    title: 'Akbar Capital',
    pemisahSebelum: true,
    icon: Building2,
    items: [
      { href: '/pt/akbar/karyawan', label: 'Database Karyawan Akbar Capital', shortLabel: 'Karyawan Akbar', icon: Users },
      { href: '/pt/akbar/payroll', label: 'Payroll Akbar Capital', shortLabel: 'Payroll Akbar', icon: Banknote, butuhIzinGaji: true },
    ],
  },
  {
    title: 'Barmen',
    icon: ShoppingBag,
    items: [
      { href: '/pt/barmen/karyawan', label: 'Database Karyawan Barmen', shortLabel: 'Karyawan Barmen', icon: Users },
      { href: '/pt/barmen/payroll', label: 'Payroll Barmen', shortLabel: 'Payroll Barmen', icon: Banknote, butuhIzinGaji: true },
    ],
  },
]

/** Membuang item yang tidak boleh dilihat pengguna (izin gaji, pembuat pengumuman), lalu grup yang kosong. */
export function saringNavGroups(
  groups: NavGroup[],
  bolehLihatGaji: boolean,
  bolehBuatPengumuman = false
): NavGroup[] {
  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (item) =>
          (bolehLihatGaji || !item.butuhIzinGaji) && (bolehBuatPengumuman || !item.butuhPembuatPengumuman)
      ),
    }))
    .filter((g) => g.items.length > 0)
}

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items)

function matchesPath(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(href + '/')
}

export function isItemActive(href: string, pathname: string): boolean {
  if (href === '/') {
    return pathname === '/'
  }
  if (!matchesPath(href, pathname)) return false
  // Menu bersarang (mis. /inventaris vs /inventaris/pengingat): hanya yang
  // paling spesifik yang aktif.
  return !ALL_NAV_ITEMS.some(
    (it) => it.href.startsWith(href + '/') && matchesPath(it.href, pathname)
  )
}

export function labelForPath(pathname: string): string {
  let best: { href: string; label: string } | null = null
  for (const g of NAV_GROUPS) {
    for (const it of g.items) {
      if (isItemActive(it.href, pathname) && (!best || it.href.length > best.href.length)) {
        best = { href: it.href, label: it.label }
      }
    }
  }
  return best?.label ?? 'HR Dashboard'
}

export function resolvePortalUrl(): string {
  const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://sso.sukashawarma.com'
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return 'http://localhost:3010'
  }
  return portalUrl
}

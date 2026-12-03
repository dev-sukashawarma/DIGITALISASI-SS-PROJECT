import { headers } from 'next/headers'
import type { Metadata, Viewport } from 'next'
import { Plus_Jakarta_Sans, Lilita_One } from 'next/font/google'
import { parseStaffHeader, STAFF_HEADER } from '@suka/auth'
import { Providers } from './Providers'
import './globals.css'

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
})

const lilitaOne = Lilita_One({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-lilita',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Stok Bahan Baku — Sukashawarma',
  description: 'Opname, ledger, monitoring stok bahan baku',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Stok',
  },
}

export const viewport: Viewport = {
  themeColor: '#fffdfa',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const initialStaff = parseStaffHeader((await headers()).get(STAFF_HEADER))
  return (
    <html lang="id" className={`${plusJakartaSans.variable} ${lilitaOne.variable}`}>
      <body className="antialiased bg-suka-canvas text-suka-brown">
        <Providers initialStaff={initialStaff}>{children}</Providers>
      </body>
    </html>
  )
}

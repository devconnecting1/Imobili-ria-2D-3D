import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap'
})

export const metadata: Metadata = {
  title: 'Imobiliária 3D',
  description: 'Interactive 3D floor planner and interior design studio powered by Three.js.',
  openGraph: {
    title: 'Imobiliária 3D',
    description: 'Interactive 3D floor planner and interior design studio powered by Three.js.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Imobiliária 3D',
    description: 'Interactive 3D floor planner and interior design studio powered by Three.js.',
  },
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR" className={inter.variable} suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  )
}

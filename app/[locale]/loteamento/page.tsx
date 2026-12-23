import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'
import { LoteamentoView } from '@/components/loteamento/LoteamentoView'
import type { SupportedLanguage } from '@/i18n/routing'

export const metadata: Metadata = {
  title: 'Loteamento · Imobiliária 3D'
}

interface PageProps {
  params: Promise<{ locale: SupportedLanguage }>
}

export default async function LoteamentoPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return <LoteamentoView />
}

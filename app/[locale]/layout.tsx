import { getMessages, setRequestLocale } from 'next-intl/server'
import { NextIntlClientProvider } from 'next-intl'
import { routing, SupportedLanguage } from '@/i18n/routing'
import { notFound } from 'next/navigation'
import { Toaster } from 'sonner'
import { OfflineSupport } from '@/components/blueprint3d/OfflineSupport'

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params

  if (!routing.locales.includes(locale as SupportedLanguage)) {
    notFound()
  }

  setRequestLocale(locale as SupportedLanguage)

  const messages = await getMessages()

  return (
    <NextIntlClientProvider messages={messages}>
      {children}
      <OfflineSupport />
      <Toaster
        position="top-center"
        offset={{ top: 68 }}
        mobileOffset={{ top: 56 }}
        richColors
        toastOptions={{
          classNames: {
            toast: 'bg-card text-foreground border border-border rounded-lg shadow-lg',
            success: '!bg-card !border-primary !text-primary',
            error: '!bg-card !border-destructive !text-destructive'
          }
        }}
      />
    </NextIntlClientProvider>
  )
}

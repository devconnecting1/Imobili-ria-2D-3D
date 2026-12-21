import { defineRouting } from 'next-intl/routing'
import { createNavigation } from 'next-intl/navigation'

export const locales = ['pt-BR', 'en', 'zh', 'tw'] as const
export type SupportedLanguage = (typeof locales)[number]

export const languageMap: Record<SupportedLanguage, string> = {
  'pt-BR': 'pt-BR',
  en: 'en-US',
  zh: 'zh-CN',
  tw: 'zh-TW'
}

export const routing = defineRouting({
  locales,
  defaultLocale: 'pt-BR' as SupportedLanguage,
  localePrefix: 'as-needed',
  localeDetection: false
})

export const { Link, redirect, usePathname, useRouter } = createNavigation(routing)

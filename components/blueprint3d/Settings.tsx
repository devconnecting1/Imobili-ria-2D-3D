'use client'

import { useState, useTransition } from 'react'
import { Settings as SettingsIcon, Languages, Check } from 'lucide-react'
import { useTranslations, useLocale } from 'next-intl'
import { useRouter, usePathname, locales, languageMap as defaultLanguageMap } from '@/i18n/routing'
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

// Language display names map
type LanguageMap = Record<string, string>

interface SettingsProps {
  onUnitChange?: (unit: string) => void
  languageMap?: LanguageMap // Optional language display names map
  isLanguageOption?: boolean
  embedded?: boolean
}

export function Settings({
  onUnitChange,
  languageMap = {},
  isLanguageOption,
  embedded = false
}: SettingsProps) {
  const t = useTranslations('BluePrint.settings')
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()

  const [selectedUnit, setSelectedUnit] = useState(() => {
    if (typeof window === 'undefined') return 'm'
    return localStorage.getItem('dimensionUnit') || 'm'
  })
  const [pendingLanguage, setPendingLanguage] = useState<string | null>(null)
  const selectedLanguage = isPending && pendingLanguage ? pendingLanguage : locale

  const handleUnitChange = (unit: string) => {
    setSelectedUnit(unit)
    // Save to localStorage
    localStorage.setItem('dimensionUnit', unit)
    // Notify parent component
    onUnitChange?.(unit)
    // Dispatch custom event for same-window listeners (like BedSizeInput)
    window.dispatchEvent(new CustomEvent('dimensionUnitChanged', { detail: { unit } }))
  }

  const handleLanguageChange = (newLocale: string) => {
    setPendingLanguage(newLocale)
    startTransition(() => {
      router.replace(pathname, { locale: newLocale as (typeof locales)[number] })
    })
  }

  const units = [
    { value: 'inch', label: t('units.inch.label'), description: t('units.inch.description') },
    { value: 'm', label: t('units.m.label'), description: t('units.m.description') },
    { value: 'cm', label: t('units.cm.label'), description: t('units.cm.description') },
    { value: 'mm', label: t('units.mm.label'), description: t('units.mm.description') }
  ]

  return (
    <div className={cn(!embedded && 'bg-card rounded-lg shadow-sm border border-border p-4 sm:p-8')}>
      {!embedded && (
        <div className="flex items-center gap-3 text-foreground mb-5 sm:mb-6">
          <SettingsIcon className="h-6 w-6 sm:h-7 sm:w-7" />
          <h1 className="text-xl sm:text-2xl font-bold">{t('title')}</h1>
        </div>
      )}

      <div className="space-y-6">
        {/* Language Settings */}
        {isLanguageOption && (
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Languages className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
              <h2 className="text-base sm:text-lg font-semibold text-foreground">{t('language')}</h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mb-3">{t('languageDescription')}</p>

            <RadioGroup
              value={selectedLanguage}
              onValueChange={handleLanguageChange}
              disabled={isPending}
            >
              <div className="space-y-2">
                {locales.map((lang) => (
                  <Label
                    key={lang}
                    htmlFor={`language-${lang}`}
                    className={cn(
                      'flex items-center gap-3 p-3 sm:p-4 border rounded-xl cursor-pointer hover:bg-accent transition-all min-h-[52px]',
                      selectedLanguage === lang
                        ? 'border-primary bg-primary-50'
                        : 'border-border bg-card'
                    )}
                  >
                    <RadioGroupItem value={lang} id={`language-${lang}`} />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm sm:text-base text-foreground">
                        {t(`languages.${lang}`)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {languageMap[lang] || defaultLanguageMap[lang] || lang}
                      </div>
                    </div>
                    {selectedLanguage === lang && (
                      <div className="text-primary font-medium text-sm mt-1.5 flex items-center gap-1">
                        <Check className="h-4 w-4" /> {t('active')}
                      </div>
                    )}
                  </Label>
                ))}
              </div>
            </RadioGroup>
          </div>
        )}

        {/* Dimension Unit Settings */}
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-foreground mb-1.5">{t('dimensionUnit')}</h2>
          <p className="text-xs sm:text-sm text-muted-foreground mb-3">{t('dimensionUnitDescription')}</p>

          <RadioGroup value={selectedUnit} onValueChange={handleUnitChange}>
            <div className="space-y-2">
              {units.map((unit) => (
                <Label
                  key={unit.value}
                  htmlFor={`unit-${unit.value}`}
                  className={cn(
                    'flex items-center gap-3 p-3 sm:p-4 border rounded-xl cursor-pointer hover:bg-accent transition-all min-h-[52px]',
                    selectedUnit === unit.value
                      ? 'border-primary bg-primary-50'
                      : 'border-border bg-card'
                  )}
                >
                  <RadioGroupItem value={unit.value} id={`unit-${unit.value}`} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm sm:text-base text-foreground">{unit.label}</div>
                    <div className="text-xs text-muted-foreground">{unit.description}</div>
                  </div>
                  {selectedUnit === unit.value && (
                    <div className="text-primary font-medium text-xs sm:text-sm flex items-center gap-1 shrink-0">
                      <Check className="h-4 w-4" /> {t('active')}
                    </div>
                  )}
                </Label>
              ))}
            </div>
          </RadioGroup>
        </div>

        <div className="p-3.5 sm:p-4 bg-muted/40 border border-border rounded-xl">
          <p className="text-sm text-foreground">
            <strong>{t('currentSelection')}:</strong>{' '}
            {units.find((u) => u.value === selectedUnit)?.label}
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1.5">{t('appliesTo')}</p>
          <ul className="text-xs sm:text-sm text-muted-foreground mt-1 ml-4 list-disc">
            <li>{t('applies2dFloorplan')}</li>
            <li>{t('applies3dDimensions')}</li>
            <li>{t('appliesAllDimensions')}</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

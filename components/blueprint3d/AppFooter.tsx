'use client'

import { WifiOff } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useOnline } from '@/hooks/use-online'

interface AppFooterProps {
  planName?: string | null
}

/** The footer on wider screens (phones use the tab bar): the open plan and the connection state. */
export function AppFooter({ planName }: AppFooterProps) {
  const t = useTranslations('BluePrint.offline')
  const online = useOnline()

  return (
    <footer
      data-testid="app-footer"
      className="relative z-40 flex h-9 shrink-0 items-center justify-between gap-3 border-t border-border bg-background px-4 text-xs text-muted-foreground"
    >
      <span className="truncate">{planName || 'Imobiliária 3D'}</span>
      {!online && (
        <span className="flex shrink-0 items-center gap-1.5">
          <WifiOff className="h-3.5 w-3.5" />
          {t('badge')}
        </span>
      )}
    </footer>
  )
}

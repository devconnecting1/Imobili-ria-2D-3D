'use client'

import { FolderOpen, Box, PlusCircle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

interface MobileBottomNavProps {
  activeTab: 'projects' | 'edit' | 'items'
  onTabChange: (tab: 'projects' | 'edit' | 'items') => void
}

export function MobileBottomNav({ activeTab, onTabChange }: MobileBottomNavProps) {
  const t = useTranslations('BluePrint.sidebar')

  const tabs = [
    { id: 'projects' as const, label: t('projects'), icon: FolderOpen },
    { id: 'edit' as const, label: t('edit'), icon: Box },
    { id: 'items' as const, label: t('addItems'), icon: PlusCircle }
  ]

  return (
    <nav
      aria-label={t('primaryNavigation')}
      data-testid="app-footer"
      className="relative z-40 grid h-[calc(3.25rem+env(safe-area-inset-bottom))] shrink-0 grid-cols-3 items-center border-t border-border bg-background px-2 pb-[env(safe-area-inset-bottom)]"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon
        const isActive = activeTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-xl transition-colors active:scale-95',
              isActive
                ? 'text-primary font-semibold'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.75} />
            <span className="text-[11px] leading-none whitespace-nowrap">{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}

'use client'

import { X } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useTranslations } from 'next-intl'
import { ItemsList } from './ItemsList'
import type { ItemCategory } from '@blueprint3d/constants'

interface ItemsDrawerProps {
  isOpen: boolean
  onClose: () => void
  onItemSelect: (item: any) => void
  initialCategory?: ItemCategory | 'all'
  categoryRequestKey?: number
}

export function ItemsDrawer({
  isOpen,
  onClose,
  onItemSelect,
  initialCategory = 'all',
  categoryRequestKey = 0
}: ItemsDrawerProps) {
  const t = useTranslations('BluePrint.sidebar')

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-[1px] z-[60] animate-in fade-in duration-200"
          onClick={onClose}
        />
      )}

      {/* Drawer (bottom sheet on mobile, side panel on desktop) */}
      <div
        className={cn(
          'fixed z-[70] bg-background border-border shadow-2xl transition-transform duration-300 ease-in-out',
          // Mobile: rounded bottom sheet
          'inset-x-0 bottom-0 h-[85dvh] rounded-t-2xl border-t',
          // Desktop: right side drawer
          'md:inset-x-auto md:top-0 md:right-0 md:bottom-0 md:h-full md:w-[420px] lg:w-[480px] md:rounded-none md:border-t-0 md:border-l',
          isOpen
            ? 'translate-y-0 md:translate-x-0'
            : 'translate-y-full md:translate-y-0 md:translate-x-full pointer-events-none'
        )}
        aria-hidden={!isOpen}
      >
        <div className="h-full flex flex-col">
          {/* Mobile drag handle */}
          <div className="flex justify-center pt-2.5 pb-1 md:hidden">
            <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 md:p-4 border-b border-border shrink-0">
            <h2 className="text-lg font-semibold">{t('addItems')}</h2>
            <Button
              onClick={onClose}
              variant="ghost"
              size="icon"
              className="h-10 w-10 md:h-8 md:w-8 rounded-full"
              aria-label={t('close')}
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <ItemsList
              key={categoryRequestKey}
              onItemSelect={onItemSelect}
              initialCategory={initialCategory}
              active={isOpen}
            />
          </div>
        </div>
      </div>
    </>
  )
}

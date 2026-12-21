'use client'

import { useTranslations } from 'next-intl'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Settings } from './Settings'

interface SettingsDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onUnitChange: (unit: string) => void
  isLanguageOption?: boolean
}

export function SettingsDialog({ isOpen, onOpenChange, onUnitChange, isLanguageOption }: SettingsDialogProps) {
  const t = useTranslations('BluePrint.settings')

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-24px)] max-w-xl max-h-[85dvh] overflow-y-auto rounded-2xl p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
        <div className="pt-2">
          <Settings onUnitChange={onUnitChange} isLanguageOption={isLanguageOption} embedded />
        </div>
      </DialogContent>
    </Dialog>
  )
}

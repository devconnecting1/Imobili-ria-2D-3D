'use client'

import { useState, useEffect } from 'react'
import { X, Hand, Move, ZoomIn, RotateCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface TouchHelpProps {
  className?: string
}

/**
 * Mobile touch gesture help overlay
 * Shows helpful hints about touch controls on first visit
 */
export function TouchHelp({ className }: TouchHelpProps) {
  const t = useTranslations('BluePrint.touchHelp')
  const [isVisible, setIsVisible] = useState(false)
  const [isDismissed, setIsDismissed] = useState(false)

  useEffect(() => {
    // Check if user has already seen this
    const hasSeenHelp = localStorage.getItem('blueprint3d-touch-help-seen')

    // Only show on mobile devices and if not previously dismissed
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)

    if (isMobile && !hasSeenHelp && !isDismissed) {
      // Show after a short delay
      const timer = setTimeout(() => {
        setIsVisible(true)
      }, 1000)

      return () => clearTimeout(timer)
    }
  }, [isDismissed])

  const handleDismiss = () => {
    setIsVisible(false)
    setIsDismissed(true)
    localStorage.setItem('blueprint3d-touch-help-seen', 'true')
  }

  if (!isVisible) return null

  return (
    <div
      className={cn(
        'absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm',
        'animate-in fade-in duration-300',
        className
      )}
      onClick={handleDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="touch-help-title"
        className="relative max-w-sm mx-4 p-6 bg-card rounded-lg shadow-2xl border border-border"
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2"
          onClick={handleDismiss}
          aria-label={t('close')}
        >
          <X className="h-4 w-4" />
        </Button>

        <h3 id="touch-help-title" className="text-lg font-semibold text-foreground mb-4">
          {t('title')}
        </h3>

        <div className="space-y-4 text-sm text-muted-foreground">
          <div className="flex items-start gap-3">
            <div className="mt-1 p-2 rounded-full bg-primary/10">
              <Hand className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="font-medium text-foreground">{t('singleFinger')}</p>
              <p>{t('singleFingerTap')}</p>
              <p className="text-xs mt-1">{t('singleFingerSwipe')}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="mt-1 p-2 rounded-full bg-primary/10">
              <ZoomIn className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="font-medium text-foreground">{t('twoFingers')}</p>
              <p>{t('twoFingersPinch')}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="mt-1 p-2 rounded-full bg-primary/10">
              <RotateCw className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="font-medium text-foreground">{t('rotateObjects')}</p>
              <p>{t('rotateObjectsDesc')}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="mt-1 p-2 rounded-full bg-primary/10">
              <Move className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="font-medium text-foreground">{t('threeFingers')}</p>
              <p>{t('threeFingersPan')}</p>
            </div>
          </div>
        </div>

        <Button className="w-full mt-6" onClick={handleDismiss}>
          {t('gotIt')}
        </Button>
      </div>
    </div>
  )
}


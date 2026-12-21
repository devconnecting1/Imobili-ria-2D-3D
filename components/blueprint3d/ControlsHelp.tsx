'use client'

import { useState } from 'react'
import { HelpCircle, X, Hand, Move, ZoomIn, RotateCw, MousePointer2, Pencil, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-media-query"

interface ControlsHelpProps {
  className?: string
  viewMode?: '2d' | '3d'
}

/**
 * Persistent floating help button showing control hints
 * Always visible in bottom-right corner
 */
export function ControlsHelp({ className, viewMode = '3d' }: ControlsHelpProps) {
  const t = useTranslations('BluePrint.controlsHelp')
  const [isOpen, setIsOpen] = useState(false)
  const isMobile = useIsMobile()

  const toggleHelp = () => {
    setIsOpen(!isOpen)
  }

  return (
    <>
      {/* Floating Help Button */}
      <Button
        onClick={toggleHelp}
        className={cn(
          'fixed z-30 rounded-full shadow-lg',
          'hover:scale-105 active:scale-95 transition-transform duration-200',
          isMobile
            ? viewMode === '3d'
              ? 'bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 h-11 w-11'
              : 'bottom-[calc(1rem+env(safe-area-inset-bottom))] right-3 h-11 w-11'
            : 'bottom-5 right-5 h-12 w-12',
          className
        )}
        variant="default"
        size="icon"
        aria-label={t('ariaLabel')}
      >
        <HelpCircle className={cn(isMobile ? 'h-5 w-5' : 'h-6 w-6')} />
      </Button>

      {/* Help Modal */}
      {isOpen && (
        <div
          className={cn(
            'fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm',
            'animate-in fade-in duration-300'
          )}
          onClick={toggleHelp}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="controls-help-title"
            className={cn(
              'relative max-w-md w-full mx-4 bg-card rounded-lg shadow-2xl border border-border',
              'animate-in zoom-in-95 duration-300',
              isMobile ? 'max-h-[80vh] overflow-y-auto' : ''
            )}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 id="controls-help-title" className={cn('font-semibold', isMobile ? 'text-xl' : 'text-lg')}>
                {viewMode === '2d' ? t('title2d') : t('title3d')}
              </h2>
              <Button
                onClick={toggleHelp}
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full"
                aria-label={t('close')}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Content */}
            <div className={cn('p-6 space-y-6', isMobile ? 'text-base' : 'text-sm')}>
              {viewMode === '2d' ? (
                <>
                  {/* 2D Floorplanner Controls */}
                  <div className="space-y-4">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Move className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-medium mb-1">{t('moveMode')}</h3>
                        <p className="text-muted-foreground text-sm">
                          {t('moveModeDesc')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Pencil className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-medium mb-1">{t('drawMode')}</h3>
                        <p className="text-muted-foreground text-sm">
                          {t('drawModeDesc')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Trash2 className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-medium mb-1">{t('deleteMode')}</h3>
                        <p className="text-muted-foreground text-sm">
                          {t('deleteModeDesc')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <ZoomIn className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-medium mb-1">{t('zoomPan')}</h3>
                        <p className="text-muted-foreground text-sm">
                          {isMobile ? t('zoomPanMobile') : t('zoomPanDesktop')}
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* 3D Viewer Controls */}
                  {isMobile ? (
                    <div className="space-y-4">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <Hand className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-medium mb-1">{t('oneFinger')}</h3>
                          <p className="text-muted-foreground text-sm">
                            {t('oneFingerDesc')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <ZoomIn className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-medium mb-1">{t('twoFingers')}</h3>
                          <p className="text-muted-foreground text-sm">
                            {t('twoFingersDesc')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <Move className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-medium mb-1">{t('threeFingers')}</h3>
                          <p className="text-muted-foreground text-sm">
                            {t('threeFingersDesc')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <MousePointer2 className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-medium mb-1">{t('tapObject')}</h3>
                          <p className="text-muted-foreground text-sm">
                            {t('tapObjectDesc')}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <RotateCw className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-medium mb-1">{t('leftClickDrag')}</h3>
                          <p className="text-muted-foreground">
                            {t('leftClickDragDesc')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <ZoomIn className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-medium mb-1">{t('mouseWheel')}</h3>
                          <p className="text-muted-foreground">
                            {t('mouseWheelDesc')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <Move className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-medium mb-1">{t('rightClickDrag')}</h3>
                          <p className="text-muted-foreground">
                            {t('rightClickDragDesc')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <MousePointer2 className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-medium mb-1">{t('clickObject')}</h3>
                          <p className="text-muted-foreground">
                            {t('clickObjectDesc')}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Footer Tip */}
              <div className="pt-4 border-t border-border">
                <p className="text-xs text-muted-foreground text-center">
                  {viewMode === '2d' ? t('tip2d') : t('tip3d')}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}


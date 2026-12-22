'use client'

import { Move, Pencil, Trash2, Check, Sparkles } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useTranslations } from 'next-intl'
import { useIsMobile } from "@/hooks/use-media-query"

interface FloorplannerControlsProps {
  mode: 'move' | 'draw' | 'delete'
  onModeChange: (mode: 'move' | 'draw' | 'delete') => void
  onDone: () => void
  humanizedEnabled?: boolean
  onHumanizedToggle?: () => void
}

export function FloorplannerControls({
  mode,
  onModeChange,
  onDone,
  humanizedEnabled = false,
  onHumanizedToggle
}: FloorplannerControlsProps) {
  const t = useTranslations('BluePrint.floorplanner')
  const tSidebar = useTranslations('BluePrint.sidebar')
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <>
        {/* Bottom thumb-zone tool dock */}
        <div
          role="toolbar"
          aria-label={tSidebar('floorplanTools')}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 p-1.5 bg-background/90 backdrop-blur-md border border-border rounded-2xl shadow-lg pointer-events-auto"
        >
          <Button
            size="sm"
            variant={mode === 'move' ? 'default' : 'ghost'}
            onClick={() => onModeChange('move')}
            className="h-11 min-w-[68px] px-3 rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
            aria-label={t('moveWalls')}
            aria-pressed={mode === 'move'}
          >
            <Move className="h-4 w-4" />
            <span className="text-xs font-medium whitespace-nowrap">{t('moveShort')}</span>
          </Button>
          <Button
            size="sm"
            variant={mode === 'draw' ? 'default' : 'ghost'}
            onClick={() => onModeChange('draw')}
            className="h-11 min-w-[68px] px-3 rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
            aria-label={t('drawWalls')}
            aria-pressed={mode === 'draw'}
          >
            <Pencil className="h-4 w-4" />
            <span className="text-xs font-medium whitespace-nowrap">{t('drawShort')}</span>
          </Button>
          <Button
            size="sm"
            variant={mode === 'delete' ? 'default' : 'ghost'}
            onClick={() => onModeChange('delete')}
            className="h-11 min-w-[68px] px-3 rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
            aria-label={t('deleteWalls')}
            aria-pressed={mode === 'delete'}
          >
            <Trash2 className="h-4 w-4" />
            <span className="text-xs font-medium whitespace-nowrap">{t('deleteShort')}</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onDone}
            className="h-11 min-w-[68px] px-3 rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
            aria-label={t('done')}
          >
            <Check className="h-4 w-4" />
            <span className="text-xs font-medium whitespace-nowrap">{t('done')}</span>
          </Button>
        </div>
      </>
    )
  }

  return (
    <div className="absolute left-0 top-0 w-full z-[60] pointer-events-none my-3 px-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex pointer-events-auto gap-2">
          <Button
            size="sm"
            variant={mode === 'move' ? 'default' : 'secondary'}
            onClick={() => onModeChange('move')}
            className="flex items-center gap-2 whitespace-nowrap"
            aria-label={t('moveWalls')}
            aria-pressed={mode === 'move'}
          >
            <Move className="h-4 w-4" />
            {t('moveWalls')}
          </Button>
          <Button
            size="sm"
            variant={mode === 'draw' ? 'default' : 'secondary'}
            onClick={() => onModeChange('draw')}
            className="flex items-center gap-2 whitespace-nowrap"
            aria-label={t('drawWalls')}
            aria-pressed={mode === 'draw'}
          >
            <Pencil className="h-4 w-4" />
            {t('drawWalls')}
          </Button>
          <Button
            size="sm"
            variant={mode === 'delete' ? 'default' : 'secondary'}
            onClick={() => onModeChange('delete')}
            className="flex items-center gap-2 whitespace-nowrap"
            aria-label={t('deleteWalls')}
            aria-pressed={mode === 'delete'}
          >
            <Trash2 className="h-4 w-4" />
            {t('deleteWalls')}
          </Button>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {onHumanizedToggle && (
            <Button
              size="sm"
              variant={humanizedEnabled ? 'default' : 'secondary'}
              onClick={onHumanizedToggle}
              aria-pressed={humanizedEnabled}
              aria-label={humanizedEnabled ? t('humanizedDisable') : t('humanizedEnable')}
              className={cn(
                'flex items-center gap-1.5 font-medium whitespace-nowrap transition-all',
                humanizedEnabled &&
                  'bg-[#3b3d42] text-white hover:bg-[#2a2c30] shadow-sm'
              )}
            >
              <Sparkles className="h-4 w-4" />
              {t('humanized')}
            </Button>
          )}
          <Button
            size="sm"
            variant="default"
            onClick={onDone}
            className="font-medium whitespace-nowrap"
            aria-label={t('done')}
          >
            {t('done')} &raquo;
          </Button>
        </div>
      </div>
    </div>
  )
}

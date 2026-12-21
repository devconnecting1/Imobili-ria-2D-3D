'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import { Check, Lightbulb, Sparkles, X, Layers } from 'lucide-react'
import { WALL_TEXTURES } from '@blueprint3d/constants'
import {
  ARCHITECTURAL_FLOOR_TEXTURES,
  FLOOR_ZONE_LABELS_PT,
  getZoneFloorRecommendationPt,
  isFloorRecommendedForZone,
  sortFloorsForZone,
  type FloorCategory,
  type FloorTextureOption
} from '@blueprint3d/three/floor_catalog'
import type { HumanizedRoomZone } from '@blueprint3d/floorplanner/humanized_style'
import { useTranslations } from 'next-intl'
import { useIsMobile } from "@/hooks/use-media-query"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface TextureSelectorProps {
  type: 'floor' | 'wall' | null
  onTextureSelect: (textureUrl: string, stretch: boolean, scale: number, textureName?: string) => void
  onApplyToAllRooms?: (textureUrl: string, stretch: boolean, scale: number, textureName?: string) => void
  onClose?: () => void
  currentTextureUrl?: string
  roomLabel?: string
  roomZone?: HumanizedRoomZone
}

const FLOOR_FILTER_KEYS: Array<FloorCategory | 'all'> = [
  'all',
  'madeira',
  'porcelanato',
  'cimento',
  'pedra',
  'externo'
]

export function TextureSelector({
  type,
  onTextureSelect,
  onApplyToAllRooms,
  onClose,
  currentTextureUrl,
  roomLabel,
  roomZone = 'default'
}: TextureSelectorProps) {
  const t = useTranslations('BluePrint.textureSelector')
  const isMobile = useIsMobile()
  const [selectedCategory, setSelectedCategory] = useState<FloorCategory | 'all'>('all')
  const [previewFloor, setPreviewFloor] = useState<FloorTextureOption | null>(null)

  const sortedFloors = useMemo(() => sortFloorsForZone(roomZone), [roomZone])

  const filteredFloors = useMemo(() => {
    if (selectedCategory === 'all') return sortedFloors
    return sortedFloors.filter((floor) => floor.category === selectedCategory)
  }, [selectedCategory, sortedFloors])

  const activeFloor = useMemo(() => {
    if (previewFloor) return previewFloor
    if (currentTextureUrl) {
      return ARCHITECTURAL_FLOOR_TEXTURES.find((f) => f.url === currentTextureUrl) ?? null
    }
    return filteredFloors[0] ?? null
  }, [previewFloor, currentTextureUrl, filteredFloors])

  if (!type) return null

  const zoneDisplay = roomLabel?.trim() || FLOOR_ZONE_LABELS_PT[roomZone]
  const zoneTip = getZoneFloorRecommendationPt(roomZone)

  if (type === 'wall') {
    return (
      <div
        className={cn(
          'bg-background/95 backdrop-blur-md border border-border rounded-xl shadow-xl',
          isMobile ? 'p-3.5 w-full' : 'p-3.5 w-[264px]'
        )}
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h3 className="font-semibold text-sm text-foreground">{t('adjustWall')}</h3>
          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label={t('close')}
              className="h-7 w-7 rounded-full"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <div className={cn('grid', isMobile ? 'grid-cols-3 gap-2' : 'grid-cols-2 gap-2')}>
          {WALL_TEXTURES.map((texture, index) => (
            <button
              key={index}
              type="button"
              onClick={() => onTextureSelect(texture.url, texture.stretch, texture.scale, texture.name)}
              className={cn(
                'relative aspect-square border-2 rounded-lg hover:border-primary transition-all overflow-hidden active:scale-95',
                currentTextureUrl === texture.url ? 'border-primary ring-1 ring-primary/30' : 'border-border',
                isMobile ? 'min-h-[60px]' : 'hover:scale-[1.03]'
              )}
              aria-label={texture.name}
            >
              <Image
                src={texture.thumbnail}
                alt={texture.name}
                fill
                sizes={isMobile ? '120px' : '110px'}
                className="object-cover"
              />
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'bg-background/96 backdrop-blur-md border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden',
        isMobile ? 'p-3.5 w-full max-h-[46dvh]' : 'p-3.5 w-[316px] max-h-[calc(100vh-176px)]'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2 shrink-0">
        <div className="min-w-0">
          <h3 className="font-semibold text-sm text-foreground leading-tight">{t('adjustFloor')}</h3>
          <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
            {t('recommendedFor')}: <span className="font-medium text-foreground">{zoneDisplay}</span>
          </p>
        </div>
        {onClose && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label={t('close')}
            className="h-7 w-7 rounded-full shrink-0 -mt-0.5 -mr-1"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap gap-1.5 pb-2 shrink-0">
        {FLOOR_FILTER_KEYS.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={cn(
              'px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors border',
              selectedCategory === cat
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card text-muted-foreground border-border hover:bg-accent hover:text-foreground'
            )}
          >
            {t(`categories.${cat}`)}
          </button>
        ))}
      </div>

      {/* Scrollable Texture Catalog */}
      <div className="flex-1 overflow-y-auto pr-0.5 min-h-0 space-y-2.5">
        {/* Contextual recommendation callout */}
        <div className="rounded-lg border border-border bg-muted/60 px-2.5 py-2 flex items-start gap-2">
          <Lightbulb className="h-3.5 w-3.5 text-foreground shrink-0 mt-0.5" />
          <p className="text-[11px] leading-snug text-foreground/85">{zoneTip}</p>
        </div>

        {/* Grid of seamless floor finishes */}
        <div className={cn('grid gap-2', isMobile ? 'grid-cols-3' : 'grid-cols-2')}>
          {filteredFloors.map((floor) => {
            const isSelected = currentTextureUrl === floor.url
            const isRecommended = isFloorRecommendedForZone(floor, roomZone)
            const floorName = t(`floors.${floor.i18nKey}`)

            return (
              <button
                key={floor.id}
                type="button"
                onClick={() => {
                  setPreviewFloor(floor)
                  onTextureSelect(floor.url, floor.stretch, floor.scale, floorName)
                }}
                onMouseEnter={() => setPreviewFloor(floor)}
                aria-pressed={isSelected}
                className={cn(
                  'group flex flex-col overflow-hidden rounded-lg border-2 text-left transition-all bg-card active:scale-[0.98]',
                  isSelected
                    ? 'border-primary ring-2 ring-primary/20'
                    : isRecommended
                      ? 'border-foreground/30 hover:border-primary'
                      : 'border-border hover:border-primary/60'
                )}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                  <Image
                    src={floor.thumbnail}
                    alt={floorName}
                    fill
                    sizes={isMobile ? '110px' : '140px'}
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {isSelected && (
                    <span
                      className="absolute top-1.5 right-1.5 h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow"
                      aria-hidden="true"
                    >
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                  {!isSelected && isRecommended && (
                    <span
                      className="absolute top-1.5 left-1.5 h-5 w-5 rounded-full bg-foreground text-background flex items-center justify-center shadow"
                      title={t('recommendedBadge')}
                      aria-hidden="true"
                    >
                      <Sparkles className="h-3 w-3" />
                    </span>
                  )}
                </div>

                <div className="p-1.5 flex-1 flex flex-col justify-between gap-0.5">
                  <span className="text-[11px] font-medium leading-tight text-foreground line-clamp-2">
                    {floorName}
                  </span>
                  <span className="text-[10px] leading-tight text-muted-foreground truncate">
                    {isRecommended ? t('recommendedBadge') : floor.badgePt}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Selected floor detail & Apply to all rooms action */}
      {activeFloor && (
        <div className="pt-2.5 mt-2 border-t border-border shrink-0 space-y-2">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-foreground truncate">
                {t(`floors.${activeFloor.i18nKey}`)}
              </span>
              <span className="text-[10px] font-medium text-muted-foreground shrink-0">
                {activeFloor.badgePt}
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground leading-snug mt-0.5 line-clamp-2">
              {activeFloor.recommendationPt}
            </p>
          </div>

          {onApplyToAllRooms && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full h-8 text-[11px] font-medium"
              onClick={() =>
                onApplyToAllRooms(
                  activeFloor.url,
                  activeFloor.stretch,
                  activeFloor.scale,
                  t(`floors.${activeFloor.i18nKey}`)
                )
              }
            >
              <Layers className="h-3.5 w-3.5 mr-1.5 shrink-0" />
              {t('applyAllRooms')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

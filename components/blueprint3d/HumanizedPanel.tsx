'use client'

import {
  Download,
  Box,
  Lightbulb,
  Ruler,
  Sparkles,
  Sun,
  Tag,
  X,
  ArrowRight
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import {
  formatAreaM2Pt,
  type HumanizedRecommendation
} from '@blueprint3d/floorplanner/humanized_style'
import type { HumanizedRenderOptions } from '@blueprint3d/floorplanner/floorplanner_view'

interface HumanizedPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  options: HumanizedRenderOptions
  onOptionsChange: (patch: Partial<HumanizedRenderOptions>) => void
  recommendations: HumanizedRecommendation[]
  roomCount: number
  totalAreaM2: number
  isMobile: boolean
  onExportPng: () => void
  onRealisticRender: () => void
  onOpenTemplates: () => void
  onOpenItems: () => void
}

const MATERIAL_SWATCHES = [
  { id: 'granilite', label: 'Granilite Claro', color: '#dfe0dd', detail: 'Padrão integrado' },
  { id: 'basalto', label: 'Basalto Cinza', color: '#7d8186', detail: 'Serviços e áreas externas' },
  { id: 'wall', label: 'Grafite', color: '#4a4d52', detail: 'Corte arquitetônico' }
] as const

export function HumanizedPanel({
  open,
  onOpenChange,
  options,
  onOptionsChange,
  recommendations,
  roomCount,
  totalAreaM2,
  isMobile,
  onExportPng,
  onRealisticRender,
  onOpenTemplates,
  onOpenItems
}: HumanizedPanelProps) {
  const t = useTranslations('Render3D')

  const handleRecommendationAction = (action: HumanizedRecommendation['action']) => {
    if (action === 'open-templates') {
      onOpenTemplates()
      if (isMobile) onOpenChange(false)
    } else if (action === 'add-items') {
      onOpenItems()
      if (isMobile) onOpenChange(false)
    } else if (action === 'enable-sunlight') {
      onOptionsChange({ showSunlight: true })
    } else if (action === 'disable-dimensions') {
      onOptionsChange({ showDimensions: false })
    }
  }

  return (
    <>
      {/* Compact bottom-left control strip (desktop & mobile) */}
      {!open && (
        <div
          className={cn(
            'fixed z-40 flex items-center gap-1.5 rounded-2xl border border-border/80 bg-background/92 p-1.5 shadow-lg backdrop-blur-md pointer-events-auto',
            isMobile
              ? 'left-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))]'
              : 'left-5 bottom-5'
          )}
        >
          {!isMobile && (
            <div className="flex items-center gap-2.5 pl-2 pr-2.5 border-r border-border/70">
              {MATERIAL_SWATCHES.map((swatch) => (
                <div
                  key={swatch.id}
                  className="flex items-center gap-1.5 text-[11px] font-medium text-foreground/85"
                >
                  <span
                    className="h-3 w-3 rounded-[3px] border border-black/15 shrink-0"
                    style={{ backgroundColor: swatch.color }}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap">{swatch.label}</span>
                </div>
              ))}
            </div>
          )}

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onOpenChange(true)}
            aria-label={`Abrir recomendações da planta humanizada (${recommendations.length})`}
            className="h-8 px-2.5 rounded-xl text-xs font-medium text-foreground hover:bg-accent"
          >
            <Lightbulb className="h-3.5 w-3.5 mr-1.5 text-foreground shrink-0" />
            <span className="whitespace-nowrap">
              {isMobile ? 'Dicas' : 'Recomendações'}
            </span>
            <span className="ml-1 text-[11px] text-muted-foreground tabular-nums">
              {recommendations.length}
            </span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={onExportPng}
            aria-label="Baixar imagem PNG da planta humanizada"
            className="h-8 px-2.5 rounded-xl text-xs font-medium bg-[#3b3d42] text-white hover:bg-[#2a2c30]"
          >
            <Download className="h-3.5 w-3.5 sm:mr-1.5 shrink-0" />
            {!isMobile && <span className="whitespace-nowrap">PNG</span>}
          </Button>

          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={onRealisticRender}
            aria-label={t('button')}
            className="h-8 px-2.5 rounded-xl text-xs font-medium"
          >
            <Box className="h-3.5 w-3.5 mr-1.5 shrink-0" />
            <span className="whitespace-nowrap">{isMobile ? '3D' : t('button')}</span>
          </Button>
        </div>
      )}

      {/* Mobile backdrop when expanded */}
      {open && isMobile && (
        <div
          className="fixed inset-0 z-[55] bg-black/40 backdrop-blur-[1px]"
          onClick={() => onOpenChange(false)}
          aria-hidden="true"
        />
      )}

      {/* Expanded panel */}
      {open && (
        <aside
          aria-label="Recomendações e controles da planta humanizada 2D"
          className={cn(
            'fixed z-[65] flex flex-col overflow-hidden border border-border bg-background/97 shadow-2xl backdrop-blur-md pointer-events-auto',
            isMobile
              ? 'inset-x-0 bottom-0 max-h-[76dvh] rounded-t-2xl border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)]'
              : 'left-5 bottom-5 w-[340px] max-h-[calc(100vh-110px)] rounded-2xl'
          )}
        >
          {isMobile && (
            <div className="flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
            </div>
          )}

          {/* Header */}
          <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Modo renderizado 2D</span>
              </div>
              <h2 className="text-sm font-semibold text-foreground leading-tight mt-0.5">
                Planta Baixa Humanizada
              </h2>
              <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                {roomCount} {roomCount === 1 ? 'ambiente' : 'ambientes'} · {formatAreaM2Pt(totalAreaM2)}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              aria-label="Fechar painel da planta humanizada"
              className="h-8 w-8 rounded-full shrink-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
            {/* Render Toggles */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Acabamento e visualização
              </h3>
              <div className="divide-y divide-border/60 rounded-xl border border-border bg-card">
                <label className="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <Sun className="h-3.5 w-3.5 text-foreground/80" />
                    Luz natural pelas janelas
                  </span>
                  <Switch
                    checked={options.showSunlight}
                    onCheckedChange={(checked) => onOptionsChange({ showSunlight: checked })}
                    aria-label="Ativar luz natural pelas janelas"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                    Rótulos dos ambientes e m²
                  </span>
                  <Switch
                    checked={options.showRoomLabels}
                    onCheckedChange={(checked) => onOptionsChange({ showRoomLabels: checked })}
                    aria-label="Mostrar rótulos dos ambientes e áreas em m²"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <Ruler className="h-3.5 w-3.5 text-muted-foreground" />
                    Exibir cotas das paredes
                  </span>
                  <Switch
                    checked={options.showDimensions}
                    onCheckedChange={(checked) => onOptionsChange({ showDimensions: checked })}
                    aria-label="Exibir cotas das paredes"
                  />
                </label>
              </div>
            </div>

            {/* Materials Palette */}
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Revestimentos aplicados
              </h3>
              <div className="grid grid-cols-1 gap-1.5">
                {MATERIAL_SWATCHES.map((swatch) => (
                  <div
                    key={swatch.id}
                    className="flex items-center gap-2.5 rounded-lg bg-muted/45 px-2.5 py-1.5"
                  >
                    <span
                      className="h-4 w-4 rounded-[4px] border border-black/15 shrink-0"
                      style={{ backgroundColor: swatch.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 leading-tight">
                      <span className="text-xs font-medium text-foreground">{swatch.label}</span>
                      <span className="text-[11px] text-muted-foreground"> · {swatch.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Contextual Recommendations */}
            <div className="space-y-2 border-t border-border/70 pt-3">
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Lightbulb className="h-3.5 w-3.5 text-foreground/80" />
                Recomendações para esta planta
              </h3>
              <div className="space-y-2">
                {recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-border bg-card p-3"
                  >
                    <p className="text-xs font-semibold text-foreground leading-snug">
                      {rec.title}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {rec.description}
                    </p>
                    {rec.action && rec.actionLabel && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleRecommendationAction(rec.action)}
                        className="mt-2 h-7 w-full justify-center text-[11px] font-medium"
                      >
                        <span>{rec.actionLabel}</span>
                        <ArrowRight className="ml-1 h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Export footer */}
          <div className="border-t border-border bg-muted/25 px-4 py-2.5 shrink-0">
            <Button
              type="button"
              onClick={onExportPng}
              className="h-9 w-full bg-[#3b3d42] text-white hover:bg-[#2a2c30] text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5 mr-1.5" />
              Baixar Planta Humanizada (PNG)
            </Button>
            <Button type="button" onClick={onRealisticRender} className="mt-2 w-full rounded-xl text-xs">
              <Box className="h-3.5 w-3.5 mr-1.5" />
              {t('button')}
            </Button>
          </div>
        </aside>
      )}
    </>
  )
}

'use client'

import {
  CheckCircle2,
  Circle,
  Compass,
  FileDown,
  LayoutTemplate,
  Lightbulb,
  Loader2,
  ScanLine,
  X,
  ArrowRight
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import type {
  AdvisorActionType,
  PropertyHealthReport,
  PropertyMetrics
} from '@/lib/property-advisor'

interface PropertyGuidePanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  report: PropertyHealthReport
  metrics: PropertyMetrics
  viewMode: '2d' | '3d'
  isMobile: boolean
  isExportingPdf?: boolean
  onAction: (action: AdvisorActionType) => void
}

export function PropertyGuidePanel({
  open,
  onOpenChange,
  report,
  metrics,
  viewMode,
  isMobile,
  isExportingPdf = false,
  onAction
}: PropertyGuidePanelProps) {
  const isReady = report.completedSteps === report.totalSteps

  return (
    <>
      {/* Collapsed Floating Trigger */}
      {!open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label={`Abrir assistente do imóvel (${report.completedSteps} de ${report.totalSteps} etapas)`}
          className={cn(
            'fixed z-40 flex items-center gap-2 rounded-full border border-border bg-background/95 px-3.5 h-10 shadow-lg backdrop-blur-md transition-all hover:border-primary/50 hover:bg-background active:scale-95',
            isMobile
              ? viewMode === '2d'
                ? 'right-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))]'
                : 'left-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))]'
              : 'left-4 bottom-4'
          )}
        >
          {isReady ? (
            <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
          ) : (
            <Compass className="h-4 w-4 text-primary shrink-0" />
          )}
          <span className="text-xs font-semibold text-foreground whitespace-nowrap">
            Assistente
          </span>
          <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
            {report.completedSteps}/{report.totalSteps}
          </span>
        </button>
      )}

      {/* Mobile Backdrop */}
      {open && isMobile && (
        <div
          className="fixed inset-0 z-[55] bg-black/45 backdrop-blur-[1px]"
          onClick={() => onOpenChange(false)}
          aria-hidden="true"
        />
      )}

      {/* Expanded Guide Panel */}
      {open && (
        <aside
          aria-label="Assistente do imóvel"
          className={cn(
            'fixed z-[65] flex flex-col overflow-hidden border border-border bg-background shadow-2xl',
            isMobile
              ? 'inset-x-0 bottom-0 max-h-[76dvh] rounded-t-2xl border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)]'
              : 'left-4 bottom-4 w-[348px] max-h-[calc(100vh-100px)] rounded-2xl'
          )}
        >
          {/* Mobile handle */}
          {isMobile && (
            <div className="flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="h-1 w-10 rounded-full bg-muted-foreground/30" />
            </div>
          )}

          {/* Header */}
          <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3 shrink-0">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-primary">
                {report.classification}
              </p>
              <h2 className="text-sm font-semibold text-foreground truncate">
                {metrics.activeTemplateTitle || 'Assistente do imóvel'}
              </h2>
              <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
                {report.areaLabel} · {report.dimensionsLabel}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              aria-label="Fechar assistente"
              className="h-8 w-8 shrink-0 rounded-full"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
            {/* Live metrics row */}
            <div className="grid grid-cols-4 gap-2 text-center border-b border-border/70 pb-3">
              <div>
                <p className="text-sm font-semibold text-foreground tabular-nums">
                  {metrics.roomCount}
                </p>
                <p className="text-[10px] text-muted-foreground">Cômodos</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground tabular-nums">
                  {metrics.doorCount}
                </p>
                <p className="text-[10px] text-muted-foreground">Portas</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground tabular-nums">
                  {metrics.windowCount}
                </p>
                <p className="text-[10px] text-muted-foreground">Janelas</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground tabular-nums">
                  {metrics.furnitureCount}
                </p>
                <p className="text-[10px] text-muted-foreground">Móveis</p>
              </div>
            </div>

            {/* 3-Step Checklist */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">Progresso da planta</span>
                <span className="text-muted-foreground tabular-nums">{report.readyPercent}%</span>
              </div>
              <Progress value={report.readyPercent} className="h-1.5" />
              <ul className="space-y-2 pt-0.5">
                {report.steps.map((step) => (
                  <li key={step.id} className="flex items-start gap-2.5">
                    {step.done ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-primary shrink-0" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 text-muted-foreground/60 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'text-xs font-medium leading-tight',
                          step.done ? 'text-foreground' : 'text-foreground/90'
                        )}
                      >
                        {step.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                        {step.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Actionable Recommendations */}
            <div className="space-y-2 border-t border-border/70 pt-3">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Lightbulb className="h-3.5 w-3.5 text-primary" />
                <span>Recomendações para este imóvel</span>
              </h3>
              <div className="space-y-2">
                {report.recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className={cn(
                      'rounded-xl border p-3',
                      rec.priority === 'ready'
                        ? 'border-primary/40 bg-primary/5'
                        : 'border-border bg-card'
                    )}
                  >
                    <p className="text-xs font-semibold text-foreground leading-snug">
                      {rec.title}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {rec.description}
                    </p>
                    {rec.actionLabel && rec.actionType && (
                      <Button
                        type="button"
                        size="sm"
                        variant={rec.priority === 'essential' || rec.priority === 'ready' ? 'default' : 'outline'}
                        disabled={rec.actionType === 'export-pdf' && isExportingPdf}
                        onClick={() => {
                          onAction(rec.actionType!)
                          if (isMobile && rec.actionType !== 'export-pdf') {
                            onOpenChange(false)
                          }
                        }}
                        className="mt-2.5 h-8 w-full justify-center text-xs font-medium"
                      >
                        {rec.actionType === 'export-pdf' && isExportingPdf ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                            <span>Gerando PDF...</span>
                          </>
                        ) : (
                          <>
                            <span>{rec.actionLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Bottom Bar */}
          <div className="grid grid-cols-3 gap-1.5 border-t border-border bg-muted/25 px-3 py-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onAction('open-templates')
                if (isMobile) onOpenChange(false)
              }}
              className="h-9 px-2 text-[11px] font-medium"
            >
              <LayoutTemplate className="h-3.5 w-3.5 mr-1 shrink-0" />
              <span className="truncate">Modelos</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isExportingPdf}
              onClick={() => onAction('export-pdf')}
              className="h-9 px-2 text-[11px] font-medium"
            >
              {isExportingPdf ? (
                <Loader2 className="h-3.5 w-3.5 mr-1 shrink-0 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5 mr-1 shrink-0" />
              )}
              <span className="truncate">PDF</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onAction('open-ar')
                if (isMobile) onOpenChange(false)
              }}
              className="h-9 px-2 text-[11px] font-medium"
            >
              <ScanLine className="h-3.5 w-3.5 mr-1 shrink-0" />
              <span className="truncate">AR</span>
            </Button>
          </div>
        </aside>
      )}
    </>
  )
}

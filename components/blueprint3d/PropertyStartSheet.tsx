'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ArrowRight, Home, Building2, Store, LayoutGrid, Pencil, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  APARTMENT_TEMPLATES,
  type ApartmentTemplate,
  type TemplateCategory
} from '@/lib/apartment-templates'
import { Link } from '@/i18n/routing'
import { useTemplateThumbnails } from './useTemplateThumbnails'

interface PropertyStartSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectTemplate: (template: ApartmentTemplate) => void
  onStartBlank2D: () => void
  onOpenCatalog: () => void
}

const CATEGORY_ICONS: Record<TemplateCategory, typeof Home> = {
  residencia: Home,
  casa: Home,
  apartamento: Building2,
  comercio: Store,
  kitnet: LayoutGrid
}

export function PropertyStartSheet({
  open,
  onOpenChange,
  onSelectTemplate,
  onStartBlank2D,
  onOpenCatalog
}: PropertyStartSheetProps) {
  const pictures = useTemplateThumbnails(open)

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-[120] bg-black/55 backdrop-blur-[2px]" />
        <DialogPrimitive.Content className="bg-background data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-1/2 left-1/2 z-[130] flex w-[calc(100vw-20px)] max-w-[820px] max-h-[92dvh] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border shadow-2xl duration-200">
          {/* Pinned Header */}
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-6 sm:py-4 shrink-0">
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="text-base sm:text-xl font-semibold text-foreground leading-tight">
                Escolha a planta
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Use um modelo pronto ou desenhe do zero.
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label="Fechar guia inicial"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-accent hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>

          {/* Template choices */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4">
            <div
              className={
                APARTMENT_TEMPLATES.length === 1
                  ? 'mx-auto grid max-w-md grid-cols-1 gap-3'
                  : 'grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3'
              }
            >
              {APARTMENT_TEMPLATES.map((tpl) => {
                const Icon = CATEGORY_ICONS[tpl.category]
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onSelectTemplate(tpl)}
                    className="group flex flex-row sm:flex-col items-stretch overflow-hidden rounded-xl border border-border bg-card text-left transition-all hover:border-primary/50 hover:shadow-sm active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <div className="relative w-28 sm:w-full sm:h-36 shrink-0 overflow-hidden bg-white border-r sm:border-r-0 sm:border-b border-border">
                      {pictures.has(tpl.id) && (
                        <img
                          src={pictures.get(tpl.id)}
                          alt={tpl.imageAlt}
                          className="h-full w-full object-contain p-1.5 sm:p-2 transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      )}
                    </div>
                    <div className="flex flex-1 min-w-0 flex-col justify-between gap-2 p-3 sm:p-3.5">
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-primary">
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{tpl.categoryLabel}</span>
                          <span className="text-muted-foreground">·</span>
                          <span className="text-foreground tabular-nums">{tpl.totalArea} úteis</span>
                        </div>
                        <h3 className="mt-1 text-sm sm:text-[15px] font-semibold text-foreground leading-snug">
                          {tpl.title}
                        </h3>
                        <p className="mt-0.5 text-[11px] sm:text-xs text-muted-foreground line-clamp-2 leading-snug">
                          {tpl.specsSummary}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:translate-x-0.5 transition-transform">
                        Usar este modelo
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Pinned Footer */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 border-t border-border bg-muted/30 px-4 py-2.5 sm:px-6 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onOpenCatalog}
              className="h-9 justify-center text-xs text-muted-foreground hover:text-foreground"
            >
              Ver ambientes e PDF
            </Button>
            <Button asChild variant="ghost" size="sm" className="h-9 justify-center text-xs text-muted-foreground hover:text-foreground">
              <Link href="/loteamento">Loteamento em 3D</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onStartBlank2D}
              className="h-10 sm:h-9 justify-center text-xs font-medium"
            >
              <Pencil className="h-3.5 w-3.5 mr-1.5" />
              Começar do zero (desenhar em 2D)
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

'use client'

import { useState } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ArrowRight, FileDown, LayoutTemplate, Loader2, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  APARTMENT_TEMPLATES,
  type ApartmentTemplate
} from '@/lib/apartment-templates'
import { Link } from '@/i18n/routing'
import { EXEMPLO } from '@/lib/loteamento/linear'
import { PlantaTecnica } from '@/components/loteamento/PlantaTecnica'
import { useTemplateThumbnails } from './useTemplateThumbnails'

interface TemplatesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelectTemplate: (template: ApartmentTemplate) => void
}

function TemplatePreviewImage({ src, alt }: { src: string | undefined; alt: string }) {
  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
        <LayoutTemplate className="h-8 w-8 animate-pulse opacity-60" />
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-[1.02]"
    />
  )
}

export function TemplatesDialog({
  open,
  onOpenChange,
  onSelectTemplate
}: TemplatesDialogProps) {
  const [exportingKey, setExportingKey] = useState<string | null>(null)
  const [exportLabel, setExportLabel] = useState<string>('')
  const pictures = useTemplateThumbnails(open)

  const handleExportPdf = async (template?: ApartmentTemplate) => {
    if (exportingKey) return
    const key = template ? template.id : 'all'
    setExportingKey(key)
    const count = APARTMENT_TEMPLATES.length
    setExportLabel(template ? 'Gerando PDF...' : `Preparando ${count} ${count === 1 ? 'modelo' : 'modelos'}...`)

    try {
      const { generateTemplatesPdf } = await import('@blueprint3d/three/template_pdf_renderer')
      const result = await generateTemplatesPdf({
        templates: template ? [template] : undefined,
        onProgress: (label) => setExportLabel(label)
      })
      toast.success(
        template || count === 1
          ? `PDF "${(template ?? APARTMENT_TEMPLATES[0]).title}" baixado (${result.pageCount} página).`
          : `PDF dos ${count} modelos baixado (${result.pageCount} páginas).`
      )
    } catch (error) {
      console.error('[TemplatesDialog] PDF export failed:', error)
      toast.error('Não foi possível gerar o PDF neste navegador.')
    } finally {
      setExportingKey(null)
      setExportLabel('')
    }
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-[120] bg-black/55 backdrop-blur-[2px]" />
        <DialogPrimitive.Content className="bg-background data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-1/2 left-1/2 z-[130] flex w-[calc(100vw-24px)] max-w-5xl max-h-[88dvh] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border shadow-2xl duration-200">
          {/* Pinned Header */}
          <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-5 shrink-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <DialogPrimitive.Title className="flex min-w-0 items-center gap-2 text-base font-semibold leading-tight text-foreground sm:text-lg pt-1 sm:pt-0">
                  <LayoutTemplate className="h-5 w-5 text-primary shrink-0" />
                  <span>Modelos prontos</span>
                </DialogPrimitive.Title>
                <DialogPrimitive.Close
                  aria-label="Fechar modelos"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-accent hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring sm:hidden"
                >
                  <XIcon className="h-4 w-4" />
                </DialogPrimitive.Close>
              </div>
              <DialogPrimitive.Description className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:mt-1 sm:text-sm">
                Escolha uma planta para editar ou baixar em PDF.
              </DialogPrimitive.Description>
            </div>
            <div className="flex items-center gap-2 sm:shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={Boolean(exportingKey)}
                onClick={() => handleExportPdf()}
                className="h-9 w-full justify-center px-3 text-xs font-medium border-primary/40 text-primary hover:bg-primary/10 hover:text-primary whitespace-nowrap sm:w-auto"
              >
                {exportingKey === 'all' ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1.5 shrink-0 animate-spin" />
                    <span className="truncate">{exportLabel || 'Gerando PDF...'}</span>
                  </>
                ) : (
                  <>
                    <FileDown className="h-4 w-4 mr-1.5 shrink-0" />
                    <span>{APARTMENT_TEMPLATES.length === 1 ? 'Exportar PDF 2D/3D' : 'PDF 2D/3D (Todos)'}</span>
                  </>
                )}
              </Button>
              <DialogPrimitive.Close
                aria-label="Fechar modelos"
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-accent hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring sm:flex"
              >
                <XIcon className="h-4 w-4" />
              </DialogPrimitive.Close>
            </div>
          </div>

          {/* Scrollable Grid */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-6">
            <div
              className={
                APARTMENT_TEMPLATES.length === 1
                  ? 'mx-auto grid max-w-3xl grid-cols-1 gap-4 sm:gap-5'
                  : 'grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2'
              }
            >
              {APARTMENT_TEMPLATES.map((tpl) => {
                return (
                  <article
                    key={tpl.id}
                    className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border bg-white">
                      <TemplatePreviewImage src={pictures.get(tpl.id)} alt={tpl.imageAlt} />
                    </div>

                    {/* Details */}
                    <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground tabular-nums">
                          {tpl.categoryLabel} · {tpl.totalArea} úteis · {tpl.specsSummary}
                        </p>
                        <h3 className="mt-1 text-base font-semibold text-foreground">
                          {tpl.title}
                        </h3>
                      </div>

                      {/* Room area breakdown */}
                      <div className="border-t border-border/70 pt-3">
                        <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Área útil dos ambientes
                        </h4>
                        <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
                          {tpl.rooms.map((room) => (
                            <div
                              key={`${tpl.id}-${room.name}`}
                              className="flex items-baseline justify-between gap-2"
                            >
                              <dt className="truncate text-muted-foreground">{room.name}</dt>
                              <dd className="shrink-0 font-medium text-foreground tabular-nums">
                                {room.area}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>

                      {/* Apply CTA + single-template PDF download */}
                      <div className="mt-auto flex items-center gap-2 border-t border-border/70 pt-3">
                        <Button
                          type="button"
                          onClick={() => onSelectTemplate(tpl)}
                          className="h-10 flex-1 font-medium active:scale-[0.99] transition-transform"
                        >
                          <span>Usar este modelo</span>
                          <ArrowRight className="ml-1.5 h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={Boolean(exportingKey)}
                          aria-label={`Baixar PDF de ${tpl.title}`}
                          onClick={() => handleExportPdf(tpl)}
                          className="h-10 shrink-0 px-3 text-xs font-medium active:scale-[0.99] transition-transform"
                        >
                          {exportingKey === tpl.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <FileDown className="h-4 w-4 mr-1" />
                              <span>PDF</span>
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </article>
                )
              })}

              {/* the land development template: its own page, with its own data */}
              <article className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40">
                <div className="relative flex aspect-[16/10] w-full items-center overflow-hidden border-b border-border bg-white p-2">
                  <PlantaTecnica
                    dados={EXEMPLO}
                    deitado
                    id="modelo-loteamento"
                    role="img"
                    aria-label="Planta do loteamento de exemplo"
                    className="h-auto w-full"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground tabular-nums">
                      Loteamento · {EXEMPLO.lotes} lotes · planta 2D e 2D humanizada
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-foreground">
                      Loteamento com casas, lazer e praça
                    </h3>
                  </div>
                  <p className="border-t border-border/70 pt-3 text-xs text-muted-foreground">
                    Nome, número e tamanho dos lotes e área são editáveis.
                  </p>
                  <Button asChild className="mt-auto h-10 font-medium">
                    <Link href="/loteamento">
                      <span>Abrir modelo</span>
                      <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </article>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

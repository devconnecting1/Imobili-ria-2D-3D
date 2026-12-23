'use client'

import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslations } from 'next-intl'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { lerLoteamento } from '@/lib/loteamento/linear'
import { Foto, PLANTAS, type Lado } from './Foto'

type Vista = 'ambos' | Lado

const LARGO = '(orientation: landscape)'

function ouvirEndereco(avisar: () => void) {
  window.addEventListener('hashchange', avisar)
  return () => window.removeEventListener('hashchange', avisar)
}

function ouvirTela(avisar: () => void) {
  const media = window.matchMedia(LARGO)
  media.addEventListener('change', avisar)
  return () => media.removeEventListener('change', avisar)
}

export function LoteamentoView() {
  const t = useTranslations('Loteamento')
  // the project only exists in the address, so the server knows nothing about it
  const endereco = useSyncExternalStore(
    ouvirEndereco,
    () => window.location.hash,
    () => null
  )
  const deitado = useSyncExternalStore(
    ouvirTela,
    () => window.matchMedia(LARGO).matches,
    () => true
  )
  const dados = useMemo(() => (endereco === null ? null : lerLoteamento(endereco)), [endereco])
  const [vista, setVista] = useState<Vista>('ambos')
  const paraBaixar = useRef<SVGSVGElement>(null)

  if (!dados) return <div className="fixed inset-0 bg-background" />

  const vistas: Lado[] = vista === 'ambos' ? ['antes', 'depois'] : [vista]

  async function baixar() {
    const svg = paraBaixar.current
    if (!svg) return
    const desenho = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], {
        type: 'image/svg+xml;charset=utf-8'
      })
    )
    try {
      const imagem = new Image()
      imagem.src = desenho
      await imagem.decode()
      const tela = document.createElement('canvas')
      tela.width = svg.width.baseVal.value
      tela.height = svg.height.baseVal.value
      const contexto = tela.getContext('2d')
      if (!contexto) throw new Error('no 2d canvas')
      contexto.drawImage(imagem, 0, 0, tela.width, tela.height)
      const png = await new Promise<Blob | null>((pronto) => tela.toBlob(pronto, 'image/png'))
      if (!png) throw new Error('no picture')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(png)
      link.download = `loteamento-${vista === 'ambos' ? 'antes-e-depois' : vista}.png`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch {
      toast.error(t('downloadError'))
    } finally {
      URL.revokeObjectURL(desenho)
    }
  }

  return (
    <div className="fixed inset-0 flex flex-col bg-background">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-foreground">{dados.nome}</h1>
          <p className="truncate text-xs text-muted-foreground">
            {[dados.local, t('notToScale')].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div role="group" className="flex rounded-md border border-border p-0.5">
          {(['ambos', 'antes', 'depois'] as const).map((opcao) => (
            <button
              key={opcao}
              type="button"
              aria-pressed={vista === opcao}
              onClick={() => setVista(opcao)}
              className={cn(
                'whitespace-nowrap rounded px-3 py-1.5 text-sm font-medium transition-colors',
                vista === opcao
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent'
              )}
            >
              {t(opcao === 'ambos' ? 'both' : opcao === 'antes' ? 'before' : 'after')}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={baixar}>
          <Download className="h-4 w-4" />
          {t('download')}
        </Button>
      </header>

      <main
        className={cn(
          'flex min-h-0 flex-1 gap-2 p-2',
          deitado || vista !== 'ambos' ? 'flex-col' : 'flex-row'
        )}
      >
        {vistas.map((qual) => {
          const Planta = PLANTAS[qual]
          return (
            <figure
              key={qual}
              className="flex min-h-0 min-w-0 flex-1 flex-col rounded-lg border border-border bg-card p-2"
            >
              <figcaption className="pb-1 text-xs font-semibold text-foreground">
                {t(qual === 'antes' ? 'before' : 'after')}
              </figcaption>
              {/* one drawing alone is shown up close and dragged around */}
              <div className={cn('min-h-0 flex-1', vista !== 'ambos' && 'overflow-auto')}>
                <Planta
                  dados={dados}
                  deitado={deitado}
                  id={`tela-${qual}`}
                  role="img"
                  aria-label={t(qual === 'antes' ? 'before' : 'after')}
                  className="block"
                  style={
                    vista === 'ambos'
                      ? { width: '100%', height: '100%' }
                      : { width: deitado ? '250%' : '100%', height: 'auto' }
                  }
                />
              </div>
            </figure>
          )
        })}
      </main>

      <div className="hidden">
        <Foto
          ref={paraBaixar}
          dados={dados}
          lados={vistas}
          rotulos={{ antes: t('before'), depois: t('after') }}
          nota={t('notToScale')}
        />
      </div>
    </div>
  )
}

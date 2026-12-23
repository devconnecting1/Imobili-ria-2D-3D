'use client'

import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Download, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Link } from '@/i18n/routing'
import { lerLoteamento } from '@/lib/loteamento/linear'
import { EditorLoteamento } from './EditorLoteamento'
import { FOTOS, montarImagem } from './imagem'
import { Maquete, type MaqueteHandle, type Modo } from './Maquete'
import { PlantaTecnica } from './PlantaTecnica'

type Vista = 'ambos' | 'antes' | 'depois'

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
  const [gerando, setGerando] = useState(false)
  const [editando, setEditando] = useState(false)
  const [modo, setModo] = useState<Modo>('planta')
  const paraBaixar = useRef<HTMLDivElement>(null)
  const maquete = useRef<MaqueteHandle>(null)

  if (!dados) return <div className="fixed inset-0 bg-background" />

  async function baixar() {
    if (!dados) return
    setGerando(true)
    try {
      // let the button show that it is working before the pictures are drawn
      await new Promise((pronto) => setTimeout(pronto, 50))
      const svg = paraBaixar.current?.querySelector('svg')
      let depois: Parameters<typeof montarImagem>[0]['depois']
      if (vista !== 'antes') {
        if (modo === 'planta') {
          const linhas = maquete.current?.linhas()
          if (linhas) depois = { tipo: 'planta', rotulo: t('afterPlan'), linhas }
        } else {
          const fotos = maquete.current?.fotografar(FOTOS)
          if (fotos) {
            const legendas = FOTOS.slice(1).map((foto) =>
              foto.porDentro ? t('inside') : t(`views.${foto.vista}`)
            )
            depois = { tipo: '3d', rotulo: t('after'), fotos, legendas }
          }
        }
        if (!depois) throw new Error('the drawing is not ready')
      }
      const png = await montarImagem({
        nome: dados.nome,
        local: dados.local,
        nota: t('notToScale'),
        antes: vista !== 'depois' && svg ? { rotulo: t('before'), svg } : undefined,
        depois
      })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(png)
      link.download = `loteamento-${vista === 'ambos' ? 'antes-e-depois' : vista}.png`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch {
      toast.error(t('downloadError'))
    } finally {
      setGerando(false)
    }
  }

  // alone, or on a tall screen, the drawing is shown up close and dragged around
  const larguraDoDesenho = vista === 'antes' ? (deitado ? '250%' : '100%') : deitado ? '100%' : '260%'

  return (
    <div className="fixed inset-0 flex flex-col bg-background">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <Link
          href="/"
          aria-label={t('back')}
          title={t('back')}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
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
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditando(true)}>
            <Pencil className="h-4 w-4" />
            {t('edit')}
          </Button>
          <Button size="sm" onClick={baixar} disabled={gerando}>
            <Download className="h-4 w-4" />
            {t('download')}
          </Button>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col gap-2 p-2">
        {vista !== 'depois' && (
          <figure
            className={cn(
              'flex min-h-0 flex-col rounded-lg border border-border bg-card p-2',
              vista === 'antes' ? 'flex-1' : 'max-h-[40%] shrink-0'
            )}
          >
            <figcaption className="pb-1 text-xs font-semibold text-foreground">{t('before')}</figcaption>
            <div className="min-h-0 flex-1 overflow-auto">
              <PlantaTecnica
                dados={dados}
                // in the pair it lies down; alone it follows the screen
                deitado={vista === 'ambos' || deitado}
                id="tela-antes"
                role="img"
                aria-label={t('before')}
                className="block"
                style={{ width: larguraDoDesenho, height: 'auto' }}
              />
            </div>
          </figure>
        )}
        {/* kept while hidden, so the 3D is not built again on every switch */}
        <figure
          className={cn(
            'min-h-0 flex-1 flex-col rounded-lg border border-border bg-card p-2',
            vista === 'antes' ? 'hidden' : 'flex'
          )}
        >
          <figcaption className="pb-1 text-xs font-semibold text-foreground">{t('after')}</figcaption>
          <Maquete ref={maquete} dados={dados} rotulo={t('after')} modo={modo} mudarModo={setModo} />
        </figure>
      </main>

      <EditorLoteamento dados={dados} aberto={editando} mudar={setEditando} />

      {/* the drawing as it goes into the downloaded picture: always lying down */}
      <div className="hidden" ref={paraBaixar}>
        <PlantaTecnica dados={dados} deitado id="foto-antes" />
      </div>
    </div>
  )
}

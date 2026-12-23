'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Download, FileDown, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Link } from '@/i18n/routing'
import { lerLoteamento } from '@/lib/loteamento/linear'
import { EditorLoteamento } from './EditorLoteamento'
import { FOTOS, montarImagem, salvar, salvarPdf } from './imagem'
import { Maquete, type MaqueteHandle } from './Maquete'
import { comMarca } from './marca'
import { PlantaTecnica } from './PlantaTecnica'
import type { Estilo } from './cartaz'
import { useFolhaEmLinhas, useFolhaHumanizada, type Folha } from './useCartazes'
import { salvarImagemEmEscala, salvarPdfEmEscala, useFolhaEmEscala } from './useFolhaEmEscala'
import { useTextosDoCartaz } from './useTextosDoCartaz'

type Vista = 'ambos' | 'linhas' | 'humanizada'
type Modo = 'planta' | '3d'
/** to scale, or laid out like the client's picture, with the long stretches shortened */
type Tracado = 'escala' | 'arte'

function ouvirEndereco(avisar: () => void) {
  window.addEventListener('hashchange', avisar)
  return () => window.removeEventListener('hashchange', avisar)
}

const botao = 'whitespace-nowrap rounded px-3 py-1.5 text-sm font-medium transition-colors'
const ligado = 'bg-primary text-primary-foreground'
const desligado = 'text-muted-foreground hover:bg-accent'

/** One sheet on screen, scrolled when it is taller than its place */
function Folhinha({ folha, marca, rotulo, testid }: { folha: Folha; marca: string | null; rotulo: string; testid: string }) {
  const t = useTranslations('Loteamento')
  const lugar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const { canvas, porCima } = folha
    lugar.current?.replaceChildren(...(canvas ? [marca ? comMarca(canvas, marca, porCima) : canvas] : []))
  }, [folha, marca])

  return (
    <div
      role="img"
      aria-label={rotulo}
      data-testid={testid}
      data-estado={folha.estado}
      className="relative min-h-0 flex-1 overflow-auto rounded-md bg-muted"
    >
      <div ref={lugar} />
      {folha.estado !== 'pronta' && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-muted-foreground">
          {t(folha.estado === 'montando' ? 'loading' : 'noWebGL')}
        </p>
      )}
    </div>
  )
}

function Quadro({ titulo, acoes, children }: { titulo: string; acoes: ReactNode; children: ReactNode }) {
  return (
    <figure className="flex min-h-0 flex-col gap-2 rounded-lg border border-border bg-card p-2">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">{titulo}</span>
        <span className="flex items-center gap-2">{acoes}</span>
      </figcaption>
      {children}
    </figure>
  )
}

export function LoteamentoView() {
  const t = useTranslations('Loteamento')
  // the project only exists in the address, so the server knows nothing about it
  const endereco = useSyncExternalStore(
    ouvirEndereco,
    () => window.location.hash,
    () => null
  )
  const dados = useMemo(() => (endereco === null ? null : lerLoteamento(endereco)), [endereco])
  const textos = useTextosDoCartaz(dados)
  const desenhoEmLinhas = useRef<HTMLDivElement>(null)
  const [tracado, setTracado] = useState<Tracado>('escala')
  const [vista, setVista] = useState<Vista>('ambos')
  const [modo, setModo] = useState<Modo>('planta')
  const [editando, setEditando] = useState(false)
  // the mark comes back on every reload and on every other project
  const [semMarcaEm, setSemMarcaEm] = useState<string | null>(null)
  const marca = semMarcaEm === endereco ? null : t('watermark')
  const maquete = useRef<MaqueteHandle>(null)

  // only the sheets on screen are drawn
  const naArte = tracado === 'arte' ? dados : null
  const emEscala = tracado === 'escala' ? dados : null
  const linhasNaArte = useFolhaEmLinhas(naArte, textos.linhas, desenhoEmLinhas)
  const humanizadaNaArte = useFolhaHumanizada(naArte, textos.humanizada)
  const linhasEmEscala = useFolhaEmEscala(vista === 'humanizada' ? null : emEscala, textos.escalaLinhas, 'linhas')
  const humanizadaEmEscala = useFolhaEmEscala(
    vista === 'linhas' || modo === '3d' ? null : emEscala,
    textos.escalaHumanizada,
    'humanizada'
  )
  const linhas = tracado === 'escala' ? linhasEmEscala : linhasNaArte
  const humanizada = tracado === 'escala' ? humanizadaEmEscala : humanizadaNaArte

  if (!dados) return <div className="fixed inset-0 bg-background" />

  /** so a marked file is never taken for the final one */
  const sufixo = marca ? '-previa' : ''

  /** A sheet as a file: a picture, or a PDF with all of it on one page */
  async function baixarFolha(folha: Folha, estilo: Estilo, nome: string, comoPdf: boolean) {
    const aviso = tracado === 'escala' ? toast.loading(t('makingPdf')) : undefined
    try {
      if (tracado === 'arte') {
        if (!folha.canvas) throw new Error('the drawing is not ready')
        const tela = marca ? comMarca(folha.canvas, marca, folha.porCima) : folha.canvas
        if (comoPdf) await salvarPdf(tela, `${nome}${sufixo}.pdf`)
        else await salvar(tela, `${nome}${sufixo}.png`)
      } else {
        const daFolha = estilo === 'linhas' ? textos.escalaLinhas : textos.escalaHumanizada
        if (!dados || !daFolha) throw new Error('the drawing is not ready')
        // drawn again for the file, sharper than on screen
        if (comoPdf) await salvarPdfEmEscala(dados, daFolha, estilo, `${nome}-escala${sufixo}.pdf`, marca)
        else await salvarImagemEmEscala(dados, daFolha, estilo, `${nome}-escala${sufixo}.png`, marca)
      }
    } catch (erro) {
      console.error(erro)
      toast.error(t('downloadError'))
    } finally {
      if (aviso !== undefined) toast.dismiss(aviso)
    }
  }

  async function baixar3d() {
    if (!dados) return
    try {
      const fotos = maquete.current?.fotografar(FOTOS)
      if (!fotos) throw new Error('the 3D is not ready')
      const imagem = montarImagem({
        nome: dados.nome,
        local: dados.local,
        rotulo: t('model'),
        nota: t('sheet.note'),
        fotos,
        legendas: FOTOS.slice(1).map((foto) => (foto.porDentro ? t('inside') : t(`views.${foto.vista}`)))
      })
      await salvar(marca ? comMarca(imagem, marca) : imagem, `loteamento-3d${sufixo}.png`)
    } catch {
      toast.error(t('downloadError'))
    }
  }

  const botoesDaFolha = (folha: Folha, estilo: Estilo, nome: string, rotulos: { imagem: string; pdf: string }) => (
    <>
      <Button
        size="sm"
        onClick={() => baixarFolha(folha, estilo, nome, false)}
        disabled={folha.estado !== 'pronta'}
        aria-label={rotulos.imagem}
      >
        <Download className="h-4 w-4" />
        {t('download')}
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => baixarFolha(folha, estilo, nome, true)}
        disabled={folha.estado !== 'pronta'}
        aria-label={rotulos.pdf}
      >
        <FileDown className="h-4 w-4" />
        PDF
      </Button>
    </>
  )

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
          <p className="truncate text-xs text-muted-foreground">{dados.local}</p>
        </div>
        <div role="group" className="flex rounded-md border border-border p-0.5">
          {(['ambos', 'linhas', 'humanizada'] as const).map((opcao) => (
            <button
              key={opcao}
              type="button"
              aria-pressed={vista === opcao}
              onClick={() => setVista(opcao)}
              className={cn(botao, vista === opcao ? ligado : desligado)}
            >
              {t(opcao === 'ambos' ? 'both' : opcao === 'linhas' ? 'line' : 'humanized')}
            </button>
          ))}
        </div>
        <div role="group" className="flex rounded-md border border-border p-0.5">
          {(['escala', 'arte'] as const).map((opcao) => (
            <button
              key={opcao}
              type="button"
              aria-pressed={tracado === opcao}
              onClick={() => setTracado(opcao)}
              className={cn(botao, tracado === opcao ? ligado : desligado)}
            >
              {t(opcao === 'escala' ? 'scaled' : 'likeArt')}
            </button>
          ))}
        </div>
        <div role="group" aria-label={t('watermarkGroup')} className="flex rounded-md border border-border p-0.5">
          {([true, false] as const).map((comAMarca) => (
            <button
              key={String(comAMarca)}
              type="button"
              aria-pressed={(marca !== null) === comAMarca}
              onClick={() => setSemMarcaEm(comAMarca ? null : endereco)}
              className={cn(botao, (marca !== null) === comAMarca ? ligado : desligado)}
            >
              {t(comAMarca ? 'withWatermark' : 'withoutWatermark')}
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" onClick={() => setEditando(true)}>
          <Pencil className="h-4 w-4" />
          {t('edit')}
        </Button>
      </header>

      <main
        data-lotes={dados.lotes}
        className={cn(
          'grid min-h-0 flex-1 gap-2 p-2',
          vista === 'ambos' ? 'grid-rows-2 landscape:grid-cols-2 landscape:grid-rows-1' : 'grid-rows-1'
        )}
      >
        {vista !== 'humanizada' && (
          <Quadro
            titulo={t('line')}
            acoes={botoesDaFolha(linhas, 'linhas', 'planta-2d', { imagem: t('downloadLine'), pdf: t('pdfLine') })}
          >
            <Folhinha folha={linhas} marca={marca} rotulo={t('line')} testid="folha-linhas" />
          </Quadro>
        )}
        {vista !== 'linhas' && (
          <Quadro
            titulo={t('humanized')}
            acoes={
              <>
                <span role="group" className="flex rounded-md border border-border p-0.5">
                  {(['planta', '3d'] as const).map((opcao) => (
                    <button
                      key={opcao}
                      type="button"
                      aria-pressed={modo === opcao}
                      onClick={() => setModo(opcao)}
                      className={cn('rounded px-2 py-1 text-xs font-medium', modo === opcao ? ligado : desligado)}
                    >
                      {opcao === 'planta' ? '2D' : t('model')}
                    </button>
                  ))}
                </span>
                {modo === 'planta' ? (
                  botoesDaFolha(humanizada, 'humanizada', 'planta-2d-humanizada', {
                    imagem: t('downloadHumanized'),
                    pdf: t('pdfHumanized')
                  })
                ) : (
                  <Button size="sm" onClick={baixar3d} aria-label={t('download3d')}>
                    <Download className="h-4 w-4" />
                    {t('download')}
                  </Button>
                )}
              </>
            }
          >
            {modo === 'planta' ? (
              <Folhinha folha={humanizada} marca={marca} rotulo={t('humanized')} testid="folha-humanizada" />
            ) : (
              <Maquete ref={maquete} dados={dados} rotulo={t('model')} />
            )}
          </Quadro>
        )}
      </main>

      <EditorLoteamento dados={dados} aberto={editando} mudar={setEditando} />

      {/* the line drawing, kept here to be drawn into its sheet */}
      <div className="hidden" data-testid="desenho" ref={desenhoEmLinhas}>
        <PlantaTecnica dados={dados} deitado={false} id="folha-em-linhas" />
      </div>
    </div>
  )
}

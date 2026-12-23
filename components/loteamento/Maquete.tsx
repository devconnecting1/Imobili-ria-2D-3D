'use client'

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import type { Loteamento } from '@/lib/loteamento/linear'
import { conteudoDoTrecho, linhasDaPlanta, terrenoInteiro, type Trecho } from '@/lib/loteamento/metros'
import type { NomeDaVista } from '@blueprint3d/three/loteamento/vistas'

export interface PedidoDeFoto {
  vista: NomeDaVista
  porDentro: boolean
  largura: number
  altura: number
}

/** The humanized plan seen from above, or the 3D that can be turned */
export type Modo = 'planta' | '3d'

export interface MaqueteHandle {
  /** One picture for each request, or null while the 3D is not ready */
  fotografar: (pedidos: PedidoDeFoto[]) => HTMLCanvasElement[] | null
  /** The map and the parts of the humanized plan, or null while it is not ready */
  linhas: () => HTMLCanvasElement[] | null
}

/** The humanized plan is cut into this many rows, each this wide in pixels at most */
export const LINHAS_DA_PLANTA = 3
export const LARGURA_DA_PLANTA = 2352
/** The app's locale names that the browser would read as something else */
const IDIOMAS: Record<string, string> = { zh: 'zh-CN', tw: 'zh-TW' }

interface Motor {
  ir: (vista: NomeDaVista) => void
  telhados: (visiveis: boolean) => void
  fotografar: MaqueteHandle['fotografar']
  linhas: () => HTMLCanvasElement[]
}

const VISTAS: NomeDaVista[] = ['geral', 'entrada', 'lazer', 'lotes', 'praca']

const botao = 'whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors'
const ligado = 'bg-primary text-primary-foreground'
const desligado = 'text-muted-foreground hover:bg-accent'

/**
 * The development drawn by the app: as a humanized plan seen from above, or in
 * 3D, where dragging turns it and pinching or scrolling gets closer
 */
export function Maquete({
  dados,
  rotulo,
  modo,
  mudarModo,
  ref
}: {
  dados: Loteamento
  rotulo: string
  modo: Modo
  mudarModo: (modo: Modo) => void
  ref?: Ref<MaqueteHandle>
}) {
  const t = useTranslations('Loteamento')
  const caixa = useRef<HTMLDivElement>(null)
  const planta = useRef<HTMLDivElement>(null)
  const motor = useRef<Motor | null>(null)
  const [estado, setEstado] = useState<'montando' | 'pronta' | 'falhou'>('montando')
  const [vista, setVista] = useState<NomeDaVista>('geral')
  const [porDentro, setPorDentro] = useState(false)

  useImperativeHandle(
    ref,
    () => ({
      fotografar: (pedidos) => motor.current?.fotografar(pedidos) ?? null,
      linhas: () => motor.current?.linhas() ?? null
    }),
    []
  )

  const nomes = useMemo(
    () => ({
      estacionamento: t('areas.parking'),
      comercio: t('areas.shops'),
      guarita: t('areas.gate'),
      deck: t('areas.deck'),
      quadras: t('areas.courts'),
      praca: t('areas.square')
    }),
    [t]
  )

  const idioma = useLocale()
  const cabecalhos = useMemo(() => {
    const lista = new Intl.ListFormat(IDIOMAS[idioma] ?? idioma, { type: 'conjunction' })
    const numero = (n: number) => String(n).padStart(2, '0')
    return {
      mapa: t('parts.map'),
      parte: (n: number, total: number) => t('parts.title', { n, total }),
      conteudo: (planta: Parameters<typeof conteudoDoTrecho>[0], trecho: Trecho) => {
        const { entrada, comercio, lazer, lotes, praca } = conteudoDoTrecho(planta, trecho)
        return lista.format(
          [
            entrada && t('parts.entrance'),
            comercio && t('parts.shops'),
            lazer && t('parts.leisure'),
            lotes &&
              (lotes.de === lotes.ate
                ? t('parts.lot', { from: numero(lotes.de) })
                : t('parts.lots', { from: numero(lotes.de), to: numero(lotes.ate) })),
            praca && t('parts.square')
          ].filter((item): item is string => Boolean(item))
        )
      }
    }
  }, [t, idioma])

  useEffect(() => {
    const alvoDoDesenho = caixa.current
    if (!alvoDoDesenho) return
    let cancelado = false
    let limpar = () => {}
    setEstado('montando')
    setVista('geral')
    setPorDentro(false)

    async function montar(dentroDe: HTMLDivElement) {
      const [
        THREE,
        { OrbitControls },
        { montarMaquete },
        { enquadrar, preparar },
        { fotografarDeCima },
        { rotular },
        { montarPartes }
      ] = await Promise.all([
        import('three'),
        import('three/examples/jsm/controls/OrbitControls.js'),
        import('@blueprint3d/three/loteamento/cena'),
        import('@blueprint3d/three/loteamento/vistas'),
        import('@blueprint3d/three/loteamento/planta'),
        import('./rotulos'),
        import('./partes')
      ])
      if (cancelado) return

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
      renderer.shadowMap.enabled = true
      // shadows are drawn again only when the sun or the roofs move, so turning stays light
      renderer.shadowMap.autoUpdate = false
      renderer.shadowMap.type = THREE.PCFShadowMap
      renderer.toneMapping = THREE.NeutralToneMapping
      const proporcao = Math.min(window.devicePixelRatio || 1, 2)
      renderer.setPixelRatio(proporcao)
      renderer.domElement.className = 'block h-full w-full'

      const carregando = new THREE.LoadingManager()
      const texturas = new Promise<void>((pronto) => {
        carregando.onLoad = () => pronto()
      })
      const carregador = new THREE.TextureLoader(carregando)
      const maquete = montarMaquete(dados, {
        carregarTextura: (url) => carregador.load(url),
        criarCanvas: (largura, altura) => {
          const tela = document.createElement('canvas')
          tela.width = largura
          tela.height = altura
          return tela
        }
      })
      const sombra = window.matchMedia('(pointer: coarse)').matches ? 2048 : 4096
      maquete.sol.shadow.mapSize.setScalar(Math.min(sombra, renderer.capabilities.maxTextureSize))

      const camera = new THREE.PerspectiveCamera(28, 1, 1, 4000)
      const controles = new OrbitControls(camera, renderer.domElement)
      controles.maxPolarAngle = Math.PI * 0.47
      controles.minDistance = 12
      controles.maxDistance = 1500
      controles.screenSpacePanning = false
      controles.zoomToCursor = true

      let atual: NomeDaVista = 'geral'
      let quadro = 0
      let sombraFeita = ''
      let telhadosVisiveis = true
      const desenhar = () => {
        quadro = 0
        const distancia = camera.position.distanceTo(controles.target)
        camera.near = Math.max(0.5, distancia / 100)
        camera.far = distancia * 4 + 900
        camera.updateProjectionMatrix()
        preparar(maquete, camera, controles.target)
        const { sol } = maquete
        const sombraAgora = `${sol.position.toArray().map(Math.round)}|${Math.round(sol.shadow.camera.right)}|${telhadosVisiveis}`
        renderer.shadowMap.needsUpdate = sombraAgora !== sombraFeita
        sombraFeita = sombraAgora
        renderer.render(maquete.cena, camera)
      }
      const pedir = () => {
        if (!quadro) quadro = requestAnimationFrame(desenhar)
      }
      const ir = (nova: NomeDaVista) => {
        atual = nova
        controles.target.copy(enquadrar(maquete, camera, nova))
        controles.update()
        pedir()
      }
      const medir = () => {
        const { clientWidth, clientHeight } = dentroDe
        if (!clientWidth || !clientHeight) return
        renderer.setSize(clientWidth, clientHeight, false)
        camera.aspect = clientWidth / clientHeight
        ir(atual)
      }
      const observador = new ResizeObserver(medir)

      const lugarDaPlanta = planta.current
      limpar = () => {
        lugarDaPlanta?.replaceChildren()
        cancelAnimationFrame(quadro)
        observador.disconnect()
        controles.dispose()
        maquete.descartar()
        renderer.dispose()
        renderer.forceContextLoss()
        renderer.domElement.remove()
        motor.current = null
      }

      await texturas
      if (cancelado) return

      // the humanized plan is drawn once; its pictures serve the page and the download
      const trechos = linhasDaPlanta(maquete.planta, LINHAS_DA_PLANTA)
      const linhas = fotografarDeCima(maquete, renderer, trechos, LARGURA_DA_PLANTA)
      rotular(linhas, maquete.planta, dados, nomes)
      // the whole land in one thin strip, to show where each row is
      const inteiro = [terrenoInteiro(maquete.planta)]
      const [mapa] = fotografarDeCima(maquete, renderer, inteiro, LARGURA_DA_PLANTA)
      const desenhos = montarPartes(mapa, linhas, maquete.planta, LARGURA_DA_PLANTA, {
        ...cabecalhos,
        conteudo: (trecho) => cabecalhos.conteudo(maquete.planta, trecho)
      })
      // on a tall screen the rows are dragged sideways, while the map stays put
      desenhos[0].className = 'sticky left-0 w-full portrait:w-1/3'
      for (const desenho of desenhos.slice(1)) desenho.className = 'w-full'
      planta.current?.replaceChildren(...desenhos)
      maquete.telhados(true)
      renderer.setPixelRatio(proporcao)

      dentroDe.appendChild(renderer.domElement)
      controles.addEventListener('change', pedir)
      observador.observe(dentroDe)
      medir()

      motor.current = {
        ir,
        linhas: () => desenhos,
        telhados: (visiveis) => {
          telhadosVisiveis = visiveis
          maquete.telhados(visiveis)
          pedir()
        },
        fotografar: (pedidos) => {
          const posicao = camera.position.clone()
          const mira = controles.target.clone()
          const aspecto = camera.aspect
          renderer.setPixelRatio(1)
          const fotos = pedidos.map((pedido) => {
            renderer.setSize(pedido.largura, pedido.altura, false)
            camera.aspect = pedido.largura / pedido.altura
            maquete.telhados(!pedido.porDentro)
            const alvo = enquadrar(maquete, camera, pedido.vista)
            preparar(maquete, camera, alvo)
            renderer.shadowMap.needsUpdate = true
            renderer.render(maquete.cena, camera)
            // copied at once: the drawing buffer is not kept between frames
            const foto = document.createElement('canvas')
            foto.width = pedido.largura
            foto.height = pedido.altura
            foto.getContext('2d')!.drawImage(renderer.domElement, 0, 0)
            return foto
          })
          maquete.telhados(telhadosVisiveis)
          sombraFeita = ''
          renderer.setPixelRatio(proporcao)
          if (dentroDe.clientWidth) renderer.setSize(dentroDe.clientWidth, dentroDe.clientHeight, false)
          camera.aspect = aspecto
          camera.position.copy(posicao)
          controles.target.copy(mira)
          controles.update()
          pedir()
          return fotos
        }
      }
      setEstado('pronta')
    }

    montar(alvoDoDesenho).catch((erro) => {
      console.error(erro)
      if (!cancelado) setEstado('falhou')
    })

    return () => {
      cancelado = true
      limpar()
    }
  }, [dados, nomes, cabecalhos])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div
        role="img"
        aria-label={rotulo}
        data-estado={estado}
        data-modo={modo}
        data-lotes={dados.lotes}
        className="relative min-h-0 flex-1 overflow-hidden rounded-md bg-muted"
      >
        {/* kept in place under the plan, so it always has a size to draw in */}
        <div ref={caixa} className={cn('absolute inset-0', modo !== '3d' && 'invisible')} />
        <div className={cn('absolute inset-0 overflow-auto bg-white', modo !== 'planta' && 'hidden')}>
          {/* wider than a tall screen, to be dragged sideways */}
          <div
            ref={planta}
            data-testid="planta2d"
            className="flex w-full flex-col items-start gap-1 portrait:w-[300%] [&>canvas]:h-auto"
          />
        </div>
        {estado !== 'pronta' && (
          <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-muted-foreground">
            {t(estado === 'montando' ? 'loading' : 'noWebGL')}
          </p>
        )}
      </div>
      {estado === 'pronta' && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" className="flex rounded-md border border-border p-0.5">
            {(['planta', '3d'] as const).map((opcao) => (
              <button
                key={opcao}
                type="button"
                aria-pressed={modo === opcao}
                onClick={() => mudarModo(opcao)}
                className={cn(botao, modo === opcao ? ligado : desligado)}
              >
                {t(opcao === 'planta' ? 'plan' : 'model')}
              </button>
            ))}
          </div>
          {modo === '3d' && (
            <>
              <div role="group" className="flex flex-wrap rounded-md border border-border p-0.5">
                {VISTAS.map((opcao) => (
                  <button
                    key={opcao}
                    type="button"
                    aria-pressed={vista === opcao}
                    onClick={() => {
                      setVista(opcao)
                      motor.current?.ir(opcao)
                    }}
                    className={cn(botao, vista === opcao ? ligado : desligado)}
                  >
                    {t(`views.${opcao}`)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-pressed={porDentro}
                onClick={() => {
                  setPorDentro(!porDentro)
                  motor.current?.telhados(porDentro)
                }}
                className={cn(botao, 'border border-border', porDentro ? ligado : desligado)}
              >
                {t('inside')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

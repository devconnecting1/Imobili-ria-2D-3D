'use client'

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import type { Loteamento } from '@/lib/loteamento/linear'
import type { NomeDaVista } from '@blueprint3d/three/loteamento/vistas'

export interface PedidoDeFoto {
  vista: NomeDaVista
  porDentro: boolean
  largura: number
  altura: number
}

export interface MaqueteHandle {
  /** One picture for each request, or null while the 3D is not ready */
  fotografar: (pedidos: PedidoDeFoto[]) => HTMLCanvasElement[] | null
}

interface Motor {
  ir: (vista: NomeDaVista) => void
  telhados: (visiveis: boolean) => void
  fotografar: MaqueteHandle['fotografar']
}

const VISTAS: NomeDaVista[] = ['geral', 'entrada', 'lazer', 'lotes', 'praca']

const botao = 'whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors'
const ligado = 'bg-primary text-primary-foreground'
const desligado = 'text-muted-foreground hover:bg-accent'

/**
 * The development in 3D, to scale, with houses on some lots: dragging turns it
 * and pinching or scrolling gets closer
 */
export function Maquete({
  dados,
  rotulo,
  ref
}: {
  dados: Loteamento
  rotulo: string
  ref?: Ref<MaqueteHandle>
}) {
  const t = useTranslations('Loteamento')
  const caixa = useRef<HTMLDivElement>(null)
  const motor = useRef<Motor | null>(null)
  const [estado, setEstado] = useState<'montando' | 'pronta' | 'falhou'>('montando')
  const [vista, setVista] = useState<NomeDaVista>('geral')
  const [porDentro, setPorDentro] = useState(false)

  useImperativeHandle(
    ref,
    () => ({ fotografar: (pedidos) => motor.current?.fotografar(pedidos) ?? null }),
    []
  )

  useEffect(() => {
    const alvoDoDesenho = caixa.current
    if (!alvoDoDesenho) return
    let cancelado = false
    let limpar = () => {}
    setEstado('montando')
    setVista('geral')
    setPorDentro(false)

    async function montar(dentroDe: HTMLDivElement) {
      const [THREE, { OrbitControls }, { montarMaquete }, { enquadrar, preparar }] = await Promise.all([
        import('three'),
        import('three/examples/jsm/controls/OrbitControls.js'),
        import('@blueprint3d/three/loteamento/cena'),
        import('@blueprint3d/three/loteamento/vistas')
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

      limpar = () => {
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

      dentroDe.appendChild(renderer.domElement)
      controles.addEventListener('change', pedir)
      observador.observe(dentroDe)
      medir()

      motor.current = {
        ir,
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
  }, [dados])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div
        role="img"
        aria-label={rotulo}
        data-testid="maquete3d"
        data-estado={estado}
        className="relative min-h-0 flex-1 overflow-hidden rounded-md bg-muted"
      >
        <div ref={caixa} className="absolute inset-0" />
        {estado !== 'pronta' && (
          <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-muted-foreground">
            {t(estado === 'montando' ? 'loading' : 'noWebGL')}
          </p>
        )}
      </div>
      {estado === 'pronta' && (
        <div className="flex flex-wrap items-center justify-between gap-2">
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
        </div>
      )}
    </div>
  )
}

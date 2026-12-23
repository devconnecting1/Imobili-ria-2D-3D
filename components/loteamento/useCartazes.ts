'use client'

import { useEffect, useState, type RefObject } from 'react'
import type { Loteamento } from '@/lib/loteamento/linear'
import { plantaDoCartaz, quadroDoCartaz } from '@/lib/loteamento/cartaz'
import { comporCartaz, type CartazPronto, type TextosDoCartaz } from './cartaz'
import { desenho } from './imagem'

export type Estado = 'montando' | 'pronta' | 'falhou'

export interface Folha {
  estado: Estado
  canvas: HTMLCanvasElement | null
  /** draws again what the preview mark must not cover */
  porCima?: (ctx: CanvasRenderingContext2D) => void
}

const MONTANDO: Folha = { estado: 'montando', canvas: null }

/** What was drawn last and from what, so an older sheet never shows for newer data */
interface Feita {
  dados: Loteamento
  textos: TextosDoCartaz
  folha: Folha
}

function atual(feita: Feita | null, dados: Loteamento | null, textos: TextosDoCartaz | null): Folha {
  return feita && feita.dados === dados && feita.textos === textos ? feita.folha : MONTANDO
}

/** A finished sheet, sized to its place on the page */
function pronta({ canvas, porCima }: CartazPronto): Folha {
  canvas.className = 'mx-auto block h-auto w-full max-w-[960px]'
  return { estado: 'pronta', canvas, porCima }
}

/** The line drawing as a sheet, from the SVG kept (hidden) in the page */
export function useFolhaEmLinhas(
  dados: Loteamento | null,
  textos: TextosDoCartaz | null,
  caixa: RefObject<HTMLDivElement | null>
): Folha {
  const [feita, setFeita] = useState<Feita | null>(null)

  useEffect(() => {
    const svg = caixa.current?.querySelector('svg')
    if (!dados || !textos || !svg) return
    let cancelado = false
    const guardar = (folha: Folha) => {
      if (!cancelado) setFeita({ dados, textos, folha })
    }
    const planta = plantaDoCartaz(dados)
    const quadro = quadroDoCartaz(planta)
    desenho(svg, quadro.largura)
      .then((base) => guardar(pronta(comporCartaz(base, planta, quadro, dados, textos, 'linhas'))))
      .catch((erro) => {
        console.error(erro)
        guardar({ estado: 'falhou', canvas: null })
      })
    return () => {
      cancelado = true
    }
  }, [dados, textos, caixa])

  return atual(feita, dados, textos)
}

/** The humanized sheet: the plan is built with the app's models and seen from above */
export function useFolhaHumanizada(dados: Loteamento | null, textos: TextosDoCartaz | null): Folha {
  const [feita, setFeita] = useState<Feita | null>(null)

  useEffect(() => {
    if (!dados || !textos) return
    let cancelado = false

    async function montar(dados: Loteamento, textos: TextosDoCartaz) {
      const [THREE, { montarCartaz, fotografarCartaz }] = await Promise.all([
        import('three'),
        import('@blueprint3d/three/loteamento/cartaz')
      ])
      if (cancelado) return

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
      try {
        renderer.shadowMap.enabled = true
        renderer.shadowMap.autoUpdate = false
        renderer.shadowMap.type = THREE.PCFShadowMap
        renderer.toneMapping = THREE.NeutralToneMapping

        const carregando = new THREE.LoadingManager()
        const texturas = new Promise<void>((pronto) => {
          carregando.onLoad = () => pronto()
        })
        const carregador = new THREE.TextureLoader(carregando)
        const planta = plantaDoCartaz(dados)
        const quadro = quadroDoCartaz(planta)
        const cartaz = montarCartaz(
          planta,
          {
            carregarTextura: (url) => carregador.load(url),
            criarCanvas: (largura, altura) => {
              const tela = document.createElement('canvas')
              tela.width = largura
              tela.height = altura
              return tela
            }
          },
          quadro
        )
        const sombra = window.matchMedia('(pointer: coarse)').matches ? 2048 : 4096
        cartaz.sol.shadow.mapSize.setScalar(Math.min(sombra, renderer.capabilities.maxTextureSize))
        try {
          await texturas
          if (cancelado) return
          const base = fotografarCartaz(cartaz, renderer, planta, quadro)
          const folha = pronta(comporCartaz(base, planta, quadro, dados, textos, 'humanizada'))
          setFeita({ dados, textos, folha })
        } finally {
          cartaz.descartar()
        }
      } finally {
        renderer.dispose()
        renderer.forceContextLoss()
      }
    }

    montar(dados, textos).catch((erro) => {
      console.error(erro)
      if (!cancelado) setFeita({ dados, textos, folha: { estado: 'falhou', canvas: null } })
    })
    return () => {
      cancelado = true
    }
  }, [dados, textos])

  return atual(feita, dados, textos)
}

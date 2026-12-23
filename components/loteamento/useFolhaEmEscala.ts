'use client'

import { useEffect, useState } from 'react'
import type { Loteamento } from '@/lib/loteamento/linear'
import { plantaEmEscala, type PlantaEscala } from '@/lib/loteamento/escala'
import type { Estilo } from './cartaz'
import { comporFolha, marcarLotes, medidasDaFolha, type Fundo, type TextosEmEscala } from './folhaEmEscala'
import { salvar } from './imagem'
import { lapisDeCanvas, lapisDePdf } from './lapis'
import { comMarca } from './marca'
import type { CartazPronto } from './cartaz'
import type { Folha } from './useCartazes'

/** Pixels per millimetre of the page: on screen, in the PNG and in the PDF */
const NA_TELA = 4
const NA_IMAGEM = 6
const NO_PDF = 8
/** The most pixels a canvas holds on phones */
const MAIOR_CANVAS = 16_000_000
/** Height of one stretch photographed at a time, in pixels */
const TRECHO = 1600

/** The humanized land photographed stretch by stretch, ready to lay on the page */
async function fotografarFundo(planta: PlantaEscala, pxPorMm: number): Promise<Fundo> {
  const [THREE, { montarEmEscala, fotografarTrecho }] = await Promise.all([
    import('three'),
    import('@blueprint3d/three/loteamento/escala')
  ])
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  try {
    renderer.shadowMap.enabled = true
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.setPixelRatio(1)

    const carregando = new THREE.LoadingManager()
    const texturas = new Promise<void>((pronto) => {
      carregando.onLoad = () => pronto()
    })
    const carregador = new THREE.TextureLoader(carregando)
    const maquete = montarEmEscala(planta, {
      carregarTextura: (url) => carregador.load(url),
      criarCanvas: (largura, altura) => {
        const tela = document.createElement('canvas')
        tela.width = largura
        tela.height = altura
        return tela
      }
    })
    const sombra = window.matchMedia('(pointer: coarse)').matches ? 1024 : 2048
    maquete.sol.shadow.mapSize.setScalar(Math.min(sombra, renderer.capabilities.maxTextureSize))
    try {
      await texturas
      const m = medidasDaFolha(planta)
      const largura = Math.round(m.largura * pxPorMm)
      // the whole page, so the sand around has no seam
      const paraFora = m.x(0) / m.mm
      const [x0, x1] = [-paraFora, planta.largura + paraFora]
      const total = Math.ceil(m.altura * pxPorMm)
      const pedacos: Fundo['pedacos'] = []
      for (let de = 0; de < total; de += TRECHO) {
        const px = Math.min(TRECHO, total - de)
        const y = de / pxPorMm
        const h = px / pxPorMm
        const z1 = planta.perto + (m.y(planta.perto) - y) / m.mm
        const canvas = fotografarTrecho(maquete, renderer, planta, { x0, x1, z0: z1 - h / m.mm, z1 }, largura, px)
        pedacos.push({ canvas, x: 0, y, w: m.largura, h })
        // let the page breathe between stretches
        await new Promise((pronto) => setTimeout(pronto, 0))
      }
      // the sand around takes the tone of the sand in the first picture
      const canto = pedacos[0].canvas.getContext('2d')!.getImageData(2, 2, 1, 1).data
      const cor = `#${[0, 1, 2].map((i) => canto[i].toString(16).padStart(2, '0')).join('')}`
      return { cor, pedacos }
    } finally {
      maquete.descartar()
    }
  } finally {
    renderer.dispose()
    renderer.forceContextLoss()
  }
}

async function desenharNoCanvas(
  planta: PlantaEscala,
  dados: Loteamento,
  textos: TextosEmEscala,
  estilo: Estilo,
  pxPorMm: number
): Promise<CartazPronto> {
  const m = medidasDaFolha(planta)
  const k = Math.min(pxPorMm, Math.sqrt(MAIOR_CANVAS / (m.largura * m.altura)))
  const fundo = estilo === 'humanizada' ? await fotografarFundo(planta, k) : undefined
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(m.largura * k)
  canvas.height = Math.round(m.altura * k)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no 2d canvas')
  comporFolha(lapisDeCanvas(ctx, k), planta, dados, textos, estilo, fundo)
  // the lots are written again over the preview mark, which would blur their measures
  const porCima = (tela: CanvasRenderingContext2D) => marcarLotes(lapisDeCanvas(tela, k), planta, m, textos, estilo)
  return { canvas, porCima }
}

/** The sheet as a PNG file, with the preview mark when one is given */
export async function salvarImagemEmEscala(
  dados: Loteamento,
  textos: TextosEmEscala,
  estilo: Estilo,
  nome: string,
  marca: string | null
): Promise<void> {
  const { canvas, porCima } = await desenharNoCanvas(plantaEmEscala(dados), dados, textos, estilo, NA_IMAGEM)
  await salvar(marca ? comMarca(canvas, marca, porCima) : canvas, nome)
}

/**
 * The sheet as one long, narrow PDF page. Without the mark its letters and lines
 * are drawn by the PDF itself and stay sharp at any zoom; with the mark the page
 * is one picture, so the mark cannot be lifted off the drawing.
 */
export async function salvarPdfEmEscala(
  dados: Loteamento,
  textos: TextosEmEscala,
  estilo: Estilo,
  nome: string,
  marca: string | null
): Promise<void> {
  const planta = plantaEmEscala(dados)
  const m = medidasDaFolha(planta)
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [m.largura, m.altura], compress: true })
  if (marca) {
    const { canvas, porCima } = await desenharNoCanvas(planta, dados, textos, estilo, NO_PDF)
    const folha = comMarca(canvas, marca, porCima)
    doc.addImage(folha.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, m.largura, m.altura)
  } else {
    const fundo = estilo === 'humanizada' ? await fotografarFundo(planta, NO_PDF) : undefined
    comporFolha(lapisDePdf(doc), planta, dados, textos, estilo, fundo)
  }
  doc.save(nome)
}

interface Feita {
  dados: Loteamento
  textos: TextosEmEscala
  folha: Folha
}

/** The sheet to scale as it shows on screen */
export function useFolhaEmEscala(dados: Loteamento | null, textos: TextosEmEscala | null, estilo: Estilo): Folha {
  const [feita, setFeita] = useState<Feita | null>(null)

  useEffect(() => {
    if (!dados || !textos) return
    let cancelado = false
    desenharNoCanvas(plantaEmEscala(dados), dados, textos, estilo, NA_TELA)
      .then(({ canvas, porCima }) => {
        canvas.className = 'mx-auto block h-auto w-full max-w-[720px]'
        if (!cancelado) setFeita({ dados, textos, folha: { estado: 'pronta', canvas, porCima } })
      })
      .catch((erro) => {
        console.error(erro)
        if (!cancelado) setFeita({ dados, textos, folha: { estado: 'falhou', canvas: null } })
      })
    return () => {
      cancelado = true
    }
  }, [dados, textos, estilo])

  return feita && feita.dados === dados && feita.textos === textos ? feita.folha : { estado: 'montando', canvas: null }
}

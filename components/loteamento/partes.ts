/**
 * The humanized plan is too long for one picture, so it goes in rows. Each row
 * gets a heading that says which part it is and what is in it, and a small map of
 * the whole land comes first to show where the parts are.
 */
import { terrenoInteiro, type Planta3D, type Trecho } from '@/lib/loteamento/metros'
import { MARGEM_DA_PLANTA, type LinhaDaPlanta } from '@blueprint3d/three/loteamento/planta'

export interface TextosDasPartes {
  mapa: string
  /** "Part 2 of 3" */
  parte: (numero: number, total: number) => string
  /** what a row shows, as a short sentence */
  conteudo: (trecho: Trecho) => string
}

const FONTE = 'system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif'
const VERDE = '#15372e'
/** Sizes in pixels of the full picture, large enough to read on a phone */
const CABECALHO = 116
const CORPO = 54
const RAIO = 38

function tela(largura: number, altura: number) {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no 2d canvas')
  ctx.textBaseline = 'middle'
  return { canvas, ctx }
}

/** The number of a part in a filled circle */
function bola(ctx: CanvasRenderingContext2D, numero: number, x: number, y: number, raio: number) {
  ctx.beginPath()
  ctx.arc(x, y, raio, 0, Math.PI * 2)
  ctx.fillStyle = VERDE
  ctx.fill()
  ctx.lineWidth = raio / 7
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.font = `700 ${Math.round(raio * 1.25)}px ${FONTE}`
  ctx.fillText(String(numero), x, y + raio * 0.06)
}

export function montarPartes(
  mapa: LinhaDaPlanta,
  linhas: LinhaDaPlanta[],
  planta: Planta3D,
  largura: number,
  textos: TextosDasPartes
): HTMLCanvasElement[] {
  const inteiro = terrenoInteiro(planta)
  const porMetro = mapa.canvas.width / (mapa.z1 - mapa.z0)

  const primeiro = tela(largura, CABECALHO + mapa.canvas.height)
  primeiro.ctx.fillStyle = VERDE
  primeiro.ctx.font = `700 ${CORPO}px ${FONTE}`
  primeiro.ctx.fillText(textos.mapa, 0, CABECALHO / 2 + 8, largura)
  primeiro.ctx.drawImage(mapa.canvas, 0, CABECALHO)
  linhas.forEach(({ z0, z1 }, i) => {
    const x0 = (Math.max(z0, inteiro.z0) - mapa.z0) * porMetro
    const x1 = (Math.min(z1, inteiro.z1) - mapa.z0) * porMetro
    const { ctx } = primeiro
    ctx.lineWidth = 12
    ctx.strokeStyle = '#ffffff'
    ctx.strokeRect(x0 + 6, CABECALHO + 6, x1 - x0 - 12, mapa.canvas.height - 12)
    ctx.lineWidth = 6
    ctx.strokeStyle = VERDE
    ctx.strokeRect(x0 + 6, CABECALHO + 6, x1 - x0 - 12, mapa.canvas.height - 12)
    // below the middle, where the lots are, clear of the street
    const atravessado = planta.largura + MARGEM_DA_PLANTA * 2
    const u = (planta.faixaLotes.x0 + planta.faixaLotes.x1) / 2
    const y = CABECALHO + ((u + MARGEM_DA_PLANTA) / atravessado) * mapa.canvas.height
    bola(ctx, i + 1, (x0 + x1) / 2, y, Math.min(RAIO * 1.3, mapa.canvas.height / 3))
  })

  const partes = linhas.map((linha, i) => {
    const { canvas, ctx } = tela(largura, CABECALHO + linha.canvas.height)
    const meio = CABECALHO / 2 + 8
    bola(ctx, i + 1, RAIO + 4, meio, RAIO)
    ctx.textAlign = 'left'
    ctx.fillStyle = VERDE
    const titulo = `${textos.parte(i + 1, linhas.length)}: `
    let x = RAIO * 2 + 28
    ctx.font = `700 ${CORPO}px ${FONTE}`
    ctx.fillText(titulo, x, meio)
    x += ctx.measureText(titulo).width
    ctx.font = `400 ${CORPO}px ${FONTE}`
    ctx.fillText(textos.conteudo(linha), x, meio, largura - x)
    ctx.drawImage(linha.canvas, 0, CABECALHO)
    return canvas
  })
  return [primeiro.canvas, ...partes]
}

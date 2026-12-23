/**
 * The picture to send: the line drawing on top and, below it, the humanized plan
 * or the 3D, composed in the browser from what the page itself draws.
 */
import { LARGURA_DA_PLANTA, type PedidoDeFoto } from './Maquete'

export const LARGURA_DA_IMAGEM = 1680
const MARGEM = 24
const ENTRE = 16
const ENTRE_LINHAS = 6
const TITULO = 30
const FONTE = 'system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif'

const INTEIRA = LARGURA_DA_IMAGEM - MARGEM * 2
const METADE = (INTEIRA - ENTRE) / 2

/** The 3D shots, in order: the overview and four close-ups */
export const FOTOS: PedidoDeFoto[] = [
  { vista: 'geral', porDentro: false, largura: INTEIRA, altura: Math.round((INTEIRA * 9) / 16) },
  { vista: 'entrada', porDentro: false, largura: METADE, altura: Math.round((METADE * 9) / 16) },
  { vista: 'lazer', porDentro: false, largura: METADE, altura: Math.round((METADE * 9) / 16) },
  { vista: 'lotes', porDentro: true, largura: METADE, altura: Math.round((METADE * 9) / 16) },
  { vista: 'praca', porDentro: false, largura: METADE, altura: Math.round((METADE * 9) / 16) }
]

/** An SVG of the page as a picture of the given width */
async function desenho(svg: SVGSVGElement, largura: number): Promise<HTMLCanvasElement> {
  const caixa = svg.viewBox.baseVal
  const altura = Math.round((largura * caixa.height) / caixa.width)
  const copia = svg.cloneNode(true) as SVGSVGElement
  copia.setAttribute('width', String(largura))
  copia.setAttribute('height', String(altura))
  copia.removeAttribute('style')
  const endereco = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(copia)], { type: 'image/svg+xml;charset=utf-8' })
  )
  try {
    const imagem = new Image()
    imagem.src = endereco
    await imagem.decode()
    const tela = document.createElement('canvas')
    tela.width = largura
    tela.height = altura
    const contexto = tela.getContext('2d')
    if (!contexto) throw new Error('no 2d canvas')
    contexto.drawImage(imagem, 0, 0, largura, altura)
    return tela
  } finally {
    URL.revokeObjectURL(endereco)
  }
}

export interface Conteudo {
  nome: string
  local: string
  nota: string
  antes?: { rotulo: string; svg: SVGSVGElement }
  depois?:
    | { tipo: 'planta'; rotulo: string; linhas: HTMLCanvasElement[] }
    /** the pictures of FOTOS, with the name of each close-up */
    | { tipo: '3d'; rotulo: string; fotos: HTMLCanvasElement[]; legendas: string[] }
}

export async function montarImagem({ nome, local, nota, antes, depois }: Conteudo): Promise<Blob> {
  // the plan is drawn wider, so that its houses can be made out
  const inteira = depois?.tipo === 'planta' ? LARGURA_DA_PLANTA : INTEIRA
  const planta = antes ? await desenho(antes.svg, inteira) : null
  const linhas = depois?.tipo === 'planta' ? depois.linhas : []
  const [geral, ...detalhes] = depois?.tipo === '3d' ? depois.fotos : []

  let altura = MARGEM + 76
  if (planta) altura += TITULO + planta.height + ENTRE
  if (linhas.length) altura += TITULO + linhas.reduce((soma, l) => soma + l.height + ENTRE_LINHAS, 0) + ENTRE
  if (geral) {
    altura += TITULO + geral.height + ENTRE
    for (let i = 0; i < detalhes.length; i += 2) altura += detalhes[i].height + ENTRE
  }
  altura += 40

  const tela = document.createElement('canvas')
  tela.width = inteira + MARGEM * 2
  tela.height = altura
  const ctx = tela.getContext('2d')
  if (!ctx) throw new Error('no 2d canvas')
  ctx.fillStyle = '#fafafa'
  ctx.fillRect(0, 0, tela.width, tela.height)

  const escrever = (texto: string, x: number, y: number, corpo: number, cor: string, peso = 400) => {
    ctx.fillStyle = cor
    ctx.font = `${peso} ${corpo}px ${FONTE}`
    ctx.fillText(texto, x, y, inteira)
  }
  ctx.textBaseline = 'alphabetic'
  escrever(nome, MARGEM, MARGEM + 34, 36, '#15372e', 700)
  escrever(local, MARGEM, MARGEM + 62, 20, '#555555')

  let y = MARGEM + 76
  if (antes && planta) {
    escrever(antes.rotulo, MARGEM, y + 22, 22, '#1f1f1f', 700)
    y += TITULO
    ctx.drawImage(planta, MARGEM, y)
    ctx.strokeStyle = '#d4d4d4'
    ctx.strokeRect(MARGEM, y, planta.width, planta.height)
    y += planta.height + ENTRE
  }
  if (depois) {
    escrever(depois.rotulo, MARGEM, y + 22, 22, '#1f1f1f', 700)
    y += TITULO
  }
  for (const linha of linhas) {
    ctx.drawImage(linha, MARGEM, y)
    y += linha.height + ENTRE_LINHAS
  }
  if (depois?.tipo === '3d' && geral) {
    ctx.drawImage(geral, MARGEM, y)
    y += geral.height + ENTRE
    detalhes.forEach((foto, i) => {
      const x = MARGEM + (i % 2) * (METADE + ENTRE)
      ctx.drawImage(foto, x, y)
      const legenda = depois.legendas[i]
      ctx.font = `600 18px ${FONTE}`
      const largura = ctx.measureText(legenda).width + 24
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
      ctx.fillRect(x + 12, y + 12, largura, 32)
      ctx.fillStyle = '#15372e'
      ctx.fillText(legenda, x + 24, y + 34)
      if (i % 2 === 1 || i === detalhes.length - 1) y += foto.height + ENTRE
    })
  }
  if (linhas.length) y += ENTRE
  escrever(nota, MARGEM, y + 20, 18, '#666666')

  return await new Promise<Blob>((pronto, falhou) => {
    tela.toBlob((png) => (png ? pronto(png) : falhou(new Error('no picture'))), 'image/png')
  })
}

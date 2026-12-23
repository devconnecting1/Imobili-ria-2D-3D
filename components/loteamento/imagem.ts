/**
 * Pictures to download, put together in the browser from what the page itself
 * draws: a sheet as it is, or the shots of the 3D with their names.
 */
import type { PedidoDeFoto } from './Maquete'

const LARGURA_DA_IMAGEM = 1680
const MARGEM = 24
const ENTRE = 16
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
export async function desenho(svg: SVGSVGElement, largura: number): Promise<HTMLCanvasElement> {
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

/** Saves a canvas as a PNG file */
export async function salvar(canvas: HTMLCanvasElement, nome: string): Promise<void> {
  const png = await new Promise<Blob>((pronto, falhou) => {
    canvas.toBlob((blob) => (blob ? pronto(blob) : falhou(new Error('no picture'))), 'image/png')
  })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(png)
  link.download = nome
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

/** Saves a sheet as a PDF of one A4 page, with the whole of it on the page */
export async function salvarPdf(canvas: HTMLCanvasElement, nome: string): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  const largura = doc.internal.pageSize.getWidth()
  const altura = doc.internal.pageSize.getHeight()
  const escala = Math.min(largura / canvas.width, altura / canvas.height)
  const w = canvas.width * escala
  const h = canvas.height * escala
  doc.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', (largura - w) / 2, (altura - h) / 2, w, h)
  doc.save(nome)
}

export interface Conteudo {
  nome: string
  local: string
  rotulo: string
  nota: string
  /** the pictures of FOTOS, with the name of each close-up */
  fotos: HTMLCanvasElement[]
  legendas: string[]
}

/** The shots of the 3D in one picture: the overview, then the close-ups in pairs */
export function montarImagem({ nome, local, rotulo, nota, fotos, legendas }: Conteudo): HTMLCanvasElement {
  const [geral, ...detalhes] = fotos
  let altura = MARGEM + 76 + TITULO + geral.height + ENTRE
  for (let i = 0; i < detalhes.length; i += 2) altura += detalhes[i].height + ENTRE
  altura += 40

  const tela = document.createElement('canvas')
  tela.width = LARGURA_DA_IMAGEM
  tela.height = altura
  const ctx = tela.getContext('2d')
  if (!ctx) throw new Error('no 2d canvas')
  ctx.fillStyle = '#fafafa'
  ctx.fillRect(0, 0, tela.width, tela.height)

  const escrever = (texto: string, x: number, y: number, corpo: number, cor: string, peso = 400) => {
    ctx.fillStyle = cor
    ctx.font = `${peso} ${corpo}px ${FONTE}`
    ctx.fillText(texto, x, y, INTEIRA)
  }
  ctx.textBaseline = 'alphabetic'
  escrever(nome, MARGEM, MARGEM + 34, 36, '#15372e', 700)
  escrever(local, MARGEM, MARGEM + 62, 20, '#555555')

  let y = MARGEM + 76
  escrever(rotulo, MARGEM, y + 22, 22, '#1f1f1f', 700)
  y += TITULO
  ctx.drawImage(geral, MARGEM, y)
  y += geral.height + ENTRE
  detalhes.forEach((foto, i) => {
    const x = MARGEM + (i % 2) * (METADE + ENTRE)
    ctx.drawImage(foto, x, y)
    const legenda = legendas[i]
    ctx.font = `600 18px ${FONTE}`
    const largura = ctx.measureText(legenda).width + 24
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
    ctx.fillRect(x + 12, y + 12, largura, 32)
    ctx.fillStyle = '#15372e'
    ctx.fillText(legenda, x + 24, y + 34)
    if (i % 2 === 1 || i === detalhes.length - 1) y += foto.height + ENTRE
  })
  escrever(nota, MARGEM, y + 20, 18, '#666666')
  return tela
}

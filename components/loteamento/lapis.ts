/**
 * One way to draw for the two places a sheet ends up: a canvas (screen and PNG)
 * and a PDF page, where shapes and letters stay sharp at any zoom. Everything is
 * in millimetres of the page.
 */
import type { jsPDF } from 'jspdf'
import type { Ponto } from '@/lib/loteamento/escala'

export interface Traco {
  fill?: string
  stroke?: string
  espessura?: number
  tracejado?: number[]
}

export interface Letra {
  tamanho: number
  cor: string
  negrito?: boolean
  italico?: boolean
  serifa?: boolean
  alinhar?: 'esquerda' | 'centro' | 'direita'
  /** wider text is squeezed into this */
  maximo?: number
  /** a border around the letters, so they read over the plan */
  halo?: string
  /** written from bottom to top */
  emPe?: boolean
}

export interface Lapis {
  retangulo(x: number, y: number, w: number, h: number, traco: Traco, raio?: number): void
  circulo(x: number, y: number, r: number, traco: Traco): void
  caminho(pontos: Ponto[], traco: Traco, fechar?: boolean): void
  medir(texto: string, letra: Letra): number
  /** y is the middle of the letters */
  texto(texto: string, x: number, y: number, letra: Letra): void
  imagem(origem: HTMLCanvasElement, x: number, y: number, w: number, h: number): void
}

const SEM_SERIFA = 'Helvetica, Arial, "Liberation Sans", sans-serif'
const COM_SERIFA = '"Times New Roman", Georgia, "Liberation Serif", serif'
/** From the middle of a line of letters down to where they stand */
const MEIO = 0.35

/** How far left of its anchor a text of this width starts */
const recuo = (alinhar: Letra['alinhar'], largura: number) =>
  alinhar === 'direita' ? largura : alinhar === 'centro' ? largura / 2 : 0

export function lapisDeCanvas(ctx: CanvasRenderingContext2D, pxPorMm: number): Lapis {
  const k = pxPorMm
  const fonte = (letra: Letra) =>
    `${letra.italico ? 'italic ' : ''}${letra.negrito ? 700 : 400} ${letra.tamanho * k}px ${letra.serifa ? COM_SERIFA : SEM_SERIFA}`

  function pintar(traco: Traco) {
    if (traco.fill) {
      ctx.fillStyle = traco.fill
      ctx.fill()
    }
    if (traco.stroke) {
      ctx.strokeStyle = traco.stroke
      ctx.lineWidth = (traco.espessura ?? 0.2) * k
      ctx.setLineDash((traco.tracejado ?? []).map((v) => v * k))
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.stroke()
      ctx.setLineDash([])
    }
  }

  return {
    retangulo(x, y, w, h, traco, raio = 0) {
      ctx.beginPath()
      if (raio) ctx.roundRect(x * k, y * k, w * k, h * k, raio * k)
      else ctx.rect(x * k, y * k, w * k, h * k)
      pintar(traco)
    },
    circulo(x, y, r, traco) {
      ctx.beginPath()
      ctx.arc(x * k, y * k, r * k, 0, Math.PI * 2)
      pintar(traco)
    },
    caminho(pontos, traco, fechar = false) {
      ctx.beginPath()
      pontos.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)))
      if (fechar) ctx.closePath()
      pintar(traco)
    },
    medir(texto, letra) {
      ctx.font = fonte(letra)
      return ctx.measureText(texto).width / k
    },
    texto(texto, x, y, letra) {
      ctx.save()
      ctx.font = fonte(letra)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      const inteiro = ctx.measureText(texto).width / k
      const largura = Math.min(inteiro, letra.maximo ?? inteiro)
      ctx.translate(x * k, y * k)
      if (letra.emPe) ctx.rotate(-Math.PI / 2)
      const de = -recuo(letra.alinhar, largura) * k
      const base = letra.tamanho * MEIO * k
      if (letra.halo) {
        ctx.strokeStyle = letra.halo
        ctx.lineWidth = letra.tamanho * 0.28 * k
        ctx.lineJoin = 'round'
        ctx.strokeText(texto, de, base, largura * k)
      }
      ctx.fillStyle = letra.cor
      ctx.fillText(texto, de, base, largura * k)
      ctx.restore()
    },
    imagem(origem, x, y, w, h) {
      ctx.drawImage(origem, x * k, y * k, w * k, h * k)
    }
  }
}

/** The characters the PDF's own fonts can write */
const NO_PDF = /^[\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]*$/

export function lapisDePdf(doc: jsPDF): Lapis {
  const estilo = (traco: Traco) => {
    if (traco.fill) doc.setFillColor(traco.fill)
    if (traco.stroke) {
      doc.setDrawColor(traco.stroke)
      doc.setLineWidth(traco.espessura ?? 0.2)
      doc.setLineDashPattern(traco.tracejado ?? [], 0)
      doc.setLineCap('round')
      doc.setLineJoin('round')
    }
    return traco.fill && traco.stroke ? 'FD' : traco.fill ? 'F' : 'S'
  }

  /** Sets the font and answers the width, shrinking the letters to fit */
  function preparar(texto: string, letra: Letra): number {
    const peso = letra.negrito ? (letra.italico ? 'bolditalic' : 'bold') : letra.italico ? 'italic' : 'normal'
    doc.setFont(letra.serifa ? 'times' : 'helvetica', peso)
    const corpo = (letra.tamanho * 72) / 25.4
    doc.setFontSize(corpo)
    const largura = doc.getTextWidth(texto)
    if (letra.maximo === undefined || largura <= letra.maximo) return largura
    doc.setFontSize((corpo * letra.maximo) / largura)
    return letra.maximo
  }

  /** Letters the PDF has no font for go in as a picture */
  function comoFigura(texto: string, x: number, y: number, letra: Letra) {
    const k = 12
    const folga = letra.tamanho * 0.3
    const tela = document.createElement('canvas')
    const medida = lapisDeCanvas(tela.getContext('2d')!, k).medir(texto, letra)
    const largura = Math.min(medida, letra.maximo ?? medida) + folga * 2
    const altura = letra.tamanho * 1.5
    tela.width = Math.ceil(largura * k)
    tela.height = Math.ceil(altura * k)
    const lapis = lapisDeCanvas(tela.getContext('2d')!, k)
    lapis.texto(texto, folga, altura / 2, { ...letra, alinhar: 'esquerda', emPe: false })
    const atras = recuo(letra.alinhar, largura - folga * 2) + folga
    if (letra.emPe) {
      const virada = document.createElement('canvas')
      virada.width = tela.height
      virada.height = tela.width
      const ctx = virada.getContext('2d')!
      ctx.translate(0, virada.height)
      ctx.rotate(-Math.PI / 2)
      ctx.drawImage(tela, 0, 0)
      doc.addImage(virada, 'PNG', x - altura / 2, y + atras - largura, altura, largura)
    } else {
      doc.addImage(tela, 'PNG', x - atras, y - altura / 2, largura, altura)
    }
  }

  return {
    retangulo(x, y, w, h, traco, raio = 0) {
      const modo = estilo(traco)
      if (raio) doc.roundedRect(x, y, w, h, raio, raio, modo)
      else doc.rect(x, y, w, h, modo)
    },
    circulo(x, y, r, traco) {
      doc.circle(x, y, r, estilo(traco))
    },
    caminho(pontos, traco, fechar = false) {
      if (pontos.length < 2) return
      const passos = pontos.slice(1).map(([x, y], i) => [x - pontos[i][0], y - pontos[i][1]])
      doc.lines(passos, pontos[0][0], pontos[0][1], [1, 1], estilo(traco), fechar)
    },
    medir(texto, letra) {
      if (NO_PDF.test(texto)) return preparar(texto, { ...letra, maximo: undefined })
      return lapisDeCanvas(document.createElement('canvas').getContext('2d')!, 12).medir(texto, letra)
    },
    texto(texto, x, y, letra) {
      if (!NO_PDF.test(texto)) return comoFigura(texto, x, y, letra)
      const largura = preparar(texto, letra)
      const antes = recuo(letra.alinhar, largura)
      const base = letra.tamanho * MEIO
      const [px, py, angle] = letra.emPe ? [x + base, y + antes, 90] : [x - antes, y + base, 0]
      if (letra.halo) {
        doc.setDrawColor(letra.halo)
        doc.setLineWidth(letra.tamanho * 0.28)
        doc.setLineJoin('round')
        doc.text(texto, px, py, { angle, renderingMode: 'stroke' })
      }
      doc.setTextColor(letra.cor)
      doc.text(texto, px, py, { angle, renderingMode: 'fill' })
    },
    imagem(origem, x, y, w, h) {
      doc.addImage(origem.toDataURL('image/jpeg', 0.9), 'JPEG', x, y, w, h)
    }
  }
}

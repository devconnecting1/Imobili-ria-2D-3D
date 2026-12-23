/**
 * The finished sheet: a plan of `plantaDoCartaz` with the title, the lot
 * numbers, the name boxes around it and the note at the bottom. The line drawing
 * and the humanized plan go through here, so both read the same.
 */
import { areaDoLote, formatar, type Loteamento } from '@/lib/loteamento/linear'
import { numerosDoCartaz, type PlantaCartaz, type Quadro } from '@/lib/loteamento/cartaz'

export type Estilo = 'linhas' | 'humanizada'

export interface TextosDoCartaz {
  tipo: string
  area: string
  pracaAoFim: string
  praca: string[]
  rua: string
  ateGuarita: string
  estacionamento: string
  lotes: string[]
  quadras: string
  deck: string
  guarita: string[]
  comercio: string
  nota: string
  /** the four sides of a lot, its front on the street, and its area */
  lotePadrao: {
    titulo: string
    frente: string
    lado: string
    palavraFrente: string
    palavraFundo: string
    area: string
  }
}

export interface CartazPronto {
  canvas: HTMLCanvasElement
  porCima?: (ctx: CanvasRenderingContext2D) => void
}

const FONTE = 'system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif'
const SERIFA = 'Georgia, "Times New Roman", serif'
const MARGEM = 48

const CORES = {
  humanizada: {
    tipo: '#a97f1f',
    titulo: '#15402c',
    texto: '#1d2b22',
    caixa: '#17432f',
    borda: '#e9e2cc',
    letra: '#ffffff',
    fio: '#ffffff'
  },
  linhas: {
    tipo: '#202020',
    titulo: '#111111',
    texto: '#202020',
    caixa: '#ffffff',
    borda: '#202020',
    letra: '#111111',
    fio: '#202020'
  }
}

/** The name in two sizes: the kind of development small, its own name large */
export function dividirNome(nome: string): [string, string] {
  const partes = nome.match(/^(condomínio|residencial|loteamento)\s+(.+)$/i)
  return partes ? [partes[1], partes[2]] : ['', nome]
}

/** "24 mil" for round thousands, otherwise "23.500" */
export function areaEmTexto(area: number): { mil: boolean; valor: string } {
  return area >= 1000 && area % 1000 === 0
    ? { mil: true, valor: formatar(area / 1000, 0) }
    : { mil: false, valor: formatar(area, 0) }
}

export const areaDosLotes = (dados: Loteamento) => formatar(areaDoLote(dados), 0)

export function comporCartaz(
  base: HTMLCanvasElement,
  planta: PlantaCartaz,
  quadro: Quadro,
  dados: Loteamento,
  textos: TextosDoCartaz,
  estilo: Estilo
): CartazPronto {
  const canvas = document.createElement('canvas')
  canvas.width = quadro.largura
  canvas.height = quadro.altura
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no 2d canvas')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(base, 0, 0, canvas.width, canvas.height)
  // the line drawing already has its numbers
  if (estilo === 'humanizada') numerar(ctx, planta, quadro)
  titulo(ctx, planta, quadro, dados, textos, estilo)
  const porCima = anotar(ctx, planta, quadro, dados, textos, estilo)

  ctx.font = `italic 500 38px ${FONTE}`
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = CORES[estilo].titulo
  ctx.fillText(textos.nota, quadro.largura - MARGEM, quadro.altura - 36)
  return { canvas, porCima }
}

function numerar(ctx: CanvasRenderingContext2D, planta: PlantaCartaz, quadro: Quadro) {
  const faixa = (planta.lotes[0].z1 - planta.lotes[0].z0) * quadro.escala
  const corpo = Math.round(Math.min(32, Math.max(23, faixa * 0.98)))
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 ${corpo}px ${FONTE}`
  ctx.lineJoin = 'round'
  for (const { numero, x, z } of numerosDoCartaz(planta, quadro.escala, corpo)) {
    const [px, py] = quadro.ponto(x, z)
    const texto = String(numero).padStart(2, '0')
    ctx.lineWidth = 6
    ctx.strokeStyle = '#1f3d12'
    ctx.strokeText(texto, px, py)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(texto, px, py)
  }
}

function titulo(
  ctx: CanvasRenderingContext2D,
  planta: PlantaCartaz,
  quadro: Quadro,
  dados: Loteamento,
  textos: TextosDoCartaz,
  estilo: Estilo
) {
  const cores = CORES[estilo]
  const [tipo, nome] = dividirNome(dados.nome)
  const linhas: [string, string, string, number][] = []
  if (tipo) linhas.push([tipo.toUpperCase(), `800 56px ${FONTE}`, cores.tipo, 56])
  linhas.push([nome.toUpperCase(), `700 122px ${SERIFA}`, cores.titulo, 122])
  linhas.push([textos.tipo, `500 44px ${FONTE}`, cores.texto, 56])
  if (dados.local) linhas.push([dados.local, `500 44px ${FONTE}`, cores.texto, 52])
  if (textos.area) linhas.push([textos.area, `800 62px ${FONTE}`, cores.titulo, 78])

  // lines above the land may run wide; those beside it are squeezed to stay
  // clear of it. A halo keeps them readable
  const [aoLado, topoDaTerra] = quadro.ponto(-0.4, planta.comprimento)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 12
  ctx.strokeStyle = estilo === 'humanizada' ? 'rgba(250, 242, 220, 0.85)' : '#ffffff'
  let y = 24
  for (const [texto, fonte, tinta, altura] of linhas) {
    y += altura
    const largura = y <= topoDaTerra ? quadro.largura * 0.66 : aoLado - MARGEM - 24
    ctx.font = fonte
    ctx.fillStyle = tinta
    ctx.strokeText(texto, MARGEM, y, largura)
    ctx.fillText(texto, MARGEM, y, largura)
  }
}

/** Words put into lines no wider than asked, in the font already set */
function emLinhas(ctx: CanvasRenderingContext2D, texto: string, maximo: number): string[] {
  const linhas: string[] = []
  for (const palavra of texto.split(' ')) {
    const junta = linhas.length ? `${linhas[linhas.length - 1]} ${palavra}` : palavra
    if (linhas.length && ctx.measureText(junta).width <= maximo) linhas[linhas.length - 1] = junta
    else linhas.push(palavra)
  }
  return linhas
}

interface Caixa {
  linhas: string[]
  lado: 'esquerda' | 'direita'
  /** the point of the plan it names; without one the box sits at the bottom */
  alvo?: [number, number]
  /** how far below (or above, if negative) its point the box sits, in sheet heights */
  desvio?: number
  /** the enlarged lot with its measures */
  lote?: boolean
}

/** Height of the box with the enlarged lot, in pixels of the sheet */
const ALTURA_DO_LOTE = 404

/**
 * One lot drawn large, since on the sheet they are thin strips: the front on the
 * street, the two sides and the back, each with its measure.
 */
function lotePadrao(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  textos: TextosDoCartaz,
  estilo: Estilo
) {
  const cores = CORES[estilo]
  const { titulo, frente, lado, palavraFrente, palavraFundo, area } = textos.lotePadrao
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, largura, ALTURA_DO_LOTE, 22)
  ctx.fillStyle = cores.caixa
  ctx.fill()
  ctx.lineWidth = 4
  ctx.strokeStyle = cores.borda
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const escrever = (texto: string, cx: number, cy: number, corpo: number, peso: number, maximo: number) => {
    ctx.font = `${peso} ${corpo}px ${FONTE}`
    ctx.fillStyle = cores.letra
    ctx.fillText(texto, cx, cy, maximo)
  }
  const meio = x + largura / 2
  const larguraDoLote = Math.min(300, largura - 280)
  const alturaDoLote = 140
  const x0 = meio - larguraDoLote / 2
  const y0 = y + 164
  escrever(titulo.toUpperCase(), meio, y + 48, 48, 800, largura - 32)
  escrever(lado, meio, y0 - 36, 56, 800, larguraDoLote)
  escrever(lado, meio, y0 + alturaDoLote + 46, 56, 800, larguraDoLote)

  ctx.fillStyle = estilo === 'humanizada' ? '#4f8a22' : '#ffffff'
  ctx.fillRect(x0, y0, larguraDoLote, alturaDoLote)
  ctx.lineWidth = 6
  ctx.strokeStyle = cores.letra
  ctx.strokeRect(x0, y0, larguraDoLote, alturaDoLote)
  escrever(area, meio, y0 + alturaDoLote / 2, 52, 800, larguraDoLote - 24)

  const ladoDaLetra = (largura - larguraDoLote) / 2 - 12
  for (const [cx, palavra] of [
    [x + ladoDaLetra / 2 + 8, palavraFrente],
    [x + largura - ladoDaLetra / 2 - 8, palavraFundo]
  ] as const) {
    escrever(frente, cx, y0 + alturaDoLote / 2 - 20, 52, 800, ladoDaLetra)
    escrever(palavra, cx, y0 + alturaDoLote / 2 + 34, 38, 500, ladoDaLetra)
  }
  ctx.restore()
}

function anotar(
  ctx: CanvasRenderingContext2D,
  planta: PlantaCartaz,
  quadro: Quadro,
  dados: Loteamento,
  textos: TextosDoCartaz,
  estilo: Estilo
): ((ctx: CanvasRenderingContext2D) => void) | undefined {
  const cores = CORES[estilo]
  const { praca, lotes, guarita, faixaLotes, comercio, quadras, churrasqueira, largura } = planta
  let porCima: ((ctx: CanvasRenderingContext2D) => void) | undefined
  const fimDosLotes = lotes[lotes.length - 1].z1
  const meioDaRua = (planta.rua.x0 + planta.rua.x1) / 2
  const noMeio = lotes[0].z0 + (fimDosLotes - lotes[0].z0) * 0.3
  const noAlto = lotes[0].z0 + (fimDosLotes - lotes[0].z0) * 0.68
  const quadra = quadras[quadras.length - 1]

  const caixas: Caixa[] = [
    { lado: 'esquerda', linhas: [textos.pracaAoFim], alvo: [meioDaRua, praca.z0 - 2], desvio: 0.035 },
    { lado: 'esquerda', linhas: [textos.rua], alvo: [meioDaRua, noMeio] },
    { lado: 'esquerda', linhas: [textos.ateGuarita], alvo: [meioDaRua, comercio.z1 - 6] },
    { lado: 'esquerda', linhas: [textos.estacionamento], alvo: [planta.vagas[0].x0 + 1.6, comercio.z1 * 0.4] },
    { lado: 'direita', linhas: textos.praca, alvo: [largura - 9, praca.z0 + 12] },
    { lado: 'direita', linhas: [], alvo: [faixaLotes.x1 - 3, noAlto], lote: true },
    { lado: 'direita', linhas: [textos.quadras], alvo: [quadra.x1 - 3, (quadra.z0 + quadra.z1) / 2], desvio: -0.028 },
    { lado: 'direita', linhas: [textos.deck], alvo: [churrasqueira.x0 + 1, churrasqueira.z0 + 1], desvio: -0.008 },
    { lado: 'direita', linhas: textos.guarita, alvo: [guarita.x1 - 1.4, (guarita.z0 + guarita.z1) / 2], desvio: 0.006 },
    { lado: 'direita', linhas: [textos.comercio], alvo: [comercio.x1 - 3, (comercio.z0 + comercio.z1) / 2] }
  ]
  if (dados.entrada) caixas.push({ lado: 'esquerda', linhas: [dados.entrada] })

  const esquerdaDaTerra = quadro.ponto(-0.4, 0)[0] - 32
  const direitaDaTerra = quadro.ponto(largura + 0.4, 0)[0] + 32
  const folga = 26
  const medidas = caixas.map((caixa) => {
    const maximo =
      caixa.lado === 'esquerda' ? esquerdaDaTerra - MARGEM : quadro.largura - MARGEM - direitaDaTerra
    const linhas = quebrar(ctx, caixa.linhas, maximo - folga * 2)
    const largura = caixa.lote ? maximo : Math.min(maximo, Math.max(...linhas.map((l) => l.largura)) + folga * 2)
    const altura = caixa.lote ? ALTURA_DO_LOTE : linhas.reduce((soma, l) => soma + l.corpo * 1.24, 0) + folga * 1.4
    const meio = caixa.alvo
      ? quadro.ponto(...caixa.alvo)[1] + (caixa.desvio ?? 0) * quadro.altura
      : quadro.altura * 0.966
    return { ...caixa, linhas, largura, altura, y: meio - altura / 2 }
  })

  // on each side, pushed apart from each other
  for (const lado of ['esquerda', 'direita'] as const) {
    const coluna = medidas.filter((c) => c.lado === lado).sort((a, b) => a.y - b.y)
    let livre = lado === 'esquerda' ? 530 : 120
    for (const caixa of coluna) {
      caixa.y = Math.max(caixa.y, livre)
      livre = caixa.y + caixa.altura + 24
    }
    let chao = quadro.altura - 24
    for (const caixa of [...coluna].reverse()) {
      caixa.y = Math.min(caixa.y, chao - caixa.altura)
      chao = caixa.y - 24
    }
  }

  for (const caixa of medidas) {
    const x =
      caixa.lado === 'esquerda'
        ? Math.max(MARGEM, Math.min(quadro.largura * 0.152 - caixa.largura / 2, esquerdaDaTerra - caixa.largura))
        : Math.max(direitaDaTerra, quadro.largura - MARGEM - caixa.largura)
    if (caixa.alvo) {
      const [ax, ay] = quadro.ponto(...caixa.alvo)
      const borda = caixa.lado === 'esquerda' ? x + caixa.largura : x
      ctx.lineCap = 'round'
      ctx.strokeStyle = cores.fio
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(borda, caixa.y + caixa.altura / 2)
      ctx.lineTo(ax, ay)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(ax, ay, 9, 0, Math.PI * 2)
      ctx.fillStyle = cores.fio
      ctx.fill()
    }
    if (caixa.lote) {
      const { y } = caixa
      porCima = (tela) => lotePadrao(tela, x, y, caixa.largura, textos, estilo)
      porCima(ctx)
      continue
    }
    ctx.beginPath()
    ctx.roundRect(x, caixa.y, caixa.largura, caixa.altura, 22)
    ctx.fillStyle = cores.caixa
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = cores.borda
    ctx.stroke()
    ctx.fillStyle = cores.letra
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let y = caixa.y + folga * 0.7
    for (const linha of caixa.linhas) {
      ctx.font = `${linha.peso} ${linha.corpo}px ${FONTE}`
      ctx.fillText(linha.texto, x + caixa.largura / 2, y + linha.corpo * 0.64, caixa.largura - folga)
      y += linha.corpo * 1.24
    }
  }
  return porCima
}

/** The first text large, the rest smaller, each broken to fit the box */
function quebrar(ctx: CanvasRenderingContext2D, textos: string[], maximo: number) {
  return textos.filter(Boolean).flatMap((texto, i) => {
    const corpo = i ? 38 : 46
    const peso = i ? 500 : 700
    ctx.font = `${peso} ${corpo}px ${FONTE}`
    return emLinhas(ctx, texto, maximo).map((l) => ({ texto: l, corpo, peso, largura: ctx.measureText(l).width }))
  })
}

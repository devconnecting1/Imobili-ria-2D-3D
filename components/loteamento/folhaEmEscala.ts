/**
 * The sheet to scale: one long, narrow page with the whole land, its name, the
 * lot numbers, the measures and the name boxes beside it. The screen, the PNG
 * and the PDF all draw it from here; only the pen changes.
 */
import { formatar, type Loteamento } from '@/lib/loteamento/linear'
import {
  escalaDaFolha,
  PISTA_DA_PRACA,
  type PlantaEscala,
  type Ponto,
  type Retangulo
} from '@/lib/loteamento/escala'
import { dividirNome, type Estilo, type TextosDoCartaz } from './cartaz'
import type { Lapis, Letra } from './lapis'

export interface TextosEmEscala extends TextosDoCartaz {
  resumo: string
  terreno: string
  lotesEmLinha: string
  guaritaCurta: string
  larguraTotal: string
  larguraDaFrente: string
  cadaLote: string
  estimado: string
  escala: string
}

const CORES = {
  humanizada: {
    tipo: '#8a6512',
    titulo: '#15402c',
    texto: '#1d2b22',
    caixa: '#17432f',
    borda: '#f1ead2',
    letra: '#ffffff',
    fio: '#1d2b22',
    cota: '#1d2b22',
    halo: '#f6ead0',
    numero: '#ffffff',
    haloDoNumero: '#1f3d12'
  },
  linhas: {
    tipo: '#202020',
    titulo: '#111111',
    texto: '#202020',
    caixa: '#ffffff',
    borda: '#202020',
    letra: '#111111',
    fio: '#202020',
    cota: '#202020',
    halo: '#ffffff',
    numero: '#111111',
    haloDoNumero: '#ffffff'
  }
}

const CABECALHO = 84
const ACIMA = 12
const RODAPE = 46
const MARGEM = 9

export interface Medidas {
  /** the page, in millimetres */
  largura: number
  altura: number
  /** millimetres of page for one metre of land: the scale */
  mm: number
  escala: number
  x: (metros: number) => number
  y: (metros: number) => number
}

export function medidasDaFolha(planta: PlantaEscala): Medidas {
  const escala = escalaDaFolha(planta)
  const mm = 1000 / escala
  const largura = Math.max(230, planta.largura * mm + 150)
  const base = CABECALHO + ACIMA + (planta.comprimento - planta.perto) * mm
  const esquerda = (largura - planta.largura * mm) / 2
  return {
    largura,
    altura: base + RODAPE,
    mm,
    escala,
    x: (metros) => esquerda + metros * mm,
    y: (metros) => base - (metros - planta.perto) * mm
  }
}

export interface Fundo {
  /** the colour of the ground around the pictures */
  cor: string
  /** pictures of the land, each with its place on the page */
  pedacos: { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number }[]
}

export function comporFolha(
  lapis: Lapis,
  planta: PlantaEscala,
  dados: Loteamento,
  textos: TextosEmEscala,
  estilo: Estilo,
  fundo?: Fundo
): void {
  const m = medidasDaFolha(planta)
  lapis.retangulo(0, 0, m.largura, m.altura, { fill: fundo?.cor ?? '#ffffff' })
  if (fundo) for (const { canvas, x, y, w, h } of fundo.pedacos) lapis.imagem(canvas, x, y, w, h)
  else desenharLinhas(lapis, planta, m)
  marcarLotes(lapis, planta, m, textos, estilo)
  cotar(lapis, planta, m, textos, estilo)
  titulo(lapis, m, dados, textos, estilo)
  anotar(lapis, planta, m, dados, textos, estilo)
  rodape(lapis, m, textos, estilo)
}

/**
 * The number of each lot and, where the lot is drawn large enough, the measure
 * of each of its four sides: the front on the street, the two sides and the back.
 */
export function marcarLotes(lapis: Lapis, planta: PlantaEscala, m: Medidas, textos: TextosEmEscala, estilo: Estilo) {
  const cores = CORES[estilo]
  const { faixaLotes, lotes } = planta
  const fundo = (lotes[0].z1 - lotes[0].z0) * m.mm
  const corpo = Math.min(8, fundo * 0.5)
  const comMedida = fundo >= 11
  const meio = m.x((faixaLotes.x0 + faixaLotes.x1) / 2)
  const maximo = (faixaLotes.x1 - faixaLotes.x0) * m.mm * 0.9
  const comCotas = fundo >= 17 && (faixaLotes.x1 - faixaLotes.x0) * m.mm >= 44
  for (const lote of lotes) {
    if (comCotas) {
      const { frente, lado, palavraFrente, palavraFundo, area } = textos.lotePadrao
      const topo = m.y(lote.z1)
      const cota: Letra = { tamanho: 4.8, cor: cores.numero, negrito: true, alinhar: 'centro', halo: cores.haloDoNumero }
      const miudo: Letra = { ...cota, tamanho: 3.4 }
      lapis.texto(lado, meio, topo + 3, cota)
      lapis.texto(lado, meio, topo + fundo - 3, cota)
      lapis.texto(String(lote.numero).padStart(2, '0'), meio, topo + fundo * 0.44, { ...cota, tamanho: 6.6 })
      lapis.texto(area, meio, topo + fundo * 0.66, miudo)
      const beiras = [
        [m.x(faixaLotes.x0) + 9, palavraFrente],
        [m.x(faixaLotes.x1) - 9, palavraFundo]
      ] as const
      for (const [x, palavra] of beiras) {
        lapis.texto(frente, x, topo + fundo * 0.42, cota)
        lapis.texto(palavra, x, topo + fundo * 0.64, miudo)
      }
      continue
    }
    const y = m.y((lote.z0 + lote.z1) / 2)
    const letra: Letra = {
      tamanho: corpo,
      cor: cores.numero,
      negrito: true,
      alinhar: 'centro',
      halo: cores.haloDoNumero
    }
    lapis.texto(String(lote.numero).padStart(2, '0'), meio, comMedida ? y - corpo * 0.28 : y, letra)
    if (comMedida) {
      lapis.texto(textos.cadaLote, meio, y + corpo * 0.62, {
        ...letra,
        tamanho: Math.min(3.4, fundo * 0.2),
        negrito: false,
        maximo
      })
    }
  }
}

/** The measures written beside what they measure */
function cotar(lapis: Lapis, planta: PlantaEscala, m: Medidas, textos: TextosEmEscala, estilo: Estilo) {
  const cores = CORES[estilo]
  const traco = { stroke: cores.cota, espessura: 0.35 }
  const letra: Letra = { tamanho: 3.8, cor: cores.cota, negrito: true, alinhar: 'centro', halo: cores.halo }

  const emPe = (x: number, z0: number, z1: number, texto: string, lado: 1 | -1) => {
    const [a, b] = [m.y(z0), m.y(z1)]
    lapis.caminho([[x, a], [x, b]], traco)
    for (const y of [a, b]) lapis.caminho([[x - 1.6, y], [x + 1.6, y]], traco)
    lapis.texto(texto, x + lado * 3.2, (a + b) / 2, { ...letra, emPe: true, maximo: Math.abs(a - b) })
  }
  const deitada = (z: number, x0: number, x1: number, texto: string, acima: 1 | -1) => {
    const y = m.y(z) - acima * 3.4
    const [a, b] = [m.x(x0), m.x(x1)]
    lapis.caminho([[a, y], [b, y]], traco)
    for (const x of [a, b]) lapis.caminho([[x, y - 1.4], [x, y + 1.4]], traco)
    lapis.texto(texto, (a + b) / 2, y - acima * 2.8, letra)
  }

  const { lotes, guaritaZ, largura, frente, comprimento } = planta
  emPe(m.x(0) - 4.4, 0, guaritaZ, textos.guaritaCurta, -1)
  emPe(m.x(largura) + 4.4, lotes[0].z0, lotes[lotes.length - 1].z1, textos.lotesEmLinha, 1)
  deitada(comprimento, 0, largura, textos.larguraTotal, 1)
  // just inside the front wall, clear of the lines of the public road
  deitada(0, 0, frente, textos.larguraDaFrente, 1)
}

function titulo(
  lapis: Lapis,
  m: Medidas,
  dados: Loteamento,
  textos: TextosEmEscala,
  estilo: Estilo
) {
  const cores = CORES[estilo]
  const [tipo, nome] = dividirNome(dados.nome)
  const linhas: [string, Letra, number][] = []
  const letra = (tamanho: number, cor: string, extra: Partial<Letra> = {}): Letra => ({
    tamanho,
    cor,
    maximo: m.largura - MARGEM * 2,
    ...extra
  })
  if (tipo) linhas.push([tipo.toUpperCase(), letra(7, cores.tipo, { negrito: true }), 9])
  linhas.push([nome.toUpperCase(), letra(15, cores.titulo, { negrito: true, serifa: true }), 16])
  linhas.push([textos.tipo, letra(5.2, cores.texto), 8])
  if (dados.local) linhas.push([dados.local, letra(4.8, cores.texto), 7])
  if (textos.area) linhas.push([textos.area, letra(7.4, cores.titulo, { negrito: true }), 10.5])
  linhas.push([textos.resumo, letra(4.2, cores.texto, { negrito: true }), 7.5])
  linhas.push([textos.terreno, letra(4.2, cores.texto), 6])

  let y = 4
  for (const [texto, estiloDaLetra, altura] of linhas) {
    y += altura
    lapis.texto(texto, MARGEM, y - altura / 2, estiloDaLetra)
  }
}

interface Caixa {
  linhas: string[]
  lado: 'esquerda' | 'direita'
  /** the point of the plan it names */
  alvo: Ponto
}

/** Words put into lines no wider than asked */
function emLinhas(lapis: Lapis, texto: string, letra: Letra, maximo: number): string[] {
  const linhas: string[] = []
  for (const palavra of texto.split(' ')) {
    const junta = linhas.length ? `${linhas[linhas.length - 1]} ${palavra}` : palavra
    if (linhas.length && lapis.medir(junta, letra) <= maximo) linhas[linhas.length - 1] = junta
    else linhas.push(palavra)
  }
  return linhas
}

function anotar(
  lapis: Lapis,
  planta: PlantaEscala,
  m: Medidas,
  dados: Loteamento,
  textos: TextosEmEscala,
  estilo: Estilo
) {
  const cores = CORES[estilo]
  const { praca, lotes, guarita, guaritaZ, faixaLotes, comercio, quadras, churrasqueira, largura, rua, vagas } = planta
  const meioDaRua = (rua.x0 + rua.x1) / 2
  const inicio = lotes[0].z0
  const fim = lotes[lotes.length - 1].z1
  const quadra = quadras[quadras.length - 1]
  const meio = (r: Retangulo) => (r.z0 + r.z1) / 2

  const caixas: Caixa[] = [
    { lado: 'esquerda', linhas: [textos.pracaAoFim], alvo: [meioDaRua, praca.z0 - 4] },
    { lado: 'esquerda', linhas: [textos.rua], alvo: [meioDaRua, inicio + (fim - inicio) * 0.45] },
    { lado: 'esquerda', linhas: [textos.ateGuarita], alvo: [meioDaRua, guaritaZ * 0.82] },
    { lado: 'direita', linhas: textos.praca, alvo: [largura - 8, meio(praca)] },
    { lado: 'direita', linhas: textos.lotes, alvo: [faixaLotes.x1 - 3, inicio + (fim - inicio) * 0.72] },
    { lado: 'direita', linhas: [textos.quadras], alvo: [quadra.x1 - 3, meio(quadra)] },
    { lado: 'direita', linhas: [textos.deck], alvo: [churrasqueira.x0 + 1, churrasqueira.z0 + 1] },
    { lado: 'direita', linhas: textos.guarita, alvo: [guarita.x1 - 1, meio(guarita)] }
  ]
  if (planta.lojas.length) {
    caixas.push(
      { lado: 'esquerda', linhas: [textos.estacionamento], alvo: [vagas[0].x0 + 1, comercio.z1 * 0.4] },
      { lado: 'direita', linhas: [textos.comercio], alvo: [comercio.x1 - 2, meio(comercio)] }
    )
  }
  if (dados.entrada) caixas.push({ lado: 'esquerda', linhas: [dados.entrada], alvo: [-3, -7] })

  // room beside the land, clear of the measure written next to the wall
  const beira = { esquerda: m.x(0) - 11, direita: m.x(largura) + 11 }
  const folga = 3.4
  const medidas = caixas.map((caixa) => {
    const maximo = caixa.lado === 'esquerda' ? beira.esquerda - MARGEM : m.largura - MARGEM - beira.direita
    const linhas = caixa.linhas.filter(Boolean).flatMap((texto, i) => {
      const letra: Letra = { tamanho: i ? 4 : 4.8, cor: cores.letra, negrito: !i }
      return emLinhas(lapis, texto, letra, maximo - folga * 2).map((linha) => ({ linha, letra }))
    })
    const w = Math.min(maximo, Math.max(...linhas.map((l) => lapis.medir(l.linha, l.letra))) + folga * 2)
    const h = linhas.reduce((soma, l) => soma + l.letra.tamanho * 1.28, 0) + folga * 1.5
    return { ...caixa, linhas, w, h, y: m.y(caixa.alvo[1]) - h / 2 }
  })

  // on each side, pushed apart from each other
  for (const lado of ['esquerda', 'direita'] as const) {
    const coluna = medidas.filter((c) => c.lado === lado).sort((a, b) => a.y - b.y)
    let livre = CABECALHO
    for (const caixa of coluna) {
      caixa.y = Math.max(caixa.y, livre)
      livre = caixa.y + caixa.h + 4
    }
    let chao = m.altura - RODAPE
    for (const caixa of [...coluna].reverse()) {
      caixa.y = Math.min(caixa.y, chao - caixa.h)
      chao = caixa.y - 4
    }
  }

  for (const caixa of medidas) {
    const x = caixa.lado === 'esquerda' ? beira.esquerda - caixa.w : beira.direita
    const ponta: Ponto = [m.x(caixa.alvo[0]), m.y(caixa.alvo[1])]
    const borda: Ponto = [caixa.lado === 'esquerda' ? x + caixa.w : x, caixa.y + caixa.h / 2]
    lapis.caminho([borda, ponta], { stroke: '#ffffff', espessura: 1.5 })
    lapis.caminho([borda, ponta], { stroke: cores.fio, espessura: 0.45 })
    lapis.circulo(ponta[0], ponta[1], 1.2, { fill: cores.fio, stroke: '#ffffff', espessura: 0.45 })
    lapis.retangulo(x, caixa.y, caixa.w, caixa.h, { fill: cores.caixa, stroke: cores.borda, espessura: 0.6 }, 2.6)
    let y = caixa.y + folga * 0.75
    for (const { linha, letra } of caixa.linhas) {
      lapis.texto(linha, x + caixa.w / 2, y + letra.tamanho * 0.64, { ...letra, alinhar: 'centro', maximo: caixa.w - 2 })
      y += letra.tamanho * 1.28
    }
  }
}

/** A scale bar, what the asterisk means and what the sheet is */
function rodape(lapis: Lapis, m: Medidas, textos: TextosEmEscala, estilo: Estilo) {
  const cores = CORES[estilo]
  const topo = m.altura - RODAPE + 8
  const cheio = [10, 20, 40, 50, 100, 200, 500, 1000].filter((v) => v * m.mm <= 85).at(-1) ?? 10
  const passo = cheio / 4
  for (let i = 0; i < 4; i++) {
    lapis.retangulo(MARGEM + i * passo * m.mm, topo, passo * m.mm, 2.4, {
      fill: i % 2 ? '#ffffff' : cores.cota,
      stroke: cores.cota,
      espessura: 0.3
    })
  }
  const letra: Letra = { tamanho: 3.6, cor: cores.texto, alinhar: 'centro' }
  for (const v of [0, cheio / 2, cheio]) {
    lapis.texto(v === cheio ? `${formatar(v, 0)} m` : formatar(v, 0), MARGEM + v * m.mm, topo + 6, letra)
  }
  lapis.texto(textos.escala, MARGEM + cheio * m.mm + 9, topo + 1.4, { ...letra, alinhar: 'esquerda', negrito: true })

  const nota: Letra = { tamanho: 3.8, cor: cores.texto, maximo: m.largura - MARGEM * 2 }
  emLinhas(lapis, textos.estimado, nota, m.largura - MARGEM * 2).forEach((linha, i) => {
    lapis.texto(linha, MARGEM, topo + 15 + i * 5.2, nota)
  })
  lapis.texto(textos.nota, m.largura - MARGEM, m.altura - 6, {
    tamanho: 4,
    cor: cores.titulo,
    italico: true,
    alinhar: 'direita'
  })
}

const serie = (de: number, ate: number, passo: number) =>
  Array.from({ length: Math.max(0, Math.floor((ate - de) / passo) + 1) }, (_, i) => de + i * passo)

const TRACO = '#202020'
const CLARO = '#9a9a9a'
const GROSSO = 0.34
const FINO = 0.17

/** The line drawing, as it comes from the surveyor */
function desenharLinhas(lapis: Lapis, planta: PlantaEscala, m: Medidas) {
  const grosso = { stroke: TRACO, espessura: GROSSO }
  const fino = { stroke: TRACO, espessura: FINO }
  const claro = { stroke: CLARO, espessura: FINO }
  const { largura, frente, comprimento, guaritaZ: g, rua, corredor, estrada, praca, comercio, guarita } = planta

  const caixa = (r: Retangulo, traco: Parameters<Lapis['retangulo']>[4] = grosso) =>
    lapis.retangulo(m.x(r.x0), m.y(r.z1), (r.x1 - r.x0) * m.mm, (r.z1 - r.z0) * m.mm, traco)
  const area = (x0: number, z0: number, x1: number, z1: number) => ({ x0, x1, z0, z1 })
  const linha = (x0: number, z0: number, x1: number, z1: number, traco: Parameters<Lapis['caminho']>[1] = grosso) =>
    lapis.caminho([[m.x(x0), m.y(z0)], [m.x(x1), m.y(z1)]], traco)
  const bola = (x: number, z: number, raio: number, traco: Parameters<Lapis['circulo']>[3] = fino) =>
    lapis.circulo(m.x(x), m.y(z), raio * m.mm, traco)
  const poligono = (pontos: Ponto[], traco: Parameters<Lapis['caminho']>[1]) =>
    lapis.caminho(pontos.map(([x, z]): Ponto => [m.x(x), m.y(z)]), traco, true)
  const elipse = (x: number, z: number, rx: number, rz: number, traco: Parameters<Lapis['caminho']>[1]) =>
    poligono(
      serie(0, 47, 1).map((i): Ponto => [x + Math.cos((i / 48) * Math.PI * 2) * rx, z + Math.sin((i / 48) * Math.PI * 2) * rz]),
      traco
    )
  const palmeira = (x: number, z: number, raio: number) => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2
      lapis.caminho(
        [
          [m.x(x), m.y(z)],
          [m.x(x + Math.cos(a + 0.35) * raio * 0.6), m.y(z + Math.sin(a + 0.35) * raio * 0.6)],
          [m.x(x + Math.cos(a) * raio), m.y(z + Math.sin(a) * raio)]
        ],
        fino
      )
    }
  }

  // the public road, across the whole page
  const paraFora = m.x(0) / m.mm
  const [e, d] = [-paraFora, largura + paraFora]
  linha(e, estrada.z0, d, estrada.z0)
  linha(e, estrada.z1, rua.x0, estrada.z1)
  linha(rua.x1, estrada.z1, d, estrada.z1)
  linha(e, (estrada.z0 + estrada.z1) / 2, d, (estrada.z0 + estrada.z1) / 2, { ...fino, tracejado: [3, 2] })

  // walls: along the road and around the land, narrower at the front
  const muro = { stroke: TRACO, espessura: FINO, fill: '#d6d6d6' }
  caixa(area(e, -0.6, rua.x0, 0), muro)
  caixa(area(rua.x1, -0.6, d, 0), muro)
  caixa(area(-0.5, 0, 0, comprimento), muro)
  caixa(area(frente, 0, frente + 0.5, g), muro)
  caixa(area(frente, g, largura + 0.5, g + 0.5), muro)
  caixa(area(largura, g + 0.5, largura + 0.5, comprimento), muro)
  caixa(area(0, comprimento, largura, comprimento + 0.5), muro)

  // the street and its lamps
  linha(rua.x0, estrada.z1, rua.x0, planta.fimDaRua)
  linha(rua.x1, estrada.z1, rua.x1, planta.fimDaRua)
  linha((rua.x0 + rua.x1) / 2, estrada.z1, (rua.x0 + rua.x1) / 2, planta.fimDaRua - 1, { ...fino, tracejado: [4, 3] })
  for (const [x, z] of planta.postes) bola(x, z, 0.4)

  // parking, cars and shops
  for (const vaga of planta.vagas) caixa(vaga, fino)
  for (const i of planta.ocupadas) {
    const v = planta.vagas[i]
    const z = (v.z0 + v.z1) / 2
    lapis.retangulo(m.x(v.x0 + 0.3), m.y(z + 0.9), 4.3 * m.mm, 1.8 * m.mm, { ...fino, fill: '#ffffff' }, 0.9)
    caixa(area(v.x0 + 1.5, z - 0.75, v.x0 + 3.3, z + 0.75), fino)
  }
  for (const sala of planta.lojas) caixa(sala, fino)
  if (planta.lojas.length) {
    caixa(comercio)
    poligono(planta.telhado, { ...grosso, fill: '#ececec' })
    for (const z of serie(comercio.z0 + 4, comercio.z1 - 1, 2)) linha(comercio.x1 - 4, z, comercio.x1, z, claro)
  }
  caixa(planta.canteiro, fino)
  caixa(planta.passeio, claro)

  // garden, gatehouse and barrier
  const canteiro = planta.canteiroDaGuarita
  elipse(
    (canteiro.x0 + canteiro.x1) / 2,
    (canteiro.z0 + canteiro.z1) / 2,
    (canteiro.x1 - canteiro.x0) / 2,
    (canteiro.z1 - canteiro.z0) / 2,
    fino
  )
  caixa(guarita, { ...grosso, fill: '#ffffff' })
  linha(guarita.x0, guarita.z0, guarita.x1, guarita.z1, fino)
  linha(guarita.x1, guarita.z0, guarita.x0, guarita.z1, fino)
  linha(rua.x0, g, guarita.x0, g, { stroke: TRACO, espessura: 0.6, tracejado: [1.6, 1.2] })
  bola(rua.x0, g, 0.6)

  // deck, barbecue, tables and the sand courts
  const { deck, pergolado, churrasqueira } = planta
  for (const x of serie(deck.x0 + 1, deck.x1 - 0.5, 1)) linha(x, deck.z0, x, deck.z1, claro)
  caixa(deck)
  caixa(pergolado, { ...grosso, fill: '#ffffff' })
  for (const x of serie(pergolado.x0 + 1, pergolado.x1 - 0.5, 1.2)) linha(x, pergolado.z0, x, pergolado.z1, fino)
  caixa(churrasqueira, { ...grosso, fill: '#ffffff' })
  for (const [x, z] of planta.mesas) {
    bola(x, z, 0.9, { ...fino, fill: '#ffffff' })
    for (let i = 0; i < 4; i++) bola(x + Math.cos((i * Math.PI) / 2) * 1.6, z + Math.sin((i * Math.PI) / 2) * 1.6, 0.4)
  }
  for (const q of planta.quadras) {
    const cz = (q.z0 + q.z1) / 2
    const cx = (q.x0 + q.x1) / 2
    caixa(q)
    // the playing field, 8 by 16, inside the sand
    const meiaLargura = Math.min(4, (q.x1 - q.x0) / 2 - 1)
    caixa(area(cx - meiaLargura, cz - 8, cx + meiaLargura, cz + 8), fino)
    linha(cx - meiaLargura - 0.8, cz, cx + meiaLargura + 0.8, cz, { stroke: TRACO, espessura: 0.6 })
    for (const x of [cx - meiaLargura - 0.8, cx + meiaLargura + 0.8]) bola(x, cz, 0.35, { fill: TRACO })
  }

  // lots
  const fim = planta.lotes[planta.lotes.length - 1].z1
  for (const lote of planta.lotes) caixa({ ...planta.faixaLotes, z0: lote.z0, z1: lote.z1 }, fino)
  caixa({ ...planta.faixaLotes, z0: planta.lotes[0].z0, z1: fim })

  // the square: the walking loop and the path into it
  const { volta, parquinho, entrada } = planta
  linha(corredor, praca.z0, largura, praca.z0)
  elipse(volta.x, volta.z, volta.rx, volta.rz, grosso)
  elipse(volta.x, volta.z, volta.rx - PISTA_DA_PRACA, volta.rz - PISTA_DA_PRACA, fino)
  const [subida, travessa] = entrada
  const naBorda = (z: number) =>
    Math.max(subida.x1, volta.x - volta.rx * Math.sqrt(Math.max(0, 1 - ((z - volta.z) / volta.rz) ** 2)))
  const trecho = (pontos: Ponto[]) => lapis.caminho(pontos.map(([x, z]): Ponto => [m.x(x), m.y(z)]), fino)
  trecho([
    [subida.x0, subida.z0],
    [subida.x0, travessa.z1],
    [naBorda(travessa.z1), travessa.z1]
  ])
  trecho([
    [subida.x1, subida.z0],
    [subida.x1, travessa.z0],
    [naBorda(travessa.z0), travessa.z0]
  ])

  // playground: towers with their slides, swings, seesaws and a merry-go-round
  lapis.retangulo(
    m.x(parquinho.x0),
    m.y(parquinho.z1),
    (parquinho.x1 - parquinho.x0) * m.mm,
    (parquinho.z1 - parquinho.z0) * m.mm,
    grosso,
    2 * m.mm
  )
  for (const [x, z] of planta.torres) {
    caixa(area(x - 1.8, z - 1.8, x + 1.8, z + 1.8))
    linha(x - 1.8, z - 1.8, x + 1.8, z + 1.8, fino)
    linha(x + 1.8, z - 1.8, x - 1.8, z + 1.8, fino)
    poligono([[x - 0.6, z - 1.8], [x + 0.6, z - 1.8], [x + 0.9, z - 4.5], [x - 0.9, z - 4.5]], fino)
  }
  for (const b of planta.balancos) {
    linha(b.x0, b.z1, b.x1, b.z1)
    for (const x of [b.x0, b.x1]) linha(x, b.z0, x, b.z1 + 0.4, fino)
    for (const x of serie(b.x0 + 1.4, b.x1 - 1.4, 2.05)) {
      linha(x, b.z1, x, b.z0 + 0.6, fino)
      caixa(area(x - 0.4, b.z0 + 0.1, x + 0.4, b.z0 + 0.6), fino)
    }
  }
  for (const [x, z] of planta.gangorras) {
    caixa(area(x - 1.9, z - 0.25, x + 1.9, z + 0.25), fino)
    bola(x, z, 0.5, { ...fino, fill: '#ffffff' })
  }
  for (const [x, z] of planta.giras) {
    bola(x, z, 1.6)
    linha(x - 1.6, z, x + 1.6, z, fino)
    linha(x, z - 1.6, x, z + 1.6, fino)
    bola(x, z, 0.35, { fill: TRACO })
  }

  // gazebo, pergola, picnic tables and the gathering place
  for (const q of planta.quiosques) {
    caixa(area(q.x0 - 0.8, q.z0 - 0.8, q.x1 + 0.8, q.z1 + 0.8), claro)
    caixa(q)
    linha(q.x0, q.z0, q.x1, q.z1, fino)
    linha(q.x1, q.z0, q.x0, q.z1, fino)
  }
  const mesa = (x: number, z: number) => {
    bola(x, z, 0.9, { ...fino, fill: '#ffffff' })
    for (let i = 0; i < 4; i++) bola(x + Math.cos((i * Math.PI) / 2) * 1.5, z + Math.sin((i * Math.PI) / 2) * 1.5, 0.35)
  }
  for (const s of planta.pergoladosDaPraca) {
    caixa(s)
    for (const x of serie(s.x0 + 1, s.x1 - 0.5, 1.2)) linha(x, s.z0, x, s.z1, claro)
    for (const x of [s.x0 + 2.1, s.x1 - 2.1]) mesa(x, (s.z0 + s.z1) / 2)
  }
  for (const [x, z] of planta.mesasDaPraca) mesa(x, z)
  for (const c of planta.convivencias) {
    bola(c.x, c.z, c.r, grosso)
    bola(c.x, c.z, c.r - 0.5)
    bola(c.x, c.z, 1.6)
    for (let i = 0; i < 6; i++) bola(c.x + Math.cos(i) * 0.9, c.z + Math.sin(i) * 0.9, 0.3)
  }
  for (const f of planta.floreiras) {
    bola(f.x, f.z, f.r)
    bola(f.x, f.z, 0.35)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      bola(f.x + Math.cos(a) * f.r * 0.62, f.z + Math.sin(a) * f.r * 0.62, 0.28)
    }
  }
  for (const [x, z, giro] of planta.bancos) {
    const ponta = (dx: number, dz: number): Ponto => [
      x + dx * Math.cos(giro) + dz * Math.sin(giro),
      z - dx * Math.sin(giro) + dz * Math.cos(giro)
    ]
    poligono([ponta(-0.9, -0.35), ponta(0.9, -0.35), ponta(0.9, 0.35), ponta(-0.9, 0.35)], fino)
  }

  // planting, each crown as wide as the plan gives it
  for (const [x, z, raio] of planta.arvores) {
    bola(x, z, raio)
    bola(x, z, 0.25)
  }
  for (const [x, z, raio] of planta.coqueiros) palmeira(x, z, raio)
  for (const [x, z, raio] of planta.arbustos) bola(x, z, raio * 0.85)
}

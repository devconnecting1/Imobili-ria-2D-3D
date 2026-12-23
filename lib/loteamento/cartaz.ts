/**
 * The development laid out as the sheet a seller hands around: upright, the
 * public road at the bottom and the square at the top. It is not to scale: the
 * long stretches are made short, so the whole land fits one picture. The line
 * drawing and the humanized plan are both drawn from this, so they match.
 *
 * Metres, x across the land from the left wall and z away from the public road.
 */
import type { Loteamento } from './linear'

export interface Faixa {
  x0: number
  x1: number
}

export interface Area extends Faixa {
  z0: number
  z1: number
}

export interface LoteDoCartaz {
  numero: number
  z0: number
  z1: number
}

export type Ponto = [number, number]

export interface PlantaCartaz {
  largura: number
  comprimento: number
  /** where the picture starts, on the far side of the public road */
  perto: number
  /** the public road, from z0 to z1 */
  estrada: { z0: number; z1: number }
  calcadaEsquerda: Faixa
  rua: Faixa
  calcadaDireita: Faixa
  /** the front of the land is narrower: its right wall runs here up to `alargamento` */
  frenteEstreita: number
  alargamento: number
  canteiro: Area
  vagas: Area[]
  comercio: Area
  /** the outline of the curved roof over the shops */
  telhado: Ponto[]
  gramado: Area
  canteiroDaGuarita: Area
  guarita: Area
  /** z of the barrier across the street */
  cancela: number
  passagem: Area
  deck: Area
  /** what stands on the deck: a pergola over the grill, the barbecue, a table and a palm */
  pergolado: Area
  churrasqueira: Area
  mesa: Ponto
  palmeira: Ponto
  quadras: Area[]
  faixaLotes: Faixa
  lotes: LoteDoCartaz[]
  praca: Area
  /** the looping path of the square: its middle and radii */
  volta: { x: number; z: number; rx: number; rz: number }
  torres: Ponto[]
  quiosque: Area
  balanco: Area
  pergoladoDaPraca: Area
}

const LARGURA = 50
const INICIO_DOS_LOTES = 80
/** Room the lots share, so that a few or a hundred still fit the sheet */
const FUNDO_DOS_LOTES = 66

/** A curve from a to b pulled towards c, as points */
function curva(a: Ponto, c: Ponto, b: Ponto, passos = 10): Ponto[] {
  return Array.from({ length: passos + 1 }, (_, i) => {
    const t = i / passos
    const u = 1 - t
    return [
      u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
      u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]
    ]
  })
}

export function plantaDoCartaz(dados: Loteamento): PlantaCartaz {
  const porLote = Math.min(4, Math.max(0.9, FUNDO_DOS_LOTES / dados.lotes))
  const lotes = Array.from({ length: dados.lotes }, (_, i) => ({
    numero: i + 1,
    z0: INICIO_DOS_LOTES + i * porLote,
    z1: INICIO_DOS_LOTES + (i + 1) * porLote
  }))
  const z0DaPraca = INICIO_DOS_LOTES + dados.lotes * porLote + 0.8
  const praca = { x0: 0.3, x1: 49.7, z0: z0DaPraca, z1: z0DaPraca + 17.2 }
  const meioDaPraca = z0DaPraca + 8.6

  const comercio = { x0: 28.8, x1: 40, z0: 1.2, z1: 39.6 }
  const { x0, x1, z0, z1 } = comercio
  // wide at the far end, then a long sweep down to the door
  const telhado: Ponto[] = [
    [x0 + 0.3, z1],
    ...curva([x0 + 0.3, z1], [x0 + 5.4, z1 - 3.5], [x0 + 5.6, z1 - 13]),
    ...curva([x0 + 5.6, z1 - 13], [x0 + 6.2, z0 + 10], [x0 + 3.8, z0 + 3]),
    [x1, z0 + 3],
    [x1, z1]
  ]

  return {
    largura: LARGURA,
    comprimento: praca.z1 + 0.6,
    perto: -13,
    estrada: { z0: -12, z1: -3 },
    calcadaEsquerda: { x0: 0.3, x1: 2.4 },
    rua: { x0: 2.4, x1: 13 },
    calcadaDireita: { x0: 13, x1: 15 },
    frenteEstreita: 40,
    alargamento: 49.6,
    canteiro: { x0: 15, x1: 17.4, z0: 1.2, z1: 39.6 },
    vagas: Array.from({ length: 6 }, (_, i) => ({
      x0: 17.6,
      x1: 27.4,
      z0: 2.4 + i * 6,
      z1: 8.4 + i * 6
    })),
    comercio,
    telhado,
    gramado: { x0: 15, x1: 40, z0: 40, z1: 44 },
    canteiroDaGuarita: { x0: 15.6, x1: 27, z0: 44.2, z1: 46.8 },
    guarita: { x0: 16, x1: 26, z0: 47, z1: 53.4 },
    cancela: 49,
    passagem: { x0: 26, x1: 49.7, z0: 50.5, z1: 53.2 },
    deck: { x0: 17.8, x1: 46.8, z0: 56.2, z1: 65.4 },
    pergolado: { x0: 31, x1: 42, z0: 58, z1: 63 },
    churrasqueira: { x0: 43.2, x1: 46, z0: 59, z1: 62.4 },
    mesa: [23.6, 60.6],
    palmeira: [19.4, 61.4],
    quadras: [
      { x0: 18.2, x1: 31.6, z0: 66.8, z1: 78.6 },
      { x0: 33.2, x1: 46.6, z0: 66.8, z1: 78.6 }
    ],
    faixaLotes: { x0: 15.4, x1: 49.4 },
    lotes,
    praca,
    volta: { x: 29, z: meioDaPraca, rx: 16, rz: 6.6 },
    torres: [
      [25, meioDaPraca],
      [33, meioDaPraca]
    ],
    quiosque: { x0: 4, x1: 12, z0: meioDaPraca - 0.6, z1: meioDaPraca + 6 },
    balanco: { x0: 40.6, x1: 46.6, z0: meioDaPraca - 3.4, z1: meioDaPraca - 1.6 },
    pergoladoDaPraca: { x0: 39.6, x1: 47, z0: meioDaPraca + 3.6, z1: meioDaPraca + 7 }
  }
}

export const LARGURA_DO_CARTAZ = 2080
export const ALTURA_DO_CARTAZ = 3000
/** Height of the sheet kept for the title above the land and the note below */
const TOPO = 0.11
const BASE = 0.955

export interface Quadro {
  /** size of the picture, in pixels */
  largura: number
  altura: number
  /** pixels per metre */
  escala: number
  /** the part of the plan the picture holds */
  area: Area
  /** where a point of the plan is in the picture */
  ponto: (x: number, z: number) => Ponto
}

/**
 * Where the plan sits on the sheet: standing on the bottom, in the middle, with
 * room on both sides for the names.
 */
export function quadroDoCartaz(planta: PlantaCartaz): Quadro {
  const largura = LARGURA_DO_CARTAZ
  const altura = ALTURA_DO_CARTAZ
  const escala = Math.min(
    ((BASE - TOPO) * altura) / (planta.comprimento - planta.perto),
    (0.36 * largura) / planta.largura
  )
  const z0 = planta.perto - (altura * (1 - BASE)) / escala
  const x0 = planta.largura / 2 - largura / 2 / escala
  const area = { x0, x1: x0 + largura / escala, z0, z1: z0 + altura / escala }
  return {
    largura,
    altura,
    escala,
    area,
    ponto: (x, z) => [(x - area.x0) * escala, (area.z1 - z) * escala]
  }
}

/**
 * Where each lot number goes. When the strips are thinner than the number, the
 * numbers take turns across the lot, in as many columns as they need.
 */
export function numerosDoCartaz(planta: PlantaCartaz, escala: number, corpo: number) {
  const { faixaLotes, lotes } = planta
  const faixa = (lotes[0].z1 - lotes[0].z0) * escala
  const colunas = Math.min(5, Math.max(1, Math.ceil((corpo * 0.95) / faixa)))
  return lotes.map((lote, i) => {
    const parte = colunas === 1 ? 0.5 : 0.08 + ((((i % colunas) + 0.5) / colunas) * 0.84)
    return {
      numero: lote.numero,
      x: faixaLotes.x0 + (faixaLotes.x1 - faixaLotes.x0) * parte,
      z: (lote.z0 + lote.z1) / 2
    }
  })
}

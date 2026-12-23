/**
 * The development to scale: one metre is one metre everywhere. The lots, the
 * distance to the gatehouse and the total area come from the project; the rest
 * takes the usual size of each thing and is marked on the sheet as estimated.
 * The line drawing and the humanized plan are both drawn from this.
 *
 * Metres, x across the land from the left wall and z away from the public road.
 */
import type { Loteamento } from './linear'

export interface Retangulo {
  x0: number
  x1: number
  z0: number
  z1: number
}

export type Ponto = [number, number]

export interface LoteEmEscala {
  numero: number
  z0: number
  z1: number
}

export interface PlantaEscala {
  /** width of the land after the gatehouse, and of the narrower part before it */
  largura: number
  frente: number
  comprimento: number
  guaritaZ: number
  /** where the picture starts, on the far side of the public road */
  perto: number
  estrada: { z0: number; z1: number }
  /** the street inside the walls, sidewalks on both sides */
  rua: { x0: number; x1: number }
  corredor: number
  /** z where the street ends, at the square */
  fimDaRua: number
  canteiro: Retangulo
  vagas: Retangulo[]
  /** the bays with a car in them */
  ocupadas: number[]
  passeio: Retangulo
  comercio: Retangulo
  lojas: Retangulo[]
  /** the outline of the curved roof over the back of the shops */
  telhado: Ponto[]
  jardim: Retangulo
  canteiroDaGuarita: Retangulo
  guarita: Retangulo
  deck: Retangulo
  pergolado: Retangulo
  churrasqueira: Retangulo
  mesas: Ponto[]
  quadras: Retangulo[]
  faixaLotes: { x0: number; x1: number }
  lotes: LoteEmEscala[]
  praca: Retangulo
  volta: { x: number; z: number; rx: number; rz: number }
  torres: Ponto[]
  quiosque: Retangulo
  balanco: Retangulo
  pergoladoDaPraca: Retangulo
  arvores: Ponto[]
  coqueiros: Ponto[]
  arbustos: Ponto[]
  postes: Ponto[]
  bancos: [number, number, number][]
}

/** The usual sizes used where the project gives none, in metres */
export const USUAL = {
  calcada: 1,
  pista: 6,
  vaga: { largura: 2.5, comprimento: 5 },
  sala: 6,
  fundoDaSala: 12,
  quadra: { largura: 12, comprimento: 20 }
}

const de = (inicio: number, fim: number, passo: number) =>
  Array.from({ length: Math.max(0, Math.floor((fim - inicio) / passo) + 1) }, (_, i) => inicio + i * passo)

/** A curve from a to b pulled towards c, as points */
function curva(a: Ponto, c: Ponto, b: Ponto, passos = 12): Ponto[] {
  return Array.from({ length: passos + 1 }, (_, i) => {
    const t = i / passos
    const u = 1 - t
    return [
      u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
      u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]
    ]
  })
}

export function plantaEmEscala(dados: Loteamento): PlantaEscala {
  const corredor = USUAL.pista + USUAL.calcada * 2
  // the front holds the street, a row of parking, the walk and the shops
  const frente = Math.max(dados.profundidade, 22) + 0
  const largura = frente + corredor
  const g = dados.ateGuarita
  const rua = { x0: USUAL.calcada, x1: USUAL.calcada + USUAL.pista }

  const inicioDosLotes = g + 46
  const lotes = Array.from({ length: dados.lotes }, (_, i) => ({
    numero: i + 1,
    z0: inicioDosLotes + i * dados.frente,
    z1: inicioDosLotes + (i + 1) * dados.frente
  }))
  const fimDosLotes = inicioDosLotes + dados.lotes * dados.frente
  // the square takes what is left of the total area
  const porArea = dados.area > 0 ? (dados.area + (largura - frente) * g) / largura : 0
  const comprimento = dados.area > 0 ? Math.max(porArea, fimDosLotes + 25) : fimDosLotes + 40
  const praca = { x0: 0, x1: largura, z0: fimDosLotes + 1, z1: comprimento - 0.5 }

  // a single row of shops with the parking in front, up to about three quarters of the way
  const salas = Math.max(0, Math.floor((g * 0.73 - 8) / USUAL.sala))
  const z0 = 8
  const z1 = z0 + salas * USUAL.sala
  const comercio = { x0: Math.max(corredor + 8, frente - USUAL.fundoDaSala - 1), x1: frente - 1, z0, z1 }
  const comercioX = (parte: number) => comercio.x0 + (comercio.x1 - comercio.x0) * parte
  const lojas = Array.from({ length: salas }, (_, i) => ({
    x0: comercio.x0,
    x1: comercio.x1,
    z0: z0 + i * USUAL.sala,
    z1: z0 + (i + 1) * USUAL.sala
  }))
  const vagas = Array.from({ length: Math.floor((z1 - z0) / USUAL.vaga.largura) }, (_, i) => ({
    x0: corredor + 1,
    x1: corredor + 1 + USUAL.vaga.comprimento,
    z0: z0 + i * USUAL.vaga.largura,
    z1: z0 + (i + 1) * USUAL.vaga.largura
  }))
  const comprido = z1 - z0
  const telhado: Ponto[] = salas
    ? [
        [comercioX(0.08), z1],
        ...curva([comercioX(0.08), z1], [comercioX(0.45), z1 - comprido * 0.08], [comercioX(0.5), z1 - comprido * 0.3]),
        ...curva([comercioX(0.5), z1 - comprido * 0.3], [comercioX(0.55), z0 + comprido * 0.2], [comercioX(0.35), z0 + 3]),
        [comercio.x1, z0 + 3],
        [comercio.x1, z1]
      ]
    : []

  const jardim = { x0: corredor, x1: frente - 0.5, z0: (salas ? z1 : z0) + 3, z1: Math.max((salas ? z1 : z0) + 3, g - 12) }
  const canteiroDaGuarita = { x0: corredor + 0.6, x1: corredor + 9, z0: g - 10, z1: g - 6.5 }
  const guarita = { x0: corredor + 1, x1: corredor + 8, z0: g - 6, z1: g - 1 }

  const meioDoLazer = corredor + (largura - corredor) / 2
  const sobra = (largura - corredor - 2) / 2
  const quadraX = Math.min(USUAL.quadra.largura, sobra - 0.5)
  const quadras = [-1, 1].map((lado) => ({
    x0: meioDoLazer + (lado < 0 ? -quadraX - 0.75 : 0.75),
    x1: meioDoLazer + (lado < 0 ? -0.75 : quadraX + 0.75),
    z0: g + 20,
    z1: g + 20 + USUAL.quadra.comprimento
  }))
  const deck = { x0: quadras[0].x0, x1: quadras[1].x1, z0: g + 6, z1: g + 16 }
  const larguraDoDeck = deck.x1 - deck.x0
  const pergolado = { x0: deck.x0 + larguraDoDeck * 0.45, x1: deck.x0 + larguraDoDeck * 0.8, z0: g + 8, z1: g + 14 }
  const churrasqueira = { x0: pergolado.x1 + 0.6, x1: pergolado.x1 + 3, z0: g + 9, z1: g + 13 }
  const mesas: Ponto[] = [
    [deck.x0 + larguraDoDeck * 0.14, g + 11],
    [deck.x0 + larguraDoDeck * 0.32, g + 11]
  ]

  const fundoDaPraca = praca.z1 - praca.z0
  const meioDaPraca = (praca.z0 + praca.z1) / 2
  const volta = {
    x: largura / 2,
    z: meioDaPraca,
    rx: largura * 0.34,
    rz: Math.min(fundoDaPraca * 0.36, 20)
  }
  const torres: Ponto[] = [
    [volta.x - 4.5, volta.z],
    [volta.x + 4.5, volta.z]
  ]
  const quiosque = { x0: 2, x1: 8, z0: praca.z1 - 9, z1: praca.z1 - 3 }
  const balanco = { x0: volta.x - 3.5, x1: volta.x + 3.5, z0: volta.z + 6, z1: volta.z + 7.6 }
  const pergoladoDaPraca = { x0: largura - 11, x1: largura - 2, z0: praca.z1 - 8, z1: praca.z1 - 3 }

  const arvores: Ponto[] = []
  const coqueiros: Ponto[] = []
  const arbustos: Ponto[] = []
  // the planted strip between the sidewalk and the parking
  for (const z of de(z0 + 5, z1 - 3, 10)) coqueiros.push([corredor + 0.5, z])
  for (const z of de(z0 + 1, z1 - 1, 2.5)) arbustos.push([corredor + 0.5, z])
  // the garden before the gatehouse
  for (const z of de(jardim.z0 + 3, jardim.z1 - 3, 8)) {
    coqueiros.push([jardim.x0 + 3, z], [jardim.x1 - 3, z + 4])
    arvores.push([jardim.x1 - 8, z + 1])
    for (const x of de(jardim.x0 + 5, jardim.x1 - 5, 3)) arbustos.push([x, z + ((x * 7) % 5) - 1])
  }
  for (const x of de(canteiroDaGuarita.x0 + 1, canteiroDaGuarita.x1 - 1, 1.6)) {
    arbustos.push([x, (canteiroDaGuarita.z0 + canteiroDaGuarita.z1) / 2])
  }
  // palms on both sides of the leisure ground
  for (const z of de(g + 4, inicioDosLotes - 4, 6)) {
    coqueiros.push([corredor + 1.2, z], [largura - 2.5, z + 2])
    arbustos.push([corredor + 1.2, z + 3], [largura - 1.4, z + 5])
  }
  // the square
  const naPraca = (x: number, z: number) =>
    x >= praca.x0 + 1 && x <= praca.x1 - 1 && z >= praca.z0 + 1 && z <= praca.z1 - 1
  const livre = ([x, z]: Ponto) =>
    naPraca(x, z) &&
    [quiosque, pergoladoDaPraca].every((r) => x < r.x0 - 1.5 || x > r.x1 + 1.5 || z < r.z0 - 1.5 || z > r.z1 + 1.5)
  for (const x of de(2, largura - 2, 5)) {
    for (const z of [praca.z0 + 2.5, praca.z1 - 2.4]) if (x >= 2.4 && x <= largura - 2.4 && livre([x, z])) arvores.push([x, z])
  }
  for (const z of de(praca.z0 + 8, praca.z1 - 8, 6)) {
    for (const x of [2.4, largura - 2.4]) if (livre([x, z])) arvores.push([x, z])
  }
  for (const [x, z] of [
    [volta.x - volta.rx + 3, volta.z - volta.rz + 3],
    [volta.x + volta.rx - 3, volta.z - volta.rz + 3],
    [volta.x - volta.rx + 3, volta.z + volta.rz - 3],
    [volta.x + volta.rx - 3, volta.z + volta.rz - 3]
  ] as Ponto[]) {
    if (livre([x, z])) coqueiros.push([x, z])
  }

  const postes: Ponto[] = []
  for (const z of de(10, praca.z0 - 8, 25)) {
    postes.push([0.45, z], [corredor - 0.45, z + 12.5])
  }
  const bancos: [number, number, number][] = [
    [volta.x - 5, volta.z - volta.rz + 1.6, 0],
    [volta.x + 5, volta.z - volta.rz + 1.6, 0],
    [volta.x - 5, volta.z + volta.rz - 1.6, Math.PI],
    [volta.x + 5, volta.z + volta.rz - 1.6, Math.PI]
  ]

  return {
    largura,
    frente,
    comprimento,
    guaritaZ: g,
    perto: -14,
    estrada: { z0: -11, z1: -3.5 },
    rua,
    corredor,
    fimDaRua: praca.z0,
    canteiro: { x0: corredor, x1: corredor + 1, z0, z1 },
    vagas,
    ocupadas: vagas.map((_, i) => i).filter((i) => [1, 2, 5, 9].includes(i % 11)),
    passeio: { x0: corredor + 1 + USUAL.vaga.comprimento, x1: comercio.x0, z0, z1 },
    comercio,
    lojas,
    telhado,
    jardim,
    canteiroDaGuarita,
    guarita,
    deck,
    pergolado,
    churrasqueira,
    mesas,
    quadras,
    faixaLotes: { x0: corredor, x1: corredor + dados.profundidade },
    lotes,
    praca,
    volta,
    torres,
    quiosque,
    balanco,
    pergoladoDaPraca,
    arvores,
    coqueiros,
    arbustos,
    postes,
    bancos
  }
}

/** The land inside the walls, in square metres */
export function areaDaPlanta(p: PlantaEscala): number {
  return p.frente * p.guaritaZ + p.largura * (p.comprimento - p.guaritaZ)
}

/** The scale of the sheet: 1:500, or smaller for a land too long for a PDF page */
export function escalaDaFolha(p: PlantaEscala): number {
  const escalas = [500, 750, 1000, 1500, 2000, 2500, 5000, 10000, 20000]
  return escalas.find((e) => ((p.comprimento - p.perto) * 1000) / e <= 4600) ?? 50000
}

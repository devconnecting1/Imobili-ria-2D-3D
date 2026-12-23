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
/** a tree, palm or bush: where it stands and how far its crown reaches */
export type Copa = [x: number, z: number, raio: number]

export interface Circulo {
  x: number
  z: number
  r: number
}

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
  /** the walking loop of the square: its middle and outer radii */
  volta: { x: number; z: number; rx: number; rz: number }
  /** the path from the street into the loop: up beside the wall, then across */
  entrada: [Retangulo, Retangulo]
  parquinho: Retangulo
  torres: Ponto[]
  gangorras: Ponto[]
  giras: Ponto[]
  balancos: Retangulo[]
  quiosques: Retangulo[]
  pergoladosDaPraca: Retangulo[]
  mesasDaPraca: Ponto[]
  convivencias: Circulo[]
  floreiras: Circulo[]
  arvores: Copa[]
  coqueiros: Copa[]
  arbustos: Copa[]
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
  quadra: { largura: 11, comprimento: 20 }
}

/** Width of the walking loop of the square */
export const PISTA_DA_PRACA = 2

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
  /** the planted strip between the sidewalk and the parking */
  const faixaVerde = 2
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
  const vagaX = corredor + faixaVerde
  const comercio = { x0: Math.max(vagaX + USUAL.vaga.comprimento + 2, frente - USUAL.fundoDaSala - 1), x1: frente - 1, z0, z1 }
  const comercioX = (parte: number) => comercio.x0 + (comercio.x1 - comercio.x0) * parte
  const lojas = Array.from({ length: salas }, (_, i) => ({
    x0: comercio.x0,
    x1: comercio.x1,
    z0: z0 + i * USUAL.sala,
    z1: z0 + (i + 1) * USUAL.sala
  }))
  const vagas = Array.from({ length: Math.floor((z1 - z0) / USUAL.vaga.largura) }, (_, i) => ({
    x0: vagaX,
    x1: vagaX + USUAL.vaga.comprimento,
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

  // two courts side by side, with room for planting between them and the walls
  const meioDoLazer = corredor + (largura - corredor) / 2
  const vao = 1.2
  const metade = (largura - corredor - vao) / 2
  const quadraX = Math.min(USUAL.quadra.largura, Math.max(8, metade - 3.4), metade - 0.2)
  const quadras = [-1, 1].map((lado) => ({
    x0: meioDoLazer + (lado < 0 ? -quadraX - vao / 2 : vao / 2),
    x1: meioDoLazer + (lado < 0 ? -vao / 2 : quadraX + vao / 2),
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

  const passeio = { x0: vagaX + USUAL.vaga.comprimento, x1: comercio.x0, z0, z1 }
  const canteiro = { x0: corredor, x1: vagaX, z0, z1 }
  const jardim = { x0: corredor, x1: frente - 0.5, z0: (salas ? z1 : z0) + 3, z1: Math.max((salas ? z1 : z0) + 3, g - 12) }
  const canteiroDaGuarita = { x0: corredor + 0.6, x1: corredor + 9, z0: g - 10, z1: g - 6.5 }
  const guarita = { x0: corredor + 1, x1: corredor + 8, z0: g - 6, z1: g - 1 }
  const faixaLotes = { x0: corredor, x1: corredor + dados.profundidade }
  const lazerDaPraca = montarPraca(praca, rua)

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
    canteiro,
    vagas,
    ocupadas: vagas.map((_, i) => i).filter((i) => [1, 2, 5, 9].includes(i % 11)),
    passeio,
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
    faixaLotes,
    lotes,
    praca,
    ...lazerDaPraca,
    ...plantar({
      corredor,
      frente,
      largura,
      comprimento,
      g,
      inicioDosLotes,
      canteiro,
      jardim,
      canteiroDaGuarita,
      quadraX0: quadras[0].x0,
      praca,
      lazer: lazerDaPraca,
      // nothing grows on what is built or paved
      construido: [
        { x0: 0, x1: corredor, z0: -20, z1: praca.z0 },
        ...vagas,
        passeio,
        comercio,
        guarita,
        deck,
        ...quadras,
        { ...faixaLotes, z0: inicioDosLotes, z1: fimDosLotes },
        ...lazerDaPraca.entrada,
        lazerDaPraca.parquinho,
        ...lazerDaPraca.quiosques,
        ...lazerDaPraca.pergoladosDaPraca
      ]
    }),
    postes: de(10, praca.z0 - 8, 25).flatMap((z): Ponto[] => [
      [0.45, z],
      [corredor - 0.45, z + 12.5]
    ])
  }
}

/** How far out of an ellipse a point is: 1 is on its edge */
const naElipse = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) =>
  Math.hypot((x - cx) / rx, (z - cz) / rz)

const cantos = ({ x0, x1, z0, z1 }: Retangulo): Ponto[] => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1]
]

/**
 * The square: a walking loop, a playground in its middle, a gazebo behind it and
 * a gathering place before it, a pergola and picnic tables in the far corners.
 * A square too small for one of them goes without it.
 */
function montarPraca(praca: Retangulo, rua: { x0: number; x1: number }) {
  const largura = praca.x1
  const fundo = praca.z1 - praca.z0
  const cx = largura / 2
  const cz = (praca.z0 + praca.z1) / 2
  const volta = { x: cx, z: cz, rx: Math.min(largura / 2 - 5, 16), rz: Math.min(fundo / 2 - 4.5, 26) }
  // the free ground inside the loop
  const a = volta.rx - PISTA_DA_PRACA
  const b = volta.rz - PISTA_DA_PRACA
  const dentroDaVolta = (r: Retangulo) => cantos(r).every(([x, z]) => naElipse(x, z, cx, cz, a, b) <= 0.95)
  const foraDaVolta = (r: Retangulo) =>
    cantos(r).every(([x, z]) => naElipse(x, z, cx, cz, volta.rx, volta.rz) >= 1.08)

  const meiaLargura = Math.min(8, a * 0.68)
  const meioFundo = Math.min(7.5, b * 0.7)
  const parquinho = { x0: cx - meiaLargura, x1: cx + meiaLargura, z0: cz - meioFundo, z1: cz + meioFundo }
  const w = meiaLargura * 2
  const d = meioFundo * 2
  const torres: Ponto[] =
    w >= 10 && d >= 7
      ? [
          [cx - w * 0.27, cz + 0.5],
          [cx + w * 0.27, cz + 0.5]
        ]
      : [[cx, cz]]
  const balancos = d >= 11 && w >= 10 ? [{ x0: cx - 4.5, x1: cx + 4.5, z0: parquinho.z1 - 3, z1: parquinho.z1 - 1.4 }] : []
  const gangorras: Ponto[] =
    d >= 11 && w >= 12
      ? [
          [cx - w * 0.27, parquinho.z0 + 1.5],
          [cx + w * 0.27, parquinho.z0 + 1.5]
        ]
      : []
  const giras: Ponto[] = d >= 9 ? [[cx, cz - 2.2]] : []

  const quiosques = [{ x0: cx - 5, x1: cx + 5, z0: parquinho.z1 + 2.5, z1: parquinho.z1 + 10 }].filter(dentroDaVolta)
  const convivencias = [{ x: cx, z: parquinho.z0 - 7, r: 4.5 }].filter(
    (c) => c.z - c.r >= cz - b + 0.3 && c.r <= a - 1
  )
  const pergoladosDaPraca = [{ x0: largura - 10, x1: largura - 1.8, z0: praca.z1 - 7.2, z1: praca.z1 - 1.8 }].filter(
    (r) => r.x0 > 1 && r.z0 > praca.z0 + 2 && foraDaVolta(r)
  )
  const mesasDaPraca = (
    [
      [4.2, praca.z1 - 4.2],
      [8.4, praca.z1 - 4],
      [4, praca.z1 - 8.6]
    ] as Ponto[]
  ).filter(([x, z]) => z > praca.z0 + 4 && foraDaVolta({ x0: x - 1.9, x1: x + 1.9, z0: z - 1.9, z1: z + 1.9 }))

  const raio = Math.min(1.5, a * 0.14)
  const floreiras = (
    [
      [-a * 0.56, b * 0.68],
      [a * 0.56, b * 0.68],
      [-a * 0.56, -b * 0.68],
      [a * 0.56, -b * 0.68],
      // beside the playground, where there is room
      ...(a - meiaLargura >= 3.6 ? [[-(a - 1.9), 0], [a - 1.9, 0]] : [])
    ] as Ponto[]
  )
    .map(([dx, dz]) => ({ x: cx + dx, z: cz + dz, r: raio }))
    .filter(
      (f) =>
        naElipse(f.x, f.z, cx, cz, a, b) < 1 &&
        ![parquinho, ...quiosques].some((r) => toca([f.x, f.z, f.r], r)) &&
        !convivencias.some((c) => Math.hypot(f.x - c.x, f.z - c.z) < f.r + c.r)
    )

  // benches along the inside of the loop and around the gathering place, all facing in
  const virado = (x: number, z: number, paraX: number, paraZ: number): [number, number, number] => [
    x,
    z,
    Math.atan2(paraX - x, paraZ - z)
  ]
  const bancos = [
    ...[-25, 25, 60, 120, 155, 205, 240, 300]
      .map((grau) => (grau * Math.PI) / 180)
      .map((t) => virado(cx + Math.cos(t) * (a - 0.7), cz + Math.sin(t) * (b - 0.7), cx, cz))
      .filter(
        ([x, z]) =>
          ![parquinho, ...quiosques].some((r) => toca([x, z, 1], r)) &&
          ![...floreiras, ...convivencias].some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 0.9)
      ),
    ...convivencias.flatMap((c) =>
      [45, 135, 225, 315]
        .map((grau) => (grau * Math.PI) / 180)
        .map((t) => virado(c.x + Math.cos(t) * (c.r - 0.8), c.z + Math.sin(t) * (c.r - 0.8), c.x, c.z))
    )
  ]

  // it meets the loop on its lower left
  const chegada = (207 * Math.PI) / 180
  const xDaPista = cx + Math.cos(chegada) * (volta.rx - PISTA_DA_PRACA / 2)
  const zDaPista = cz + Math.sin(chegada) * (volta.rz - PISTA_DA_PRACA / 2)
  const [x0, x1] = [rua.x0 + 1.5, rua.x1 - 1.5]
  const z1 = Math.max(praca.z0 + 3, zDaPista + 1.5)
  const entrada: [Retangulo, Retangulo] = [
    { x0, x1, z0: praca.z0, z1 },
    { x0, x1: Math.max(x1, xDaPista), z0: z1 - 3, z1 }
  ]

  return {
    volta,
    entrada,
    parquinho,
    torres,
    gangorras,
    giras,
    balancos,
    quiosques,
    pergoladosDaPraca,
    mesasDaPraca,
    convivencias,
    floreiras,
    bancos
  }
}

/** Whether a crown, or any circle, reaches into a rectangle */
function toca([x, z, raio]: Copa, r: Retangulo): boolean {
  const dx = x - Math.min(Math.max(x, r.x0), r.x1)
  const dz = z - Math.min(Math.max(z, r.z0), r.z1)
  return dx * dx + dz * dz < raio * raio
}

interface Terreno {
  corredor: number
  frente: number
  largura: number
  comprimento: number
  g: number
  inicioDosLotes: number
  canteiro: Retangulo
  jardim: Retangulo
  canteiroDaGuarita: Retangulo
  quadraX0: number
  praca: Retangulo
  lazer: ReturnType<typeof montarPraca>
  construido: Retangulo[]
}

/**
 * Where the trees, palms and bushes go. A crown that would be drawn over a
 * wall, a building, a court, a parking bay or a path is left out, and no bush
 * hides under another crown.
 */
function plantar(t: Terreno) {
  const arvores: Copa[] = []
  const coqueiros: Copa[] = []
  const arbustos: Copa[] = []
  const { volta, mesasDaPraca, floreiras, convivencias, bancos } = t.lazer

  const livre = (copa: Copa) => {
    const [x, z, raio] = copa
    const parede = z < t.g ? t.frente : t.largura
    if (x - raio < 0 || x + raio > parede || z - raio < 0 || z + raio > t.comprimento) return false
    if (t.construido.some((r) => toca(copa, r))) return false
    const redondos = [
      ...floreiras,
      ...convivencias,
      ...mesasDaPraca.map(([mx, mz]) => ({ x: mx, z: mz, r: 1.9 })),
      ...bancos.map(([bx, bz]) => ({ x: bx, z: bz, r: 0.9 }))
    ]
    if (redondos.some((c) => Math.hypot(x - c.x, z - c.z) < raio + c.r)) return false
    if (z + raio < t.praca.z0) return true
    // wholly inside the walking loop or wholly outside it
    const borda = Array.from({ length: 16 }, (_, i): Ponto => {
      const angulo = (i / 16) * Math.PI * 2
      return [x + Math.cos(angulo) * raio, z + Math.sin(angulo) * raio]
    })
    const dentro = borda.every(
      ([bx, bz]) =>
        naElipse(bx, bz, volta.x, volta.z, volta.rx - PISTA_DA_PRACA, volta.rz - PISTA_DA_PRACA) <= 1
    )
    return dentro || borda.every(([bx, bz]) => naElipse(bx, bz, volta.x, volta.z, volta.rx, volta.rz) >= 1)
  }
  const por = (lista: Copa[], x: number, z: number, raio: number) => {
    if (raio >= 0.45 && livre([x, z, raio])) lista.push([x, z, raio])
  }
  /** a bush, only where no other crown is */
  const moita = (x: number, z: number, raio: number) => {
    const perto = [...arvores, ...coqueiros, ...arbustos]
    if (perto.every(([px, pz, pr]) => Math.hypot(x - px, z - pz) >= raio + pr)) por(arbustos, x, z, raio)
  }

  // the planted strip between the sidewalk and the parking
  const { canteiro, jardim, canteiroDaGuarita, praca } = t
  const eixo = (canteiro.x0 + canteiro.x1) / 2
  const meia = (canteiro.x1 - canteiro.x0) / 2
  for (const z of de(canteiro.z0 + 5, canteiro.z1 - 3, 10)) por(coqueiros, eixo, z, meia - 0.05)
  for (const z of de(canteiro.z0 + 1, canteiro.z1 - 1, 2.5)) moita(eixo, z, 0.5)

  // the garden before the gatehouse
  for (const z of de(jardim.z0 + 3, jardim.z1 - 7, 8)) {
    por(coqueiros, jardim.x0 + 3, z, 1.6)
    por(coqueiros, jardim.x1 - 3, z + 4, 1.6)
    por(arvores, jardim.x1 - 8, z + 1, 1.8)
    for (const x of de(jardim.x0 + 5, jardim.x1 - 5, 3)) moita(x, z + ((x * 7) % 5) - 1, 0.55)
  }
  for (const x of de(canteiroDaGuarita.x0 + 1, canteiroDaGuarita.x1 - 1, 1.6)) {
    moita(x, (canteiroDaGuarita.z0 + canteiroDaGuarita.z1) / 2, 0.6)
  }

  // small palms on both sides of the leisure ground, clear of the deck and the courts
  const folga = t.quadraX0 - t.corredor
  const raio = Math.min(1.5, folga / 2 - 0.1)
  for (const z of de(t.g + 4, t.inicioDosLotes - 4, 6)) {
    por(coqueiros, t.corredor + folga / 2, z, raio)
    por(coqueiros, t.largura - folga / 2, z + 2, raio)
    moita(t.corredor + folga / 2, z + 3, 0.5)
    moita(t.largura - folga / 2, z + 5, 0.5)
  }

  // the square: a frame of trees and palms, shade inside the loop, bushes in the corners
  const repartir = (de: number, ate: number, passo: number) => {
    const partes = Math.max(1, Math.round((ate - de) / passo))
    return Array.from({ length: partes + 1 }, (_, i) => de + ((ate - de) * i) / partes)
  }
  const moldura: Ponto[] = [
    ...repartir(2.2, t.largura - 2.2, 4.6).flatMap((x): Ponto[] => [
      [x, praca.z1 - 2.2],
      [x, praca.z0 + 2.2]
    ]),
    ...repartir(praca.z0 + 6.8, praca.z1 - 6.8, 4.6).flatMap((z): Ponto[] => [
      [2.2, z],
      [t.largura - 2.2, z]
    ])
  ]
  moldura.forEach(([x, z], i) => {
    if (i % 5 === 2) por(coqueiros, x, z, 1.7)
    else por(arvores, x, z, 1.8)
  })
  for (const x of [7, t.largura - 7]) {
    for (const z of [praca.z0 + 7.5, praca.z1 - 10.5]) por(coqueiros, x, z, 1.7)
  }
  for (const [lx, lz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ]) {
    por(arvores, volta.x + lx * (volta.rx - PISTA_DA_PRACA) * 0.7, volta.z + lz * (volta.rz - PISTA_DA_PRACA) * 0.42, 1.6)
  }
  // bushes fill the ground outside the loop and line its inner side
  de(praca.z0 + 3, praca.z1 - 3, 1.7).forEach((z, j) => {
    de(2.6, t.largura - 2.6, 1.7).forEach((x, i) => {
      if ((i + j) % 2 === 0 && naElipse(x, z, volta.x, volta.z, volta.rx, volta.rz) >= 1.08) moita(x, z, 0.65)
    })
  })
  for (let grau = 0; grau < 360; grau += 9) {
    const angulo = (grau * Math.PI) / 180
    moita(
      volta.x + Math.cos(angulo) * (volta.rx - PISTA_DA_PRACA - 0.9),
      volta.z + Math.sin(angulo) * (volta.rz - PISTA_DA_PRACA - 0.9),
      0.55
    )
  }

  return { arvores, coqueiros, arbustos }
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

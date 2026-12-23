import type { Loteamento } from './linear'

/**
 * The same development as the flat drawing, but measured: metres, x across the
 * land and z along it, starting where the land meets the public road.
 */

export interface Faixa {
  x0: number
  x1: number
}

export interface Trecho {
  z0: number
  z1: number
}

export interface LoteEmMetros extends Trecho {
  numero: number
  /** which of the app's houses stands on the lot, if any */
  casa: number | null
}

export interface Planta3D {
  largura: number
  comprimento: number
  calcadaEsquerda: Faixa
  rua: Faixa
  calcadaDireita: Faixa
  faixaLotes: Faixa
  /** z of the public road (its axis) */
  estrada: number
  guarita: number
  comercio: Trecho
  /** where the shops stand across the land, or null when there is no room */
  lojas: Faixa | null
  deck: Trecho
  lazer: Trecho
  lotes: LoteEmMetros[]
  praca: Trecho
}

/** How many ready-made houses of the app take turns on the lots */
export const CASAS = 3

/** Houses need this much lot to stand without touching the neighbour */
export const FRENTE_MINIMA = 10
export const FUNDO_MINIMO = 18

/** Which lots get a house: a few, spread along the street, the rest stay free */
export function casaDoLote(indice: number): number | null {
  const posicao = indice % 10
  const ordem = posicao === 1 ? 0 : posicao === 2 ? 1 : posicao === 6 ? 2 : null
  if (ordem === null) return null
  return (ordem + Math.floor(indice / 10)) % CASAS
}

export function plantaEmMetros(dados: Loteamento): Planta3D {
  const calcadaEsquerda = { x0: 0.3, x1: 2 }
  const rua = { x0: 2, x1: 10 }
  const calcadaDireita = { x0: 10, x1: 12 }
  const faixaLotes = { x0: 12, x1: 12 + dados.profundidade }
  const largura = faixaLotes.x1 + 0.6

  const guarita = Math.min(400, Math.max(40, dados.ateGuarita))
  // same order as the flat drawing: shops and parking up to the gatehouse,
  // then the barbecue deck, the courts and the lots
  const comercio = { z0: 8, z1: guarita - 8 }
  const deck = { z0: guarita + 8, z1: guarita + 24 }
  const lazer = { z0: guarita + 28, z1: guarita + 50 }

  const fundoDasLojas = faixaLotes.x1 - 0.2
  const frenteDasLojas = Math.max(faixaLotes.x0 + 6, fundoDasLojas - 12)
  const lojas =
    comercio.z1 - comercio.z0 >= 14 && fundoDasLojas - frenteDasLojas >= 7
      ? { x0: frenteDasLojas, x1: fundoDasLojas }
      : null

  const primeiro = lazer.z1 + 4
  const cabeCasa = dados.frente >= FRENTE_MINIMA && dados.profundidade >= FUNDO_MINIMO
  const lotes = Array.from({ length: dados.lotes }, (_, i) => ({
    numero: i + 1,
    z0: primeiro + i * dados.frente,
    z1: primeiro + (i + 1) * dados.frente,
    casa: cabeCasa ? casaDoLote(i) : null
  }))
  const fimDosLotes = primeiro + dados.lotes * dados.frente
  const praca = { z0: fimDosLotes + 3, z1: fimDosLotes + 43 }

  return {
    largura,
    comprimento: praca.z1 + 5,
    calcadaEsquerda,
    rua,
    calcadaDireita,
    faixaLotes,
    estrada: -7,
    guarita,
    comercio,
    lojas,
    deck,
    lazer,
    lotes,
    praca
  }
}

/**
 * Cuts the plan seen from above into rows of similar length, so that a long
 * narrow land stays readable in one picture. A lot is never cut in two.
 */
export function linhasDaPlanta(planta: Planta3D, quantas: number): Trecho[] {
  const inicio = planta.estrada - 6
  const fim = planta.comprimento + 3
  const cortes = [...planta.lotes.map((lote) => lote.z0), planta.praca.z0 - 2]
  // between shops, for a long stretch before the gatehouse
  for (let z = planta.comercio.z0 + 12; z < planta.comercio.z1; z += 12) cortes.push(z)

  const linhas: Trecho[] = []
  let z0 = inicio
  for (let i = 1; i < quantas; i++) {
    const ideal = inicio + ((fim - inicio) * i) / quantas
    const depois = cortes.filter((corte) => corte > z0 + 1 && corte < fim - 1)
    if (!depois.length) break
    const corte = depois.reduce((a, b) => (Math.abs(b - ideal) < Math.abs(a - ideal) ? b : a))
    linhas.push({ z0, z1: corte })
    z0 = corte
  }
  linhas.push({ z0, z1: fim })
  return linhas
}

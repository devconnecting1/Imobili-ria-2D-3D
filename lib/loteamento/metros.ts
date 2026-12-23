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

/** What the plan shows from the public road to past the square */
export function terrenoInteiro(planta: Planta3D): Trecho {
  return { z0: planta.estrada - 6, z1: planta.comprimento + 3 }
}

/** What a row of the plan holds, to say it in its heading */
export function conteudoDoTrecho(planta: Planta3D, { z0, z1 }: Trecho) {
  const tem = (area: Trecho) => Math.min(z1, area.z1) - Math.max(z0, area.z0) > 1
  const lotes = planta.lotes.filter((l) => (l.z0 + l.z1) / 2 >= z0 && (l.z0 + l.z1) / 2 < z1)
  return {
    entrada: z0 <= 0 && z1 > 0,
    comercio: planta.lojas !== null && tem(planta.comercio),
    lazer: tem({ z0: planta.deck.z0, z1: planta.lazer.z1 }),
    lotes: lotes.length ? { de: lotes[0].numero, ate: lotes[lotes.length - 1].numero } : null,
    praca: tem(planta.praca)
  }
}

/**
 * Cuts the plan seen from above into rows of the same length, so that a long
 * narrow land stays readable in one picture and the rows line up. A lot is never
 * cut in two: the middle rows end between lots, and the first and last ones are
 * stretched over the empty ground outside the land to match them.
 */
export function linhasDaPlanta(planta: Planta3D, quantas: number): Trecho[] {
  const { z0: inicio, z1: fim } = terrenoInteiro(planta)
  const candidatos = [...planta.lotes.map((lote) => lote.z0), planta.praca.z0 - 2]
  // between shops, for a long stretch before the gatehouse
  for (let z = planta.comercio.z0 + 12; z < planta.comercio.z1; z += 12) candidatos.push(z)
  const cortes = [...new Set(candidatos)]
    .filter((corte) => corte > inicio + 1 && corte < fim - 1)
    .sort((a, b) => a - b)
  const linhas = Math.min(quantas, cortes.length + 1)
  if (linhas < 2) return [{ z0: inicio, z1: fim }]

  // tries every way of cutting, which is quick for the few rows of a picture:
  // first the middle rows as long as the longest, then the shortest rows
  let melhor = { cortes: [] as number[], sobra: Infinity, maior: Infinity }
  const tentar = (de: number, escolhidos: number[]) => {
    if (escolhidos.length === linhas - 1) {
      const pontas = [inicio, ...escolhidos, fim]
      const tamanhos = pontas.slice(1).map((ate, i) => ate - pontas[i])
      const maior = Math.max(...tamanhos)
      const sobra = tamanhos.slice(1, -1).reduce((total, t) => total + maior - t, 0)
      if (sobra < melhor.sobra || (sobra === melhor.sobra && maior < melhor.maior)) {
        melhor = { cortes: escolhidos, sobra, maior }
      }
      return
    }
    for (let i = de; i < cortes.length; i++) tentar(i + 1, [...escolhidos, cortes[i]])
  }
  tentar(0, [])

  const { maior } = melhor
  const primeiro = melhor.cortes[0]
  const ultimo = melhor.cortes[melhor.cortes.length - 1]
  const pontas = [primeiro - maior, ...melhor.cortes, ultimo + maior]
  return pontas.slice(1).map((z1, i) => ({ z0: pontas[i], z1 }))
}

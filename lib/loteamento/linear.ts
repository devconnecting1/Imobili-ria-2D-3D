/**
 * A long, narrow development with one access street: the public road at one
 * end, the street along one side, the leisure area after the gatehouse, the
 * numbered lots and a square at the far end.
 *
 * Only made-up data lives here. A client's own project goes in the link
 * (after the `#`), which the browser never sends to a server.
 */
export interface Loteamento {
  nome: string
  local: string
  /** the public road at the entrance */
  entrada: string
  /** how many lots */
  lotes: number
  /** lot width along the street, in metres */
  frente: number
  /** lot depth, in metres */
  profundidade: number
  /** metres from the public road to the gatehouse */
  ateGuarita: number
  /** total land area in square metres; 0 leaves it out */
  area: number
}

export const EXEMPLO: Loteamento = {
  nome: 'Residencial Jardim dos Ipês',
  local: 'Boa Vista · CE',
  entrada: 'Estrada da Boa Vista',
  lotes: 28,
  frente: 10,
  profundidade: 25,
  ateGuarita: 100,
  area: 16000
}

const MAX_TEXT = 60

function texto(value: string | null): string {
  return (value ?? '').trim().slice(0, MAX_TEXT)
}

function numero(value: string | null, padrao: number, min: number, max: number): number {
  const n = Number((value ?? '').replace(',', '.'))
  if (!value || !Number.isFinite(n)) return padrao
  return Math.min(max, Math.max(min, n))
}

/** Reads a project from the part of the address after `#`. */
export function lerLoteamento(hash: string): Loteamento {
  const dados = new URLSearchParams(hash.replace(/^#/, ''))
  const nome = texto(dados.get('nome'))
  if (!nome) return EXEMPLO
  return {
    nome,
    // nothing of the example may show up on someone's own project
    local: texto(dados.get('local')),
    entrada: texto(dados.get('entrada')),
    lotes: Math.round(numero(dados.get('lotes'), EXEMPLO.lotes, 1, 100)),
    frente: numero(dados.get('frente'), EXEMPLO.frente, 4, 100),
    profundidade: numero(dados.get('prof'), EXEMPLO.profundidade, 8, 200),
    ateGuarita: numero(dados.get('guarita'), EXEMPLO.ateGuarita, 10, 2000),
    area: numero(dados.get('area'), 0, 0, 10_000_000)
  }
}

/** The part of the address (after `#`) that reads back as this project. */
export function escreverLoteamento(dados: Loteamento): string {
  const campos = new URLSearchParams({
    nome: dados.nome,
    local: dados.local,
    entrada: dados.entrada,
    lotes: String(dados.lotes),
    frente: String(dados.frente),
    prof: String(dados.profundidade),
    guarita: String(dados.ateGuarita)
  })
  if (dados.area > 0) campos.set('area', String(dados.area))
  return `#${campos.toString()}`
}

export function areaDoLote(dados: Loteamento): number {
  return dados.frente * dados.profundidade
}

/** 300 -> "300,00"; 24000 -> "24.000" */
export function formatar(value: number, casas = 2): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas
  })
}

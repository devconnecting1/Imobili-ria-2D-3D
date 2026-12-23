import { describe, expect, test } from 'bun:test'
import { EXEMPLO, lerLoteamento } from './linear'
import { casaDoLote, plantaEmMetros } from './metros'

describe('plantaEmMetros', () => {
  test('keeps the lots at their real size, one after the other', () => {
    const planta = plantaEmMetros(lerLoteamento('#nome=Teste&lotes=40&frente=10&prof=30&guarita=160'))
    expect(planta.lotes).toHaveLength(40)
    expect(planta.lotes.map((l) => l.numero)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1))
    for (const [i, lote] of planta.lotes.entries()) {
      expect(lote.z1 - lote.z0).toBeCloseTo(10)
      if (i) expect(lote.z0).toBeCloseTo(planta.lotes[i - 1].z1)
    }
    expect(planta.faixaLotes.x1 - planta.faixaLotes.x0).toBe(30)
    expect(planta.guarita).toBe(160)
  })

  test('orders the areas from the public road to the square without overlap', () => {
    const planta = plantaEmMetros(EXEMPLO)
    expect(planta.comercio.z1).toBeLessThan(planta.guarita)
    expect(planta.guarita).toBeLessThan(planta.deck.z0)
    expect(planta.deck.z1).toBeLessThan(planta.lazer.z0)
    expect(planta.lazer.z1).toBeLessThan(planta.lotes[0].z0)
    expect(planta.lotes.at(-1)!.z1).toBeLessThan(planta.praca.z0)
    expect(planta.praca.z1).toBeLessThan(planta.comprimento)
  })

  test('puts houses on a few lots only, and none on a lot too small for them', () => {
    const casas = Array.from({ length: 40 }, (_, i) => casaDoLote(i)).filter((c) => c !== null)
    expect(casas).toHaveLength(12)
    expect(new Set(casas)).toEqual(new Set([0, 1, 2]))
    const pequeno = plantaEmMetros(lerLoteamento('#nome=Teste&frente=8&prof=20'))
    expect(pequeno.lotes.every((l) => l.casa === null)).toBe(true)
  })
})

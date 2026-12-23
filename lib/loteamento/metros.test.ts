import test from 'node:test'
import assert from 'node:assert/strict'
import { EXEMPLO, lerLoteamento } from './linear'
import {
  casaDoLote,
  conteudoDoTrecho,
  linhasDaPlanta,
  plantaEmMetros,
  terrenoInteiro
} from './metros'

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`)

test('keeps the lots at their real size, one after the other', () => {
  const planta = plantaEmMetros(lerLoteamento('#nome=Teste&lotes=40&frente=10&prof=30&guarita=160'))
  assert.deepEqual(
    planta.lotes.map((l) => l.numero),
    Array.from({ length: 40 }, (_, i) => i + 1)
  )
  for (const [i, lote] of planta.lotes.entries()) {
    near(lote.z1 - lote.z0, 10)
    if (i) near(lote.z0, planta.lotes[i - 1].z1)
  }
  assert.equal(planta.faixaLotes.x1 - planta.faixaLotes.x0, 30)
  assert.equal(planta.guarita, 160)
})

test('orders the areas from the public road to the square without overlap', () => {
  const planta = plantaEmMetros(EXEMPLO)
  assert.ok(planta.comercio.z1 < planta.guarita)
  assert.ok(planta.guarita < planta.deck.z0)
  assert.ok(planta.deck.z1 < planta.lazer.z0)
  assert.ok(planta.lazer.z1 < planta.lotes[0].z0)
  assert.ok(planta.lotes.at(-1)!.z1 < planta.praca.z0)
  assert.ok(planta.praca.z1 < planta.comprimento)
})

test('puts houses on a few lots only, and none on a lot too small for them', () => {
  const casas = Array.from({ length: 40 }, (_, i) => casaDoLote(i)).filter((c) => c !== null)
  assert.equal(casas.length, 12)
  assert.deepEqual(new Set(casas), new Set([0, 1, 2]))
  const pequeno = plantaEmMetros(lerLoteamento('#nome=Teste&frente=8&prof=20'))
  assert.ok(pequeno.lotes.every((l) => l.casa === null))
})

test('cuts the plan into rows of the same length that never split a lot', () => {
  const planta = plantaEmMetros(lerLoteamento('#nome=Teste&lotes=40&frente=10&prof=30&guarita=160'))
  const linhas = linhasDaPlanta(planta, 3)
  assert.equal(linhas.length, 3)
  // the outer rows are stretched over empty ground, never cut short
  assert.ok(linhas[0].z0 <= planta.estrada - 6)
  assert.ok(linhas[2].z1 >= planta.comprimento + 3)
  for (const [i, linha] of linhas.entries()) {
    near(linha.z1 - linha.z0, linhas[0].z1 - linhas[0].z0)
    if (i) near(linha.z0, linhas[i - 1].z1)
    for (const lote of planta.lotes) {
      assert.ok(!(lote.z0 < linha.z0 - 1e-6 && linha.z0 < lote.z1 - 1e-6), 'a lot is cut')
    }
  }
})

test('says what each row holds, with every lot in one row only', () => {
  const planta = plantaEmMetros(lerLoteamento('#nome=Teste&lotes=40&frente=10&prof=30&guarita=160'))
  const [primeira, segunda, terceira] = linhasDaPlanta(planta, 3).map((linha) =>
    conteudoDoTrecho(planta, linha)
  )
  assert.deepEqual(primeira, {
    entrada: true,
    comercio: true,
    lazer: true,
    lotes: null,
    praca: false
  })
  assert.equal(segunda.lotes!.de, 1)
  assert.equal(terceira.lotes!.de, segunda.lotes!.ate + 1)
  assert.equal(terceira.lotes!.ate, 40)
  assert.equal(terceira.praca, true)
  assert.equal(conteudoDoTrecho(planta, terrenoInteiro(planta)).lotes!.ate, 40)
})

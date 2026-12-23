import test from 'node:test'
import assert from 'node:assert/strict'
import { EXEMPLO, areaDoLote, escreverLoteamento, formatar, lerLoteamento } from './linear'

test('a project comes from the link and takes nothing from the example', () => {
  const dados = lerLoteamento('#nome=Teste&lotes=12&frente=8&prof=20&guarita=50')
  assert.equal(dados.nome, 'Teste')
  assert.equal(dados.lotes, 12)
  assert.equal(areaDoLote(dados), 160)
  assert.equal(dados.local, '')
  assert.equal(dados.entrada, '')
  assert.equal(dados.area, 0)
})

test('without a name, or with bad numbers, the drawing still works', () => {
  assert.equal(lerLoteamento(''), EXEMPLO)
  assert.equal(lerLoteamento('#lotes=5'), EXEMPLO)
  const dados = lerLoteamento(`#nome=${'x'.repeat(200)}&lotes=9999&frente=abc&prof=-3`)
  assert.equal(dados.nome.length, 60)
  assert.equal(dados.lotes, 100)
  assert.equal(dados.frente, EXEMPLO.frente)
  assert.equal(dados.profundidade, 8)
})

test('areas are written the Brazilian way', () => {
  assert.equal(formatar(300), '300,00')
  assert.equal(formatar(24000, 0), '24.000')
})

test('writes a project that reads back the same', () => {
  const outro = { ...EXEMPLO, nome: 'Vila das Palmeiras', lotes: 52, frente: 12.5, area: 0 }
  assert.deepEqual(lerLoteamento(escreverLoteamento(outro)), outro)
})

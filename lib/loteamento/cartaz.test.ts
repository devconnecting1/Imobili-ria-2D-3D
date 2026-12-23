import test from 'node:test'
import assert from 'node:assert/strict'
import { EXEMPLO, lerLoteamento } from './linear'
import { numerosDoCartaz, plantaDoCartaz, quadroDoCartaz } from './cartaz'

const monte = lerLoteamento('#nome=Teste&lotes=40&frente=10&prof=30&guarita=160')

test('lays the areas out from the public road to the square, as on the sheet', () => {
  const p = plantaDoCartaz(monte)
  assert.ok(p.estrada.z1 < 0)
  assert.ok(p.comercio.z1 < p.guarita.z0)
  assert.ok(p.guarita.z1 < p.deck.z0)
  assert.ok(p.deck.z1 < p.quadras[0].z0)
  assert.ok(p.quadras[0].z1 < p.lotes[0].z0)
  assert.ok(p.lotes.at(-1)!.z1 < p.praca.z0)
  assert.ok(p.praca.z1 < p.comprimento)
  // shops on the right edge, parking between them and the street
  assert.ok(p.rua.x1 < p.vagas[0].x0 && p.vagas[0].x1 < p.comercio.x0)
  assert.equal(p.vagas.length, 6)
  assert.equal(p.quadras.length, 2)
  // the front is narrower than the rest of the land
  assert.ok(p.frenteEstreita < p.faixaLotes.x1)
  assert.ok(p.comercio.x1 <= p.frenteEstreita)
})

test('numbers the lots from 1, one strip after the other, however many there are', () => {
  for (const lotes of [1, 28, 40, 100]) {
    const p = plantaDoCartaz({ ...EXEMPLO, lotes })
    assert.deepEqual(
      p.lotes.map((l) => l.numero),
      Array.from({ length: lotes }, (_, i) => i + 1)
    )
    for (const [i, lote] of p.lotes.entries()) {
      assert.ok(lote.z1 > lote.z0)
      if (i) assert.ok(Math.abs(lote.z0 - p.lotes[i - 1].z1) < 1e-9)
    }
  }
})

test('the sheet holds the whole land, standing on the bottom, with room for names', () => {
  for (const lotes of [1, 40, 100]) {
    const p = plantaDoCartaz({ ...EXEMPLO, lotes })
    const q = quadroDoCartaz(p)
    const [xe, yTopo] = q.ponto(0, p.comprimento)
    const [xd, yBase] = q.ponto(p.largura, p.perto)
    assert.ok(xe > q.largura * 0.3 && xd < q.largura * 0.7, 'names fit on both sides')
    assert.ok(yTopo >= q.altura * 0.1 && yBase <= q.altura, 'the land is on the sheet')
    assert.ok(Math.abs(q.ponto(p.largura / 2, 0)[0] - q.largura / 2) < 1e-6)
  }
})

test('numbers take turns across thin strips, so they do not cover each other', () => {
  const p = plantaDoCartaz({ ...EXEMPLO, lotes: 100 })
  const q = quadroDoCartaz(p)
  const colunas = new Set(numerosDoCartaz(p, q.escala, 24).map((n) => n.x))
  assert.ok(colunas.size > 1)
  const poucos = plantaDoCartaz(monte)
  assert.equal(new Set(numerosDoCartaz(poucos, quadroDoCartaz(poucos).escala, 24).map((n) => n.x)).size, 1)
})

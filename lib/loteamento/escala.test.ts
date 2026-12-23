import test from 'node:test'
import assert from 'node:assert/strict'
import { EXEMPLO, lerLoteamento } from './linear'
import { areaDaPlanta, escalaDaFolha, plantaEmEscala, type PlantaEscala, type Retangulo } from './escala'

const monte = lerLoteamento('#nome=Teste&lotes=40&frente=10&prof=30&guarita=160&area=24000')

test('keeps the measures of the project: lots, distance to the gatehouse and total area', () => {
  const p = plantaEmEscala(monte)
  assert.equal(p.lotes.length, 40)
  for (const [i, lote] of p.lotes.entries()) {
    assert.equal(lote.numero, i + 1)
    assert.ok(Math.abs(lote.z1 - lote.z0 - 10) < 1e-9)
  }
  assert.equal(p.faixaLotes.x1 - p.faixaLotes.x0, 30)
  assert.equal(p.guaritaZ, 160)
  assert.ok(p.guarita.z1 <= 160)
  assert.ok(Math.abs(areaDaPlanta(p) - 24000) < 0.01)
  assert.equal(escalaDaFolha(p), 500)
})

test('lays the areas from the public road to the square, as on the art', () => {
  const p = plantaEmEscala(monte)
  assert.ok(p.estrada.z1 < 0)
  assert.ok(p.comercio.z1 < p.jardim.z0)
  assert.ok(p.jardim.z1 <= p.guarita.z0)
  assert.ok(p.guarita.z1 < p.deck.z0)
  assert.ok(p.deck.z1 < p.quadras[0].z0)
  assert.ok(p.quadras[0].z1 < p.lotes[0].z0)
  assert.ok(p.lotes.at(-1)!.z1 < p.praca.z0)
  assert.ok(p.praca.z1 <= p.comprimento)
  // street, parking and shops side by side inside the narrower front
  assert.ok(p.rua.x1 < p.vagas[0].x0 && p.vagas[0].x1 < p.comercio.x0 && p.comercio.x1 < p.frente)
  assert.ok(p.frente < p.largura)
  for (const vaga of p.vagas) {
    assert.ok(Math.abs(vaga.x1 - vaga.x0 - 5) < 1e-9 && Math.abs(vaga.z1 - vaga.z0 - 2.5) < 1e-9)
  }
})

/** How far the crowns reach from the trunk, at the sizes the 3D draws them */
const COPA = { arvores: 2.1, coqueiros: 2.4 }

function dentro(p: PlantaEscala, x: number, z: number, raio: number) {
  const largura = z < p.guaritaZ ? p.frente : p.largura
  return x + raio <= largura + 0.1 && x - raio >= -0.1 && z + raio <= p.comprimento + 0.1
}

test('no tree or palm crown reaches over a wall', () => {
  for (const dados of [monte, EXEMPLO]) {
    const p = plantaEmEscala(dados)
    for (const [x, z] of p.arvores) assert.ok(dentro(p, x, z, COPA.arvores), `tree at ${x}, ${z}`)
    for (const [x, z] of p.coqueiros) {
      // the palms beside the street may lean over it, never over a wall on the right
      assert.ok(x + COPA.coqueiros <= (z < p.guaritaZ ? p.frente : p.largura) + 0.1, `palm at ${x}, ${z}`)
    }
  }
})

test('stays well formed with very few, very many or odd measures', () => {
  const casos = [
    { ...EXEMPLO, lotes: 1, area: 0 },
    { ...EXEMPLO, lotes: 100 },
    { ...EXEMPLO, ateGuarita: 10, area: 0 },
    { ...EXEMPLO, ateGuarita: 2000, profundidade: 200, frente: 100, lotes: 100 },
    { ...EXEMPLO, profundidade: 8, frente: 4, area: 1 }
  ]
  for (const dados of casos) {
    const p = plantaEmEscala(dados)
    const partes: Retangulo[] = [...p.vagas, ...p.lojas, ...p.quadras, p.deck, p.guarita, p.jardim, p.praca]
    for (const r of partes) assert.ok(r.x1 >= r.x0 && r.z1 >= r.z0, JSON.stringify([dados.lotes, r]))
    assert.ok(p.comprimento > p.lotes.at(-1)!.z1)
    assert.ok(((p.comprimento - p.perto) * 1000) / escalaDaFolha(p) <= 4600)
  }
})

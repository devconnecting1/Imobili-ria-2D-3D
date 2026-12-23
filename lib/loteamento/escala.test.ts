import test from 'node:test'
import assert from 'node:assert/strict'
import { EXEMPLO, lerLoteamento } from './linear'
import { areaDaPlanta, escalaDaFolha, plantaEmEscala, type Copa, type PlantaEscala, type Retangulo } from './escala'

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

const copas = (p: PlantaEscala): Copa[] => [...p.arvores, ...p.coqueiros, ...p.arbustos]

/** How deep a crown reaches into a rectangle */
function invade([x, z, raio]: Copa, r: Retangulo) {
  return raio - Math.hypot(x - Math.min(Math.max(x, r.x0), r.x1), z - Math.min(Math.max(z, r.z0), r.z1))
}

test('nothing planted is drawn over a wall, a court, the deck, a parking bay, a building or a path', () => {
  const casos = [monte, EXEMPLO, { ...EXEMPLO, profundidade: 8, lotes: 100 }, { ...EXEMPLO, lotes: 1, area: 0 }]
  for (const dados of casos) {
    const p = plantaEmEscala(dados)
    const rua = { x0: 0, x1: p.corredor, z0: p.estrada.z0, z1: p.fimDaRua }
    const construido = [rua, ...p.vagas, p.passeio, p.comercio, p.guarita, p.deck, ...p.quadras, p.parquinho]
    construido.push(...p.entrada, ...p.quiosques, ...p.pergoladosDaPraca, { ...p.faixaLotes, z0: p.lotes[0].z0, z1: p.lotes.at(-1)!.z1 })
    for (const copa of copas(p)) {
      const [x, z, raio] = copa
      const parede = z < p.guaritaZ ? p.frente : p.largura
      assert.ok(x - raio >= -1e-9 && x + raio <= parede + 1e-9, `over a side wall at ${x}, ${z}`)
      assert.ok(z + raio <= p.comprimento + 1e-9, `over the back wall at ${x}, ${z}`)
      for (const r of construido) assert.ok(invade(copa, r) <= 1e-9, `at ${x}, ${z} over ${JSON.stringify(r)}`)
    }
  }
})

test('the square of a large land is full: playground, gazebo, places to sit and flowers', () => {
  const p = plantaEmEscala(monte)
  assert.equal(p.torres.length, 2)
  assert.equal(p.balancos.length, 1)
  assert.equal(p.gangorras.length, 2)
  assert.equal(p.giras.length, 1)
  assert.equal(p.quiosques.length, 1)
  assert.equal(p.pergoladosDaPraca.length, 1)
  assert.equal(p.convivencias.length, 1)
  assert.ok(p.mesasDaPraca.length >= 2)
  assert.ok(p.floreiras.length >= 6)
  assert.ok(p.bancos.length >= 10)
  const naPraca = copas(p).filter(([, z]) => z > p.praca.z0)
  assert.ok(naPraca.length >= 40, `${naPraca.length} plants in the square`)
  for (const r of [p.parquinho, ...p.quiosques, ...p.pergoladosDaPraca]) {
    assert.ok(r.x0 > 0 && r.x1 < p.largura && r.z0 > p.praca.z0 && r.z1 < p.praca.z1, JSON.stringify(r))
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

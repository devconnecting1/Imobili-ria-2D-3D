import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { APARTMENT_TEMPLATES } from '../../lib/apartment-templates'
import { buildRenderRoom, findRooms, type SerializedPlan } from './plan'
import { STAGING } from './staging'

const plan = APARTMENT_TEMPLATES[0].data as SerializedPlan

test('finds the labelled rooms of the template plan', () => {
  const names = findRooms(plan).map((room) => room.name)
  for (const expected of ['Sala', 'Suíte', 'Dormitório', 'Cozinha/Copa']) {
    assert.ok(names.includes(expected), `missing room ${expected} in ${names.join(', ')}`)
  }
})

test('takes the Sala walls, openings and furniture from the plan', () => {
  const room = buildRenderRoom(plan, 'Sala')
  assert.equal(room.name, 'Sala')
  assert.equal(room.walls.length, 6)
  const openings = room.walls.flatMap((wall) => wall.openings.map((opening) => opening.id)).sort()
  assert.deepEqual(openings, [
    'interior-sliding-door',
    'sliding-glass-door',
    'sliding-window',
    'sliding-window',
    'wood-entry-door'
  ])
  assert.deepEqual(room.furniture.map((piece) => piece.def.id).sort(), [
    'area-rug',
    'armchair',
    'coffee-table',
    'plant-pot',
    'sofa-3s',
    'tv-console'
  ])
  assert.deepEqual(room.missing, [])
})

test('doors start at the floor and windows keep their sill', () => {
  const openings = buildRenderRoom(plan, 'Sala').walls.flatMap((wall) => wall.openings)
  for (const opening of openings) {
    if (opening.kind === 'door') assert.equal(opening.sill, 0)
    else assert.ok(opening.sill > 50, `window sill ${opening.sill}`)
  }
})

test('lists pieces that have no realistic model instead of dropping them silently', () => {
  const room = buildRenderRoom(plan, 'Cozinha/Copa')
  assert.ok(room.missing.length > 0)
})

test('every model named by the staging is in public/render3d/models', () => {
  const root = path.resolve(import.meta.dirname, '../..')
  for (const staging of Object.values(STAGING)) {
    const models = [staging.model, ...staging.decor.map((d) => (d.kind === 'model' ? d.model : undefined))]
    for (const model of models.filter(Boolean)) {
      assert.ok(existsSync(path.join(root, 'public/render3d/models', `${model}.glb`)), `missing ${model}.glb`)
    }
  }
})

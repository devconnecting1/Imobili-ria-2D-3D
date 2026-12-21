import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildHumanizedRecommendations,
  classifyRoomZone,
  findRoomLabel,
  formatAreaM2Pt,
  isPointInPolygon,
  polygonAreaM2,
  resolveFloorMaterial
} from './humanized_style'
import { APARTMENT_TEMPLATES } from '../../lib/apartment-templates'

test('classifyRoomZone resolves Brazilian real estate room labels accurately', () => {
  assert.equal(classifyRoomZone('Suíte'), 'bedroom')
  assert.equal(classifyRoomZone('Dormitório'), 'bedroom')
  assert.equal(classifyRoomZone('BWC Suíte'), 'bathroom')
  assert.equal(classifyRoomZone('BWC Social'), 'bathroom')
  assert.equal(classifyRoomZone('Cozinha/Copa'), 'kitchen')
  assert.equal(classifyRoomZone('Serviços'), 'laundry')
  assert.equal(classifyRoomZone('Varanda'), 'balcony')
  assert.equal(classifyRoomZone('CIRC.'), 'circulation')
  assert.equal(classifyRoomZone('Sala'), 'living')
})

test('classifyRoomZone falls back to furniture symbols when labels are missing', () => {
  assert.equal(classifyRoomZone('', ['shower', 'toilet', 'vanity']), 'bathroom')
  assert.equal(classifyRoomZone('', ['washer', 'tank']), 'laundry')
  assert.equal(classifyRoomZone('', ['stove', 'kitchen-sink']), 'kitchen')
  assert.equal(classifyRoomZone('', ['bed', 'wardrobe']), 'bedroom')
  assert.equal(classifyRoomZone('', ['sofa', 'rug']), 'living')
  assert.equal(classifyRoomZone('', ['desk']), 'office')
  assert.equal(classifyRoomZone('', []), 'default')
})

test('resolveFloorMaterial maps dry rooms to oak wood, wet rooms to marble tile, balcony to stone', () => {
  assert.equal(resolveFloorMaterial('living'), 'oak-wood')
  assert.equal(resolveFloorMaterial('bedroom'), 'oak-wood')
  assert.equal(resolveFloorMaterial('circulation'), 'oak-wood')
  assert.equal(resolveFloorMaterial('kitchen'), 'marble-tile')
  assert.equal(resolveFloorMaterial('bathroom'), 'marble-tile')
  assert.equal(resolveFloorMaterial('laundry'), 'marble-tile')
  assert.equal(resolveFloorMaterial('balcony'), 'outdoor-stone')
})

test('isPointInPolygon and findRoomLabel locate labels inside room polygons', () => {
  const room = [
    { x: 0, y: 0 },
    { x: 400, y: 0 },
    { x: 400, y: 300 },
    { x: 0, y: 300 }
  ]
  assert.equal(isPointInPolygon({ x: 200, y: 150 }, room), true)
  assert.equal(isPointInPolygon({ x: 500, y: 150 }, room), false)
  assert.equal(polygonAreaM2(room), 12)
  assert.equal(formatAreaM2Pt(12.345), '12,35 m²')

  const match = findRoomLabel(room, [
    { name: 'Sala', x: 200, y: 150 },
    { name: 'Cozinha', x: 600, y: 150 }
  ])
  assert.equal(match?.name, 'Sala')
})

test('buildHumanizedRecommendations guides empty plan and enriches furnished real estate template', () => {
  const emptyRecs = buildHumanizedRecommendations({
    rooms: [],
    doorCount: 0,
    windowCount: 0,
    furnitureCount: 0,
    showSunlight: true,
    showDimensions: false
  })
  assert.equal(emptyRecs.length, 1)
  assert.equal(emptyRecs[0].action, 'open-templates')

  const tpl = APARTMENT_TEMPLATES[0]
  const furnishedRecs = buildHumanizedRecommendations({
    rooms: [
      {
        corners: [
          { x: 0, y: 0 },
          { x: 400, y: 0 },
          { x: 400, y: 400 },
          { x: 0, y: 400 }
        ],
        areaM2: 23.76,
        label: 'Sala',
        furnitureSymbols: ['sofa', 'rug', 'plant', 'armchair', 'table', 'console'],
        hasWindow: true
      },
      {
        corners: [
          { x: 0, y: 400 },
          { x: 400, y: 400 },
          { x: 400, y: 700 },
          { x: 0, y: 700 }
        ],
        areaM2: 14.96,
        label: 'Cozinha/Copa',
        furnitureSymbols: ['stove', 'kitchen-sink', 'fridge', 'table', 'chair'],
        hasWindow: true
      }
    ],
    doorCount: 9,
    windowCount: 8,
    furnitureCount: 34,
    showSunlight: true,
    showDimensions: false,
    templateRecommendations: tpl.recommendations
  })
  assert.ok(furnishedRecs.length >= 3)
  assert.ok(furnishedRecs.some((r) => r.category === 'material'))
  assert.ok(furnishedRecs.some((r) => r.category === 'lighting'))
  assert.ok(furnishedRecs.some((r) => r.category === 'template'))
})

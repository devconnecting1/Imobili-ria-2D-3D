import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  ARCHITECTURAL_FLOOR_TEXTURES,
  findFloorTextureByUrl,
  getZoneFloorRecommendationPt,
  isFloorRecommendedForZone,
  sortFloorsForZone
} from './floor_catalog'

test('architectural floor catalog provides 10 unique finishes with existing local PNG assets', () => {
  assert.equal(ARCHITECTURAL_FLOOR_TEXTURES.length, 10)
  const ids = new Set(ARCHITECTURAL_FLOOR_TEXTURES.map((f) => f.id))
  assert.equal(ids.size, ARCHITECTURAL_FLOOR_TEXTURES.length)

  const root = process.cwd()
  for (const floor of ARCHITECTURAL_FLOOR_TEXTURES) {
    assert.ok(floor.url.startsWith('/images/floors/'), `${floor.id} must use local /images/floors/ asset`)
    const filePath = path.join(root, 'public', floor.url)
    assert.ok(fs.existsSync(filePath), `Missing floor asset: ${filePath}`)
    assert.ok(fs.statSync(filePath).size > 5000, `Floor asset too small: ${filePath}`)
    assert.ok(floor.scale >= 100 && floor.scale <= 400, `Unexpected floor scale for ${floor.id}`)
    assert.ok(floor.recommendedZones.length > 0, `Missing recommendedZones for ${floor.id}`)
  }
})

test('pt-BR, en, zh, and tw messages contain every floor catalog i18nKey', () => {
  const root = process.cwd()
  const locales = ['pt-BR', 'en', 'zh', 'tw']
  for (const loc of locales) {
    const json = JSON.parse(fs.readFileSync(path.join(root, `messages/${loc}.json`), 'utf8'))
    const floors = json.BluePrint.textureSelector.floors
    for (const floor of ARCHITECTURAL_FLOOR_TEXTURES) {
      assert.ok(
        typeof floors[floor.i18nKey] === 'string' && floors[floor.i18nKey].length > 0,
        `Missing ${loc} translation for floor key "${floor.i18nKey}"`
      )
    }
  }
})

test('zone recommendation sorting prioritizes wet/dry/outdoor finishes correctly', () => {
  const kitchenSorted = sortFloorsForZone('kitchen')
  assert.ok(isFloorRecommendedForZone(kitchenSorted[0], 'kitchen'))
  assert.equal(kitchenSorted[0].wetAreaSafe, true)

  const balconySorted = sortFloorsForZone('balcony')
  assert.ok(balconySorted.slice(0, 3).some((f) => f.id === 'deck-ipe'))
  assert.ok(balconySorted.slice(0, 3).some((f) => f.id === 'basalto-cinza'))

  const bedroomSorted = sortFloorsForZone('bedroom')
  assert.equal(bedroomSorted[0].category, 'madeira')
  assert.ok(bedroomSorted.slice(0, 3).some((f) => f.id === 'laminado-freijo'))

  assert.equal(findFloorTextureByUrl('/images/floors/cimento-queimado.png')?.id, 'cimento-queimado')
  assert.equal(findFloorTextureByUrl('/images/floors/granilite-claro.png')?.id, 'granilite-claro')
  const granilite = findFloorTextureByUrl('/images/floors/granilite-claro.png')!
  assert.ok(isFloorRecommendedForZone(granilite, 'living'))
  assert.ok(isFloorRecommendedForZone(granilite, 'kitchen'))
  assert.ok(isFloorRecommendedForZone(granilite, 'bathroom'))
  assert.equal(granilite.wetAreaSafe, true)
  assert.ok(getZoneFloorRecommendationPt('bathroom').includes('umidade'))
  assert.ok(getZoneFloorRecommendationPt('bathroom').includes('granilite claro'))
  assert.ok(getZoneFloorRecommendationPt('balcony').includes('deck ipê'))
})

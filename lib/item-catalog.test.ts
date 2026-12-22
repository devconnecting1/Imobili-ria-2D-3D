import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { ITEMS } from '../src/constants'
import { PROCEDURAL_FURNITURE_CATALOG } from '../src/loaders/furniture_catalog'
import { PROCEDURAL_OPENING_CATALOG } from '../src/loaders/opening_catalog'

test('the add-items list offers every model the project draws itself', () => {
  const listed = new Set(ITEMS.map((item) => item.model))
  const own = [
    ...Object.values(PROCEDURAL_FURNITURE_CATALOG),
    ...Object.values(PROCEDURAL_OPENING_CATALOG)
  ]
  assert.deepEqual(
    own.filter((def) => !listed.has(def.modelUrl)).map((def) => def.id),
    []
  )
})

test('every listed item has its own key and a name in every language', () => {
  assert.equal(new Set(ITEMS.map((item) => item.key)).size, ITEMS.length)
  for (const locale of ['en', 'pt-BR', 'tw', 'zh']) {
    const file = path.join(process.cwd(), 'messages', `${locale}.json`)
    const { items } = JSON.parse(fs.readFileSync(file, 'utf8')).BluePrint
    const missing = ITEMS.filter((item) => {
      const label = item.key.split('.').reduce((node, part) => node?.[part], items)
      return typeof label !== 'string' || !items.categories[item.category]
    })
    assert.deepEqual(missing.map((item) => item.key), [], `missing labels in ${locale}`)
  }
})

test('nothing in the add-items list is loaded from another server', () => {
  const outside = ITEMS.filter(
    (item) => !item.model.startsWith('procedural://') || /^https?:/.test(item.image)
  )
  assert.deepEqual(outside.map((item) => item.key), [])
})

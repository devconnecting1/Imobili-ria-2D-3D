import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { computeTopDownBounds, computeTopDownPerspectiveHeight } from './topdown_renderer'

test('computeTopDownBounds returns tightly padded aspect-locked orthographic dimensions', () => {
  assert.equal(computeTopDownBounds([]), null)
  assert.equal(computeTopDownBounds([{ x: 0, y: 0 }, { x: 100, y: 0 }]), null)

  const bounds = computeTopDownBounds(
    [
      { x: 0, y: 0 },
      { x: 920, y: 0 },
      { x: 920, y: 880 },
      { x: 0, y: 880 }
    ],
    { paddingCm: 20, maxDimensionPx: 1680, maxPxPerCm: 2.2 }
  )
  assert.ok(bounds)
  assert.equal(bounds.minX, -20)
  assert.equal(bounds.maxX, 940)
  assert.equal(bounds.minZ, -20)
  assert.equal(bounds.maxZ, 900)
  assert.equal(bounds.spanX, 960)
  assert.equal(bounds.spanZ, 920)
  assert.equal(bounds.centerX, 460)
  assert.equal(bounds.centerZ, 440)
  assert.ok(bounds.widthPx <= 1680 && bounds.heightPx <= 1680)

  const worldAspect = bounds.spanX / bounds.spanZ
  const pxAspect = bounds.widthPx / bounds.heightPx
  assert.ok(Math.abs(worldAspect - pxAspect) < 0.01, `Aspect mismatch: ${worldAspect} vs ${pxAspect}`)

  const camY = computeTopDownPerspectiveHeight(bounds.spanZ, 20)
  const projectedHalfZ = camY * Math.tan((10 * Math.PI) / 180)
  assert.ok(Math.abs(projectedHalfZ - bounds.spanZ * 0.5) < 0.01)
})

test('default room texture uses Granilite Claro and neutral UI panels avoid amber accents', () => {
  const root = process.cwd()
  const roomSrc = fs.readFileSync(path.join(root, 'src/model/room.ts'), 'utf8')
  assert.ok(roomSrc.includes('/images/floors/granilite-claro.png'), 'room.ts default should be granilite-claro')
  assert.ok(!roomSrc.includes('/images/floors/carvalho-natural.png'), 'room.ts should no longer default to oak wood')

  for (const rel of ['components/blueprint3d/TextureSelector.tsx', 'components/blueprint3d/HumanizedPanel.tsx']) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8')
    assert.equal(src.includes('amber-'), false, `${rel} should use neutral white/dark gray palette without amber-*`)
  }
})

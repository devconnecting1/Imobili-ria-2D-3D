import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { APARTMENT_TEMPLATES } from '../../lib/apartment-templates'
import { Floorplan } from './floorplan'

function captureConsoleErrors(fn: () => void): string[] {
  const original = console.error
  const errors: string[] = []
  console.error = (...args: unknown[]) => {
    errors.push(args.map((arg) => String(arg)).join(' '))
  }
  try {
    fn()
  } finally {
    console.error = original
  }
  return errors.filter((msg) => msg.includes('NaN') || msg.includes('computeBoundingBox'))
}

function assertAllCornersAndPlanesFinite(fp: Floorplan): void {
  for (const room of fp.getRooms()) {
    for (const c of room.interiorCorners) {
      assert.equal(Number.isFinite(c.x), true, `Expected finite room corner x, got ${c.x}`)
      assert.equal(Number.isFinite(c.y), true, `Expected finite room corner y, got ${c.y}`)
    }
  }
  for (const edge of fp.wallEdges()) {
    for (const pt of edge.corners()) {
      assert.equal(Number.isFinite(pt.x), true, `Expected finite edge corner x, got ${pt.x}`)
      assert.equal(Number.isFinite(pt.y), true, `Expected finite edge corner y, got ${pt.y}`)
    }
    const pos = edge.plane?.geometry.getAttribute('position')
    if (pos) {
      for (let i = 0; i < pos.count; i++) {
        assert.equal(Number.isFinite(pos.getX(i)), true)
        assert.equal(Number.isFinite(pos.getY(i)), true)
        assert.equal(Number.isFinite(pos.getZ(i)), true)
      }
    }
  }
}

test('zero-length wall produces no BufferGeometry NaN errors', () => {
  const errors = captureConsoleErrors(() => {
    const fp = new Floorplan()
    const c1 = fp.newCorner(100, 100)
    const c2 = fp.newCorner(100, 100)
    fp.newWall(c1, c2)
    c2.mergeWithIntersected()
    assertAllCornersAndPlanesFinite(fp)
  })
  assert.deepEqual(errors, [])
})

test('collinear spur room produces no BufferGeometry NaN errors', () => {
  const errors = captureConsoleErrors(() => {
    const fp = new Floorplan()
    const p0 = fp.newCorner(0, 0)
    const p1 = fp.newCorner(200, 0)
    const p2 = fp.newCorner(200, 200)
    const p3 = fp.newCorner(100, 200)
    const p4 = fp.newCorner(100, 100)
    const p5 = fp.newCorner(100, 200)
    const p6 = fp.newCorner(0, 200)
    fp.newWall(p0, p1)
    fp.newWall(p1, p2)
    fp.newWall(p2, p3)
    fp.newWall(p3, p4)
    fp.newWall(p4, p5)
    fp.newWall(p5, p6)
    fp.newWall(p6, p0)
    assertAllCornersAndPlanesFinite(fp)
  })
  assert.deepEqual(errors, [])
})

test('merging a corner onto an adjacent corner keeps geometry finite', () => {
  const def = JSON.parse(fs.readFileSync('src/templates/default.json', 'utf8'))
  const errors = captureConsoleErrors(() => {
    const fp = new Floorplan()
    fp.loadFloorplan(def.floorplan)
    const corners = fp.getCorners()
    corners[0].move(corners[1].x, corners[1].y)
    corners[0].move(Number.NaN, 100)
    assertAllCornersAndPlanesFinite(fp)
  })
  assert.deepEqual(errors, [])
})

test('loadFloorplan ignores malformed zero-length and duplicate-corner walls', () => {
  const errors = captureConsoleErrors(() => {
    const fp = new Floorplan()
    fp.loadFloorplan({
      corners: {
        a: { x: 0, y: 0 },
        b: { x: 0, y: 0 },
        c: { x: 200, y: 0 }
      },
      walls: [
        { corner1: 'a', corner2: 'a' },
        { corner1: 'a', corner2: 'b' },
        { corner1: 'a', corner2: 'missing' },
        { corner1: 'a', corner2: 'c' }
      ]
    })
    assert.equal(fp.getWalls().length, 1)
    assertAllCornersAndPlanesFinite(fp)
  })
  assert.deepEqual(errors, [])
})

test('all real-estate templates build finite wall geometry without NaN errors', () => {
  const errors = captureConsoleErrors(() => {
    for (const tpl of APARTMENT_TEMPLATES) {
      const fp = new Floorplan()
      fp.loadFloorplan(tpl.data.floorplan)
      assertAllCornersAndPlanesFinite(fp)
    }
  })
  assert.deepEqual(errors, [])
})

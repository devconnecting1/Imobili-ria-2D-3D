import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TOUCH_CORNER_HIT_PX,
  TOUCH_DELETE_CORNER_PRIORITY_PX,
  TOUCH_DRAW_SNAP_PX,
  TOUCH_TAP_SLOP_PX,
  TOUCH_WALL_HIT_PX,
  computeDrawTarget,
  computeHitToleranceCm,
  findClosestCorner,
  findClosestWall,
  isTapGesture,
  pickDeleteTarget
} from './floorplanner_interaction'
import { Floorplan } from '../model/floorplan'

function makeCorner(x: number, y: number, id: string) {
  return {
    id,
    x,
    y,
    distanceFrom(px: number, py: number) {
      return Math.hypot(px - x, py - y)
    }
  }
}

function makeWall(id: string, x1: number, y1: number, x2: number, y2: number) {
  return {
    id,
    distanceFrom(px: number, py: number) {
      const dx = x2 - x1
      const dy = y2 - y1
      const lenSq = dx * dx + dy * dy
      if (lenSq === 0) return Math.hypot(px - x1, py - y1)
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq))
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
    }
  }
}

test('computeHitToleranceCm converts screen pixels to world cm safely', () => {
  assert.equal(computeHitToleranceCm(TOUCH_WALL_HIT_PX, 4), 112)
  assert.equal(computeHitToleranceCm(0, 4), 0)
  assert.equal(computeHitToleranceCm(20, -1), 0)
  assert.equal(computeHitToleranceCm(Number.NaN, 2), 0)
})

test('isTapGesture tolerates natural finger wobble within slop radius', () => {
  assert.equal(isTapGesture(100, 100, 108, 106, TOUCH_TAP_SLOP_PX), true)
  assert.equal(isTapGesture(100, 100, 100 + TOUCH_TAP_SLOP_PX, 100, TOUCH_TAP_SLOP_PX), true)
  assert.equal(isTapGesture(100, 100, 120, 100, TOUCH_TAP_SLOP_PX), false)
})

test('findClosestCorner and findClosestWall select nearest element, not first match', () => {
  const c1 = makeCorner(0, 0, 'c1')
  const c2 = makeCorner(12, 0, 'c2')
  assert.equal(findClosestCorner([c1, c2], 10, 0, 20)?.id, 'c2')
  assert.equal(findClosestCorner([c1, c2], 100, 100, 20), null)

  const w1 = makeWall('w1', 0, 0, 100, 0)
  const w2 = makeWall('w2', 0, 20, 100, 20)
  assert.equal(findClosestWall([w1, w2], 50, 18, 40)?.id, 'w2')
  assert.equal(findClosestWall([w1, w2], 50, 200, 40), null)
})

test('pickDeleteTarget favors wall on off-center wall taps and corner only on direct vertex taps', () => {
  const c1 = makeCorner(0, 0, 'c1')
  const c2 = makeCorner(200, 0, 'c2')
  const w = makeWall('w1', 0, 0, 200, 0)
  const cmPerPixel = 4

  const cornerPriorityCm = computeHitToleranceCm(TOUCH_DELETE_CORNER_PRIORITY_PX, cmPerPixel)
  const wallTolCm = computeHitToleranceCm(TOUCH_WALL_HIT_PX, cmPerPixel)
  const cornerFallbackCm = computeHitToleranceCm(TOUCH_CORNER_HIT_PX, cmPerPixel)

  const wallHit = pickDeleteTarget([c1, c2], [w], 100, 40, cornerPriorityCm, wallTolCm, cornerFallbackCm)
  assert.equal(wallHit.corner, null)
  assert.equal(wallHit.wall?.id, 'w1')

  const cornerHit = pickDeleteTarget([c1, c2], [w], 10, 10, cornerPriorityCm, wallTolCm, cornerFallbackCm)
  assert.equal(cornerHit.corner?.id, 'c1')
  assert.equal(cornerHit.wall, null)

  const miss = pickDeleteTarget([c1, c2], [w], 100, 400, cornerPriorityCm, wallTolCm, cornerFallbackCm)
  assert.equal(miss.corner, null)
  assert.equal(miss.wall, null)
})

test('computeDrawTarget snaps to existing corner on touch to close room loops reliably', () => {
  const c1 = makeCorner(0, 0, 'c1')
  const last = makeCorner(0, 300, 'c2')
  const cmPerPixel = 4
  const snapCm = computeHitToleranceCm(TOUCH_DRAW_SNAP_PX, cmPerPixel)

  const target = computeDrawTarget(40, 35, last, [c1, last], 25, snapCm)
  assert.equal(target.snappedCorner?.id, 'c1')
  assert.equal(target.x, 0)
  assert.equal(target.y, 0)

  const axisTarget = computeDrawTarget(18, 500, last, [c1, last], 25, snapCm)
  assert.equal(axisTarget.snappedCorner, null)
  assert.equal(axisTarget.x, 0)
  assert.equal(axisTarget.y, 500)
})

test('Corner.removeAll removes every attached wall without skipping mutated array entries', () => {
  const fp = new Floorplan()
  const hub = fp.newCorner(0, 0)
  const a = fp.newCorner(100, 0)
  const b = fp.newCorner(0, 100)
  const c = fp.newCorner(-100, 0)

  fp.newWall(hub, a)
  fp.newWall(hub, b)
  fp.newWall(c, hub)
  assert.equal(fp.getWalls().length, 3)

  hub.removeAll()
  assert.equal(fp.getWalls().length, 0)
})

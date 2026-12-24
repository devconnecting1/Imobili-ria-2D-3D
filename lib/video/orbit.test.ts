import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { clampPolar, frameOrbit, orbitPosition, recorderType, videoFileName, type Point } from './orbit'

/** The corners of a flat of the given size, floor and ceiling, somewhere off the origin */
function box(width: number, depth: number, height = 250): Point[] {
  return [0, width].flatMap((x) =>
    [0, height].flatMap((y) => [0, depth].map((z) => ({ x: x + 300, y, z: z - 200 })))
  )
}

function middle(points: Point[]): Point {
  const found = new THREE.Box3().setFromPoints(points.map((p) => new THREE.Vector3(p.x, p.y, p.z)))
  return found.getCenter(new THREE.Vector3())
}

/** Where three.js itself draws every point through a whole turn, from -1 to 1 each way */
function drawn(points: Point[], polar: number) {
  const target = middle(points)
  const { radius, shiftY } = frameOrbit(points, target, { fov: 45, aspect: 1, polar })
  const camera = new THREE.PerspectiveCamera(45, 1, 4, 100000)
  camera.setViewOffset(1000, 1000, 0, (-shiftY * 1000) / 2, 1000, 1000)
  const reach = { left: 0, right: 0, bottom: 0, top: 0 }
  for (let step = 0; step < 144; step++) {
    const at = orbitPosition(target, radius, polar, (2 * Math.PI * step) / 144)
    camera.position.set(at.x, at.y, at.z)
    camera.lookAt(target.x, target.y, target.z)
    camera.updateMatrixWorld()
    for (const point of points) {
      const seen = new THREE.Vector3(point.x, point.y, point.z).project(camera)
      reach.left = Math.min(reach.left, seen.x)
      reach.right = Math.max(reach.right, seen.x)
      reach.bottom = Math.min(reach.bottom, seen.y)
      reach.top = Math.max(reach.top, seen.y)
    }
  }
  return reach
}

describe('the turn around the plan', () => {
  test.each([
    [1000, 990],
    [420, 800],
    [2400, 600]
  ])('keeps a %i by %i cm plan whole and large', (width, depth) => {
    for (const polar of [30, 45, 55].map((value) => (value * Math.PI) / 180)) {
      const reach = drawn(box(width, depth), polar)
      const sides = Math.max(-reach.left, reach.right)
      const upright = Math.max(-reach.bottom, reach.top)
      expect(sides).toBeLessThanOrEqual(0.935)
      expect(upright).toBeLessThanOrEqual(0.935)
      expect(Math.max(sides, upright)).toBeGreaterThan(0.9)
      // the same room above and below
      expect(Math.abs(reach.top + reach.bottom)).toBeLessThan(0.01)
    }
  })

  test('keeps the tilt of the screen within what still shows the rooms', () => {
    expect(clampPolar(0)).toBeCloseTo(Math.PI / 6)
    expect(clampPolar(Math.PI / 4)).toBeCloseTo(Math.PI / 4)
    expect(clampPolar(Math.PI / 2)).toBeCloseTo((55 * Math.PI) / 180)
  })
})

describe('the file', () => {
  test('is named after the plan and says when it carries the mark', () => {
    expect(videoFileName('Apartamento 3 Quartos com Suíte', true, 'mp4')).toBe(
      'apartamento-3-quartos-com-suite-video-3d-previa.mp4'
    )
    expect(videoFileName(null, false, 'webm')).toBe('planta-video-3d.webm')
  })

  test('is MP4 where the browser can record it, WebM only when it cannot', () => {
    expect(recorderType(() => true)).toStartWith('video/mp4;codecs=avc1')
    expect(recorderType((type) => type.startsWith('video/webm') || type === 'video/mp4')).toStartWith('video/webm')
    expect(recorderType((type) => type === 'video/mp4')).toBe('video/mp4')
    expect(recorderType(() => false)).toBeNull()
  })
})

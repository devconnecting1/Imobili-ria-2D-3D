import test from 'node:test'
import assert from 'node:assert/strict'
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

test('the turn keeps the whole plan in the picture, as large as it fits', () => {
  for (const [width, depth] of [
    [1000, 990],
    [420, 800],
    [2400, 600]
  ]) {
    for (const degrees of [30, 45, 55]) {
      const reach = drawn(box(width, depth), (degrees * Math.PI) / 180)
      const sides = Math.max(-reach.left, reach.right)
      const upright = Math.max(-reach.bottom, reach.top)
      const plan = `${width} by ${depth} cm at ${degrees} degrees`
      assert.ok(sides <= 0.935 && upright <= 0.935, `${plan} is cut: ${sides}, ${upright}`)
      assert.ok(Math.max(sides, upright) > 0.9, `${plan} is small: ${sides}, ${upright}`)
      // the same room above and below
      assert.ok(Math.abs(reach.top + reach.bottom) < 0.01, `${plan} is off centre`)
    }
  }
})

test('the tilt of the screen is kept within what still shows the rooms', () => {
  const degrees = (polar: number) => Math.round((clampPolar(polar) * 180) / Math.PI)
  assert.equal(degrees(0), 30)
  assert.equal(degrees(Math.PI / 4), 45)
  assert.equal(degrees(Math.PI / 2), 55)
})

test('the file is named after the plan and says when it carries the mark', () => {
  assert.equal(
    videoFileName('Apartamento 3 Quartos com Suíte', true, 'mp4'),
    'apartamento-3-quartos-com-suite-video-3d-previa.mp4'
  )
  assert.equal(videoFileName(null, false, 'webm'), 'planta-video-3d.webm')
})

test('recording is MP4 where the browser can, WebM only when it cannot', () => {
  assert.equal(recorderType(() => true), 'video/mp4;codecs=avc1.42E01E')
  assert.equal(recorderType((type) => type.startsWith('video/webm') || type === 'video/mp4'), 'video/webm;codecs=vp9')
  assert.equal(recorderType((type) => type === 'video/mp4'), 'video/mp4')
  assert.equal(recorderType(() => false), null)
})

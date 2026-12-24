import * as THREE from 'three'
import { clampPolar, frameOrbit, orbitPosition } from '../../lib/video/orbit'
import type { Main } from './main'

/** The corners of the walls, floor and top, and of every piece */
function outline(three: Main): THREE.Vector3[] {
  const floorplan = three.getModel().floorplan
  const wall = floorplan.getWalls()[0]
  if (!wall) return []
  const half = wall.thickness / 2
  const points: THREE.Vector3[] = []
  for (const corner of floorplan.getCorners()) {
    for (const x of [corner.x - half, corner.x + half]) {
      for (const z of [corner.y - half, corner.y + half]) {
        points.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, wall.height, z))
      }
    }
  }
  for (const item of three.getScene().getItems()) {
    const box = new THREE.Box3().setFromObject(item)
    if (box.isEmpty()) continue
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) points.push(new THREE.Vector3(x, y, z))
      }
    }
  }
  return points
}

export interface OrbitShot {
  /** the 3D view's own canvas, at the size asked for while the shot lasts */
  canvas: HTMLCanvasElement
  /** draws the view at this point of the turn, from 0 to 1 */
  draw(progress: number): void
  /** gives the view back as it was */
  end(): void
}

/**
 * One turn around the whole plan, starting from the side on screen. The same
 * scene, camera and walls as the 3D view, so the video is what the app shows.
 */
export function shootOrbit(three: Main, size: number): OrbitShot | null {
  const points = outline(three)
  if (points.length === 0) return null
  const target = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3())

  const { camera, controls } = three
  const position = camera.position.clone()
  const previous = controls.target.clone()
  const maxDistance = controls.maxDistance
  const offset = position.clone().sub(previous)
  const start = Math.atan2(offset.x, offset.z)
  const polar = clampPolar(Math.atan2(Math.hypot(offset.x, offset.z), offset.y))
  const { radius, shiftY } = frameOrbit(points, target, { fov: camera.fov, aspect: 1, polar })

  three.startCapture(size, size, target.length() + radius)
  camera.setViewOffset(size, size, 0, (-shiftY * size) / 2, size, size)
  controls.maxDistance = Infinity

  return {
    canvas: three.renderer.domElement,
    draw(progress) {
      const at = orbitPosition(target, radius, polar, start + 2 * Math.PI * progress)
      controls.target.copy(target)
      camera.position.set(at.x, at.y, at.z)
      // this also hides the walls standing between the camera and the rooms
      controls.update()
      three.drawCapture()
    },
    end() {
      camera.clearViewOffset()
      controls.maxDistance = maxDistance
      controls.target.copy(previous)
      camera.position.copy(position)
      controls.update()
      three.endCapture()
    }
  }
}

/**
 * The shapes the built-in furniture is assembled from. Units are cm, y is up,
 * the floor is y = 0 and the front of a piece faces +Z.
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { FinishName } from './materials'

export interface Part {
  geometry: THREE.BufferGeometry
  finish: FinishName
}

export interface Turn {
  x?: number
  y?: number
  z?: number
}

function placed(
  geometry: THREE.BufferGeometry,
  finish: FinishName,
  x: number,
  y: number,
  z: number,
  turn?: Turn
): Part {
  if (turn?.x) geometry.rotateX(turn.x)
  if (turn?.y) geometry.rotateY(turn.y)
  if (turn?.z) geometry.rotateZ(turn.z)
  geometry.translate(x, y, z)
  return { geometry, finish }
}

/** A sharp-edged box, centred on (x, y, z) */
export function box(
  finish: FinishName,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  turn?: Turn
): Part {
  return placed(new THREE.BoxGeometry(w, h, d), finish, x, y, z, turn)
}

/** A box with rounded edges, for anything padded, moulded or sanded */
export function soft(
  finish: FinishName,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  radius: number,
  turn?: Turn
): Part {
  const r = Math.max(0.05, Math.min(radius, Math.min(w, h, d) / 2 - 0.05))
  return placed(new RoundedBoxGeometry(w, h, d, 2, r), finish, x, y, z, turn)
}

/** An upright cylinder or cone, centred on (x, y, z) */
export function cyl(
  finish: FinishName,
  topRadius: number,
  bottomRadius: number,
  h: number,
  x: number,
  y: number,
  z: number,
  turn?: Turn,
  segments = 20,
  open = false
): Part {
  const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, h, segments, 1, open)
  return placed(geometry, finish, x, y, z, turn)
}

export function ball(
  finish: FinishName,
  radius: number,
  x: number,
  y: number,
  z: number,
  scale: [number, number, number] = [1, 1, 1]
): Part {
  const geometry = new THREE.SphereGeometry(radius, 14, 10)
  geometry.scale(...scale)
  return placed(geometry, finish, x, y, z)
}

export function ring(
  finish: FinishName,
  radius: number,
  thickness: number,
  x: number,
  y: number,
  z: number,
  turn?: Turn,
  scale: [number, number, number] = [1, 1, 1]
): Part {
  const geometry = new THREE.TorusGeometry(radius, thickness, 10, 32)
  if (turn?.x) geometry.rotateX(turn.x)
  geometry.scale(...scale)
  return placed(geometry, finish, x, y, z)
}

/** A rod bent through the given points: faucets, hoses, lamp arms, branches */
export function tube(finish: FinishName, radius: number, points: [number, number, number][]): Part {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
    false,
    'catmullrom',
    0.2
  )
  return { geometry: new THREE.TubeGeometry(curve, points.length * 8, radius, 8, false), finish }
}

/** A shape turned around the vertical axis from (radius, height) points */
export function lathe(
  finish: FinishName,
  profile: [number, number][],
  x: number,
  y: number,
  z: number,
  scaleZ = 1,
  segments = 28
): Part {
  const geometry = new THREE.LatheGeometry(
    profile.map(([r, h]) => new THREE.Vector2(r, h)),
    segments
  )
  geometry.scale(1, 1, scaleZ)
  return placed(geometry, finish, x, y, z)
}

/** A flat pointed leaf starting at (x, y, z) */
export function leaf(
  finish: FinishName,
  length: number,
  width: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number
): Part {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.quadraticCurveTo(length * 0.45, width / 2, length, 0)
  shape.quadraticCurveTo(length * 0.45, -width / 2, 0, 0)
  const geometry = new THREE.ShapeGeometry(shape, 5)
  geometry.rotateX(-Math.PI / 2)
  geometry.rotateZ(pitch)
  geometry.rotateY(yaw)
  geometry.translate(x, y, z)
  return { geometry, finish }
}

/** Stretches a group of parts so that together they fill exactly the given box */
export function fitInto(parts: Part[], min: [number, number, number], max: [number, number, number]) {
  const bounds = new THREE.Box3()
  for (const part of parts) {
    part.geometry.computeBoundingBox()
    bounds.union(part.geometry.boundingBox!)
  }
  const size = bounds.getSize(new THREE.Vector3())
  const scale = new THREE.Vector3(
    (max[0] - min[0]) / size.x,
    (max[1] - min[1]) / size.y,
    (max[2] - min[2]) / size.z
  )
  for (const part of parts) {
    part.geometry.translate(-bounds.min.x, -bounds.min.y, -bounds.min.z)
    part.geometry.scale(scale.x, scale.y, scale.z)
    part.geometry.translate(...min)
  }
  return parts
}

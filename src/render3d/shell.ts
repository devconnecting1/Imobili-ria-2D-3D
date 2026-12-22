/**
 * The architecture of one room: floor, walls cut at chest height so the inside is
 * visible from above, and the doors and windows the plan puts on them.
 * Everything here is in metres; the plan is in centimetres.
 */

import * as THREE from 'three'
import type { Point, RenderOpening, RenderRoom, RenderWall } from './plan'
import { PLANK_TILE, woodFloorMaterial } from './textures'

export const WALL_THICKNESS = 0.13
export const CUT_HEIGHT = 1.28

const cm = (value: number) => value / 100

function standard(color: string, roughness: number, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

export interface ShellMaterials {
  paint: THREE.Material
  cap: THREE.Material
  wood: THREE.Material
  frame: THREE.Material
  stone: THREE.Material
  metal: THREE.Material
  glass: THREE.Material
}

function shellMaterials(): ShellMaterials {
  return {
    paint: standard('#efece6', 0.85),
    cap: standard('#5f6165', 0.7),
    wood: standard('#b98c5f', 0.45),
    frame: standard('#3f4246', 0.35, 0.6),
    stone: standard('#e3ded4', 0.3),
    metal: standard('#9a9da1', 0.25, 1),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#eaf4f6',
      roughness: 0.02,
      transmission: 1,
      thickness: 0,
      ior: 1.45,
      transparent: true
    })
  }
}

/** A frame along one wall: x runs along it, z across it (positive is its normal). */
function wallFrame(wall: RenderWall): { group: THREE.Group; length: number } {
  const dx = cm(wall.end.x - wall.start.x)
  const dz = cm(wall.end.y - wall.start.y)
  const group = new THREE.Group()
  group.position.set(cm(wall.start.x), 0, cm(wall.start.y))
  group.rotation.y = Math.atan2(-dz, dx)
  return { group, length: Math.hypot(dx, dz) }
}

function box(
  parent: THREE.Object3D,
  material: THREE.Material | THREE.Material[],
  from: number,
  to: number,
  bottom: number,
  top: number,
  thickness = WALL_THICKNESS,
  across = 0
): void {
  if (to - from < 0.002 || top - bottom < 0.002) return
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(to - from, top - bottom, thickness), material)
  mesh.position.set((from + to) / 2, (bottom + top) / 2, across)
  parent.add(mesh)
}

/** Wall material per box face: the cut face on top is dark, the rest is painted. */
function wallFaces(materials: ShellMaterials): THREE.Material[] {
  const { paint, cap } = materials
  return [paint, paint, cap, paint, paint, paint]
}

function span(wall: RenderWall, opening: RenderOpening): [number, number] {
  const along = (p: Point) =>
    cm((p.x - wall.start.x) * opening.tangent.x + (p.y - wall.start.y) * opening.tangent.y)
  return [along(opening.start), along(opening.end)]
}

/**
 * Which side of the wall frame the plan's normal points to. The 2D editor's
 * normal is (-ty, tx), which in the frame above is +z.
 */
const NORMAL_SIDE = 1

function windowParts(
  group: THREE.Group,
  materials: ShellMaterials,
  opening: RenderOpening,
  from: number,
  to: number
): void {
  const sill = Math.min(cm(opening.sill), CUT_HEIGHT - 0.12)
  const head = Math.min(cm(opening.sill + opening.height), CUT_HEIGHT)
  box(group, wallFaces(materials), from, to, 0, sill)
  box(group, materials.stone, from, to, sill, sill + 0.025, WALL_THICKNESS + 0.03)
  const low = sill + 0.025
  box(group, materials.frame, from, from + 0.04, low, head, 0.06)
  box(group, materials.frame, to - 0.04, to, low, head, 0.06)
  box(group, materials.frame, from + 0.04, to - 0.04, low, low + 0.035, 0.06)
  box(group, materials.frame, from + 0.04, to - 0.04, head - 0.035, head, 0.06)
  const middle = (from + to) / 2
  box(group, materials.frame, middle - 0.022, middle + 0.022, low, head, 0.05)
  box(group, materials.glass, from + 0.04, to - 0.04, low + 0.035, head - 0.035, 0.006)
}

function swingDoorParts(
  group: THREE.Group,
  materials: ShellMaterials,
  opening: RenderOpening,
  from: number,
  to: number
): void {
  box(group, materials.stone, from, to, 0, 0.012)
  box(group, materials.wood, from, from + 0.035, 0, CUT_HEIGHT, WALL_THICKNESS + 0.02)
  box(group, materials.wood, to - 0.035, to, 0, CUT_HEIGHT, WALL_THICKNESS + 0.02)
  const leaf = opening.door
  if (!leaf) return
  // the leaf stands fully open, hinged where the plan says
  const hingeAtStart = Math.hypot(leaf.hinge.x - opening.start.x, leaf.hinge.y - opening.start.y) < 1
  const hinge = hingeAtStart ? from + 0.035 : to - 0.035
  const side = opening.swingSign * NORMAL_SIDE
  const reach = to - from - 0.07
  const face = hinge + (hingeAtStart ? 0.02 : -0.02)
  const leafMesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, CUT_HEIGHT - 0.02, reach), materials.wood)
  leafMesh.position.set(face, (CUT_HEIGHT - 0.02) / 2 + 0.012, side * (WALL_THICKNESS / 2 + reach / 2))
  group.add(leafMesh)
  const inward = hingeAtStart ? 1 : -1
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.13), materials.metal)
  knob.position.set(face + inward * 0.055, 1.02, side * (WALL_THICKNESS / 2 + reach - 0.12))
  group.add(knob)
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.018), materials.metal)
  stem.position.set(face + inward * 0.035, 1.02, side * (WALL_THICKNESS / 2 + reach - 0.065))
  group.add(stem)
}

function glazedDoorParts(group: THREE.Group, materials: ShellMaterials, from: number, to: number): void {
  box(group, materials.frame, from, to, 0, 0.022, WALL_THICKNESS * 0.8)
  const middle = (from + to) / 2
  const panels: [number, number, number][] = [
    [from, middle + 0.03, -0.022],
    [middle - 0.03, to, 0.022]
  ]
  for (const [a, b, across] of panels) {
    box(group, materials.frame, a, a + 0.045, 0.022, CUT_HEIGHT, 0.035, across)
    box(group, materials.frame, b - 0.045, b, 0.022, CUT_HEIGHT, 0.035, across)
    box(group, materials.frame, a + 0.045, b - 0.045, 0.022, 0.1, 0.035, across)
    box(group, materials.frame, a + 0.045, b - 0.045, CUT_HEIGHT - 0.035, CUT_HEIGHT, 0.035, across)
    box(group, materials.glass, a + 0.045, b - 0.045, 0.1, CUT_HEIGHT - 0.035, 0.006, across)
  }
}

function slidingDoorParts(
  group: THREE.Group,
  materials: ShellMaterials,
  opening: RenderOpening,
  from: number,
  to: number
): void {
  box(group, materials.stone, from, to, 0, 0.012)
  // the leaf hangs outside the wall face and is left more than half open
  const slide = (to - from) * 0.62
  box(
    group,
    materials.wood,
    from + slide,
    to + slide,
    0.012,
    CUT_HEIGHT - 0.02,
    0.04,
    opening.swingSign * NORMAL_SIDE * (WALL_THICKNESS / 2 + 0.028)
  )
}

function buildWall(materials: ShellMaterials, wall: RenderWall): THREE.Group {
  const { group, length } = wallFrame(wall)
  const faces = wallFaces(materials)
  const half = WALL_THICKNESS / 2
  const openings = wall.openings
    .map((opening) => ({ opening, range: span(wall, opening) }))
    .sort((a, b) => a.range[0] - b.range[0])

  // run past both ends so neighbouring walls close the corners
  let cursor = -half
  for (const { opening, range } of openings) {
    const [from, to] = range
    box(group, faces, cursor, from, 0, CUT_HEIGHT)
    if (opening.kind === 'window') windowParts(group, materials, opening, from, to)
    else if (opening.symbolKind === 'door-swing') swingDoorParts(group, materials, opening, from, to)
    else if (opening.symbolKind === 'door-sliding-interior') slidingDoorParts(group, materials, opening, from, to)
    else glazedDoorParts(group, materials, from, to)
    cursor = to
  }
  box(group, faces, cursor, length + half, 0, CUT_HEIGHT)
  return group
}

function floorGeometry(polygon: Point[], tile: { width: number; depth: number }): THREE.BufferGeometry {
  const points = polygon.map((p) => new THREE.Vector2(cm(p.x), cm(p.y)))
  const triangles = THREE.ShapeUtils.triangulateShape(points, [])
  const positions: number[] = []
  const uvs: number[] = []
  for (const triangle of triangles) {
    const [a, b, c] = triangle.map((index) => points[index])
    // wind the triangle so that its front faces up
    const up = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) > 0
    for (const p of up ? [a, b, c] : [a, c, b]) {
      positions.push(p.x, 0.001, p.y)
      uvs.push(p.x / tile.width, -p.y / tile.depth)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.computeVertexNormals()
  return geometry
}

export type FloorChoice = 'madeira' | 'planta'

async function buildFloor(room: RenderRoom, choice: FloorChoice): Promise<THREE.Mesh> {
  if (choice === 'planta' && room.floorTexture) {
    const map = await new THREE.TextureLoader().loadAsync(room.floorTexture.url)
    map.colorSpace = THREE.SRGBColorSpace
    map.wrapS = THREE.RepeatWrapping
    map.wrapT = THREE.RepeatWrapping
    const side = cm(room.floorTexture.scale)
    const material = new THREE.MeshStandardMaterial({ map, roughness: 0.3 })
    return new THREE.Mesh(floorGeometry(room.polygon, { width: side, depth: side }), material)
  }
  return new THREE.Mesh(floorGeometry(room.polygon, PLANK_TILE), woodFloorMaterial())
}

export async function buildShell(room: RenderRoom, floor: FloorChoice): Promise<THREE.Group> {
  const materials = shellMaterials()
  const shell = new THREE.Group()
  shell.add(await buildFloor(room, floor))
  for (const wall of room.walls) shell.add(buildWall(materials, wall))
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), standard('#eeebe5', 0.95))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.003
  shell.add(ground)
  return shell
}

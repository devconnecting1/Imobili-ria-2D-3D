/**
 * The built-in furniture, modelled in code: no downloaded files and nothing
 * under somebody else's licence.
 *
 * Convention: cm, centred on X/Z, floor at y = 0, front facing +Z. A piece fills
 * exactly the width, depth and height its catalog entry declares.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  PROCEDURAL_FURNITURE_CATALOG,
  parseProceduralFurnitureId,
  type ProceduralFurnitureId
} from './furniture_catalog'
import { createMaterial, finishOf, type FinishName } from './furniture/materials'
import type { Part } from './furniture/parts'
import * as bedroom from './furniture/bedroom'
import * as living from './furniture/living'
import * as service from './furniture/service'

export interface ProceduralFurnitureAsset {
  geometry: THREE.BufferGeometry
  materials: THREE.Material[]
}

type Builder = (width: number, height: number, depth: number) => Part[]

const BUILDERS: Record<ProceduralFurnitureId, Builder> = {
  'bed-queen': (w, h, d) => bedroom.bed(w, h, d, 2),
  'bed-single': (w, h, d) => bedroom.bed(w, h, d, 1),
  nightstand: bedroom.nightstand,
  'wardrobe-3p': (w, h, d) => bedroom.wardrobe(w, h, d, 3),
  'wardrobe-2p': (w, h, d) => bedroom.wardrobe(w, h, d, 2),
  dresser: bedroom.dresser,
  'desk-office': bedroom.desk,
  'chair-modern': living.chair,
  'sofa-3s': (w, h, d) => living.sofa(w, h, d, 3),
  'sofa-2s': (w, h, d) => living.sofa(w, h, d, 2),
  'sofa-l': living.cornerSofa,
  armchair: living.armchair,
  pouf: living.pouf,
  'coffee-table': living.coffeeTable,
  'side-table': living.sideTable,
  'dining-table': living.diningTable,
  'round-table': living.roundTable,
  'tv-console': living.tvConsole,
  bookshelf: living.bookshelf,
  'floor-lamp': living.floorLamp,
  'area-rug': living.rug,
  'slim-console': living.slimConsole,
  'plant-pot': living.plantPot,
  'kitchen-counter-sink': service.kitchenCounter,
  'stove-4b': service.stove,
  'fridge-duplex': service.fridge,
  'shower-box': service.shower,
  'toilet-modern': service.toilet,
  'bathroom-vanity': service.vanity,
  'washing-machine': service.washingMachine,
  'laundry-tank': service.laundryTank,
  'bbq-grill': service.barbecue
}

/**
 * Texture coordinates measured in cm along the two axes each face lies in, so
 * grain and weave keep their size whatever the size of the part. A tile size of
 * zero stretches the picture over the part instead (rug, screen).
 */
function projectUVs(geometry: THREE.BufferGeometry, tileCm: number) {
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox!
  const size = new THREE.Vector3().subVectors(max, min)
  const position = geometry.getAttribute('position')
  const uv = new Float32Array(position.count * 2)
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  const normal = new THREE.Vector3()

  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i)
    b.fromBufferAttribute(position, i + 1)
    c.fromBufferAttribute(position, i + 2)
    normal.subVectors(c, b).cross(a.clone().sub(b))
    const [x, y, z] = [Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z)]
    // the two axes the face spreads over
    const [u, v] = y >= x && y >= z ? (['x', 'z'] as const) : x >= z ? (['z', 'y'] as const) : (['x', 'y'] as const)
    ;[a, b, c].forEach((point, k) => {
      const s = tileCm ? point[u] / tileCm : (point[u] - min[u]) / (size[u] || 1)
      // looking down, +Z is towards the viewer, which is the bottom of a picture
      let t = tileCm ? point[v] / tileCm : (point[v] - min[v]) / (size[v] || 1)
      if (!tileCm && v === 'z') t = 1 - t
      uv[(i + k) * 2] = s
      uv[(i + k) * 2 + 1] = t
    })
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

/** One geometry with a draw group per finish */
function assemble(parts: Part[]): ProceduralFurnitureAsset {
  const byFinish = new Map<FinishName, THREE.BufferGeometry[]>()
  for (const part of parts) {
    const flat = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry
    if (!flat.getAttribute('normal')) flat.computeVertexNormals()
    const tileCm = finishOf(part.finish)?.tileCm
    if (tileCm !== undefined) projectUVs(flat, tileCm)
    const list = byFinish.get(part.finish) ?? []
    list.push(flat)
    byFinish.set(part.finish, list)
    if (flat !== part.geometry) part.geometry.dispose()
  }

  const materials: THREE.Material[] = []
  const merged: THREE.BufferGeometry[] = []
  for (const [finish, geometries] of byFinish) {
    const one = mergeGeometries(geometries, false)
    if (!one) throw new Error(`Failed to merge furniture parts: ${finish}`)
    merged.push(one)
    materials.push(createMaterial(finish))
    geometries.forEach((g) => g.dispose())
  }
  const geometry = mergeGeometries(merged, true)
  if (!geometry) throw new Error('Failed to merge procedural furniture geometries')
  merged.forEach((g) => g.dispose())

  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return { geometry, materials }
}

/** Build the geometry and materials of any built-in piece, from its URL or id. */
export function buildProceduralFurniture(urlOrId: string): ProceduralFurnitureAsset {
  const id = (
    urlOrId in PROCEDURAL_FURNITURE_CATALOG
      ? urlOrId
      : parseProceduralFurnitureId(urlOrId)
  ) as ProceduralFurnitureId | null

  if (!id) {
    throw new Error(`Unknown procedural furniture: ${urlOrId}`)
  }

  const { widthCm, heightCm, depthCm } = PROCEDURAL_FURNITURE_CATALOG[id]
  return assemble(BUILDERS[id](widthCm, heightCm, depthCm))
}

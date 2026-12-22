import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { PROCEDURAL_FURNITURE_CATALOG } from './furniture_catalog'
import { buildProceduralFurniture } from './procedural_furniture'

interface Rect2D {
  minU: number
  maxU: number
  minV: number
  maxV: number
  matIndex: number
  isQuadPair: boolean
}

interface PlaneBucket {
  axis: 'x' | 'y' | 'z'
  sign: 1 | -1
  coord: number
  rects: Rect2D[]
}

/**
 * Checks every axis-aligned box face (cross-material or overlapping box quads)
 * in a procedural furniture asset for coplanar overlapping faces that cause Z-fighting.
 * Cylinder/sphere end-cap fan triangles (single triangles sharing a cap plane) are ignored
 * unless they overlap a face of a different material.
 */
function findCoplanarOverlaps(geometry: THREE.BufferGeometry): string[] {
  const pos = geometry.getAttribute('position')
  const norm = geometry.getAttribute('normal')
  const groups = geometry.groups

  const matForVertex = (vIdx: number): number => {
    for (const g of groups) {
      if (vIdx >= g.start && vIdx < g.start + g.count) {
        return g.materialIndex ?? 0
      }
    }
    return 0
  }

  const buckets = new Map<string, PlaneBucket>()

  const getPlaneBucket = (axis: 'x' | 'y' | 'z', sign: 1 | -1, coord: number): PlaneBucket => {
    for (const b of buckets.values()) {
      if (b.axis === axis && b.sign === sign && Math.abs(b.coord - coord) < 0.05) {
        return b
      }
    }
    const key = `${axis}:${sign}:${Math.round(coord * 20)}`
    const bucket: PlaneBucket = { axis, sign, coord, rects: [] }
    buckets.set(key, bucket)
    return bucket
  }

  for (let i = 0; i < pos.count; i += 3) {
    const nx = norm.getX(i)
    const ny = norm.getY(i)
    const nz = norm.getZ(i)
    let axis: 'x' | 'y' | 'z' | null = null
    let sign: 1 | -1 = 1
    if (Math.abs(Math.abs(nx) - 1) < 0.01) {
      axis = 'x'
      sign = nx > 0 ? 1 : -1
    } else if (Math.abs(Math.abs(ny) - 1) < 0.01) {
      axis = 'y'
      sign = ny > 0 ? 1 : -1
    } else if (Math.abs(Math.abs(nz) - 1) < 0.01) {
      axis = 'z'
      sign = nz > 0 ? 1 : -1
    }
    if (!axis) continue

    const xs = [pos.getX(i), pos.getX(i + 1), pos.getX(i + 2)]
    const ys = [pos.getY(i), pos.getY(i + 1), pos.getY(i + 2)]
    const zs = [pos.getZ(i), pos.getZ(i + 1), pos.getZ(i + 2)]
    const coords = axis === 'x' ? xs : axis === 'y' ? ys : zs
    if (Math.max(...coords) - Math.min(...coords) > 0.02) continue

    const u = axis === 'x' ? ys : xs
    const v = axis === 'z' ? ys : zs
    const bucket = getPlaneBucket(axis, sign, coords[0])
    bucket.rects.push({
      minU: Math.min(...u),
      maxU: Math.max(...u),
      minV: Math.min(...v),
      maxV: Math.max(...v),
      matIndex: matForVertex(i),
      isQuadPair: false
    })
  }

  const overlaps: string[] = []
  const rectKey = (r: Rect2D) =>
    `${r.matIndex}:${Math.round(r.minU * 10)},${Math.round(r.maxU * 10)},${Math.round(r.minV * 10)},${Math.round(r.maxV * 10)}`

  for (const b of buckets.values()) {
    const counts = new Map<string, { rect: Rect2D; count: number }>()
    for (const r of b.rects) {
      const k = rectKey(r)
      const entry = counts.get(k)
      if (entry) {
        entry.count += 1
      } else {
        counts.set(k, { rect: r, count: 1 })
      }
    }

    const uniqueFaces: Rect2D[] = []
    for (const { rect, count } of counts.values()) {
      const isQuad = count >= 2
      const copies = isQuad ? Math.floor(count / 2) : 1
      for (let c = 0; c < copies; c++) {
        uniqueFaces.push({ ...rect, isQuadPair: isQuad })
      }
    }

    for (let i = 0; i < uniqueFaces.length; i++) {
      for (let j = i + 1; j < uniqueFaces.length; j++) {
        const a = uniqueFaces[i]
        const c = uniqueFaces[j]
        // Ignore same-material single-triangle cylinder cap fan slices sharing a plane
        if (a.matIndex === c.matIndex && (!a.isQuadPair || !c.isQuadPair)) continue
        const ou = Math.min(a.maxU, c.maxU) - Math.max(a.minU, c.minU)
        const ov = Math.min(a.maxV, c.maxV) - Math.max(a.minV, c.minV)
        if (ou > 0.2 && ov > 0.2) {
          overlaps.push(
            `${b.axis}${b.sign > 0 ? '+' : '-'}=${b.coord.toFixed(2)} mat(${a.matIndex} vs ${c.matIndex}) area=${(ou * ov).toFixed(1)}cm²`
          )
        }
      }
    }
  }

  return overlaps
}

test('no procedural furniture model has overlapping coplanar axis-aligned faces (Z-fighting)', () => {
  const failures: string[] = []
  for (const id of Object.keys(PROCEDURAL_FURNITURE_CATALOG)) {
    const asset = buildProceduralFurniture(id)
    const overlaps = findCoplanarOverlaps(asset.geometry)
    if (overlaps.length > 0) {
      failures.push(
        `${id}: ${overlaps.slice(0, 5).join('; ')}${overlaps.length > 5 ? ` (+${overlaps.length - 5} more)` : ''}`
      )
    }
    asset.geometry.dispose()
    asset.materials.forEach((m) => m.dispose())
  }
  assert.deepEqual(failures, [], `Z-fighting coplanar faces detected:\n${failures.join('\n')}`)
})

test('every furniture model fills its catalog footprint without leaving it', () => {
  const failures: string[] = []
  for (const [id, { widthCm, heightCm, depthCm }] of Object.entries(PROCEDURAL_FURNITURE_CATALOG)) {
    const asset = buildProceduralFurniture(id)
    const { min, max } = asset.geometry.boundingBox!
    // positive = sticks out of the box the floor plan reserves, negative = falls short of it
    const excess = [
      -widthCm / 2 - min.x,
      max.x - widthCm / 2,
      -min.y,
      max.y - heightCm,
      -depthCm / 2 - min.z,
      max.z - depthCm / 2
    ]
    if (excess.some((cm) => cm > 0.05 || cm < -1.2)) {
      failures.push(`${id}: ${excess.map((cm) => cm.toFixed(2)).join(' ')}`)
    }
    asset.geometry.dispose()
    asset.materials.forEach((m) => m.dispose())
  }
  assert.deepEqual(failures, [], `Models off their footprint:\n${failures.join('\n')}`)
})

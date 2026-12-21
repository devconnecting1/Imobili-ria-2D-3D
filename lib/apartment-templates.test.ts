import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { APARTMENT_TEMPLATES } from './apartment-templates'

import { computeWallOpening2D, parseDoorSwing } from '../src/floorplanner/opening_geometry'
import {
  getOpeningDefinition,
  isProceduralOpeningUrl
} from '../src/loaders/opening_catalog'
import {
  PROCEDURAL_FURNITURE_CATALOG,
  getFurnitureDefinition,
  isProceduralFurnitureUrl,
  parseProceduralFurnitureId
} from '../src/loaders/furniture_catalog'
import { buildProceduralFurniture } from '../src/loaders/procedural_furniture'

const WALL_HEIGHT_CM = 250

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) {
  const dx = x2 - x1
  const dy = y2 - y1
  const lenSq = dx * dx + dy * dy
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq))
  return {
    dist: Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)),
    t,
    len: Math.sqrt(lenSq)
  }
}

test('provides the single requested 8-room template with openings, procedural furniture, and recommendations', () => {
  assert.equal(APARTMENT_TEMPLATES.length, 1)
  const tpl = APARTMENT_TEMPLATES[0]
  assert.equal(tpl.id, 'residencia-suite-78')
  assert.equal(tpl.category, 'residencia')

  const roomNames = tpl.rooms.map((r) => r.name)
  for (const required of [
    'Suíte',
    'BWC Suíte',
    'BWC Social',
    'CIRC.',
    'Dormitório',
    'Sala',
    'Cozinha/Copa',
    'Serviços'
  ]) {
    assert.ok(roomNames.includes(required), `Missing required room: ${required}`)
  }
  assert.equal(tpl.rooms.length, 8)
  assert.equal(tpl.roomLabels.length, 8)

  const doors = tpl.data.items.filter((i) => i.item_type === 7)
  const windows = tpl.data.items.filter((i) => i.item_type === 3)
  const furniture = tpl.data.items.filter((i) => i.item_type !== 3 && i.item_type !== 7)
  assert.ok(doors.length >= 6, `Expected at least 6 doors, got ${doors.length}`)
  assert.ok(windows.length >= 6, `Expected at least 6 windows, got ${windows.length}`)
  assert.ok(furniture.length >= 20, `Expected richly furnished layout, got ${furniture.length}`)

  assert.ok(tpl.image.startsWith('/images/templates/'), `${tpl.id} must use local preview image`)
  assert.ok(tpl.recommendations.length >= 3, `${tpl.id} must include layout recommendations`)
  assert.ok(tpl.specsSummary.length > 0, `${tpl.id} must include specsSummary`)
})

test('every door and window snaps onto a wall, fits inside bounds, and does not overlap another opening', () => {
  for (const tpl of APARTMENT_TEMPLATES) {
    const { corners, walls } = tpl.data.floorplan
    const byWall = new Map<number, Array<{ name: string; minX: number; maxX: number }>>()

    for (const item of tpl.data.items) {
      if (item.item_type !== 3 && item.item_type !== 7) continue
      assert.ok(isProceduralOpeningUrl(item.model_url), `${tpl.id} / ${item.item_name}: expected procedural://opening/ URL`)
      const def = getOpeningDefinition(item.model_url)
      assert.ok(def, `${tpl.id} / ${item.item_name}: unknown procedural opening ${item.model_url}`)
      assert.equal(item.item_type, def.itemType, `${tpl.id} / ${item.item_name}: item_type mismatch`)

      const width = def.widthCm * item.scale_x
      const height = def.heightCm * item.scale_y
      const minY = item.ypos - height / 2
      const maxY = item.ypos + height / 2

      assert.ok(
        minY > 0 && maxY < WALL_HEIGHT_CM - 2,
        `${tpl.id} / ${item.item_name}: vertical bounds [${minY.toFixed(2)}, ${maxY.toFixed(2)}] outside (0, ${WALL_HEIGHT_CM})`
      )

      let bestIdx = -1
      let bestDist = Infinity
      let bestT = 0
      let bestLen = 0
      walls.forEach((wall, idx) => {
        const c1 = corners[wall.corner1]
        const c2 = corners[wall.corner2]
        const { dist, t, len } = pointToSegmentDist(item.xpos, item.zpos, c1.x, c1.y, c2.x, c2.y)
        if (dist < bestDist) {
          bestDist = dist
          bestIdx = idx
          bestT = t
          bestLen = len
        }
      })

      assert.ok(bestDist < 0.5, `${tpl.id} / ${item.item_name}: distance ${bestDist.toFixed(2)} cm from nearest wall`)

      const centerAlong = bestT * bestLen
      const minX = centerAlong - width / 2
      const maxX = centerAlong + width / 2
      assert.ok(
        minX >= 1 && maxX <= bestLen - 1,
        `${tpl.id} / ${item.item_name}: [${minX.toFixed(1)}, ${maxX.toFixed(1)}] clips wall length ${bestLen.toFixed(1)}`
      )

      const list = byWall.get(bestIdx) ?? []
      for (const other of list) {
        const overlaps = minX < other.maxX + 1 && maxX > other.minX - 1
        assert.equal(
          overlaps,
          false,
          `${tpl.id}: "${item.item_name}" [${minX.toFixed(1)}, ${maxX.toFixed(1)}] overlaps/touches "${other.name}" [${other.minX.toFixed(1)}, ${other.maxX.toFixed(1)}]`
        )
      }
      list.push({ name: item.item_name, minX, maxX })
      byWall.set(bestIdx, list)
    }
  }
})

test('every procedural furniture item matches its real 3D geometry, rests on the floor, and clears walls, doors, and other furniture', () => {
  const WALL_HALF_THICKNESS = 5 // wallThickness = 10 cm
  type Pt = { x: number; z: number }

  const getAxes = (pts: Pt[]) =>
    pts.map((a, i) => {
      const b = pts[(i + 1) % pts.length]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const len = Math.hypot(dx, dz) || 1
      return { x: -dz / len, z: dx / len }
    })

  const project = (pts: Pt[], axis: Pt): [number, number] => {
    let min = Infinity
    let max = -Infinity
    for (const p of pts) {
      const d = p.x * axis.x + p.z * axis.z
      if (d < min) min = d
      if (d > max) max = d
    }
    return [min, max]
  }

  const satOverlap = (a: Pt[], b: Pt[]) => {
    let minOv = Infinity
    for (const axis of [...getAxes(a), ...getAxes(b)]) {
      const [a0, a1] = project(a, axis)
      const [b0, b1] = project(b, axis)
      const ov = Math.min(a1, b1) - Math.max(a0, b0)
      if (ov <= 0) return 0
      if (ov < minOv) minOv = ov
    }
    return minOv
  }

  const realBoxes = new Map<string, { w: number; h: number; d: number; minY: number; maxY: number }>()
  for (const [id, def] of Object.entries(PROCEDURAL_FURNITURE_CATALOG)) {
    const asset = buildProceduralFurniture(id)
    const bb = asset.geometry.boundingBox!
    const w = bb.max.x - bb.min.x
    const h = bb.max.y - bb.min.y
    const d = bb.max.z - bb.min.z
    assert.ok(Math.abs(bb.min.y) < 0.25, `${id}: geometry minY=${bb.min.y.toFixed(2)} must rest on floor`)
    assert.ok(w <= def.widthCm + 0.5, `${id}: actual width ${w.toFixed(2)} exceeds catalog ${def.widthCm}`)
    assert.ok(h <= def.heightCm + 0.5, `${id}: actual height ${h.toFixed(2)} exceeds catalog ${def.heightCm}`)
    assert.ok(d <= def.depthCm + 0.5, `${id}: actual depth ${d.toFixed(2)} exceeds catalog ${def.depthCm}`)
    realBoxes.set(id, { w, h, d, minY: bb.min.y, maxY: bb.max.y })
  }

  for (const tpl of APARTMENT_TEMPLATES) {
    const { corners, walls } = tpl.data.floorplan
    const coords = Object.values(corners)
    const minX = Math.min(...coords.map((c) => c.x))
    const maxX = Math.max(...coords.map((c) => c.x))
    const minZ = Math.min(...coords.map((c) => c.y))
    const maxZ = Math.max(...coords.map((c) => c.y))

    const orientedItems: Array<{ name: string; pts: Pt[] }> = []

    for (const item of tpl.data.items) {
      if (item.item_type === 3 || item.item_type === 7) continue
      assert.ok(isProceduralFurnitureUrl(item.model_url), `${item.item_name}: expected procedural://furniture/ URL`)
      const def = getFurnitureDefinition(item.model_url)
      const id = parseProceduralFurnitureId(item.model_url)
      assert.ok(def && id, `${item.item_name}: unknown furniture ${item.model_url}`)
      assert.equal(item.item_type, def.itemType, `${item.item_name}: item_type mismatch`)

      const bottomY = item.ypos - (def.heightCm * item.scale_y) / 2
      assert.ok(Math.abs(bottomY) < 0.5, `${item.item_name}: bottomY ${bottomY} should sit flush on floor`)

      const bb = realBoxes.get(id)!
      const hw = (bb.w * item.scale_x) / 2
      const hd = (bb.d * item.scale_z) / 2
      const cos = Math.cos(item.rotation)
      const sin = Math.sin(item.rotation)
      const pts: Pt[] = [
        [-hw, -hd],
        [hw, -hd],
        [hw, hd],
        [-hw, hd]
      ].map(([lx, lz]) => ({
        x: item.xpos + lx * cos + lz * sin,
        z: item.zpos - lx * sin + lz * cos
      }))

      for (const p of pts) {
        assert.ok(
          p.x >= minX + WALL_HALF_THICKNESS &&
            p.x <= maxX - WALL_HALF_THICKNESS &&
            p.z >= minZ + WALL_HALF_THICKNESS &&
            p.z <= maxZ - WALL_HALF_THICKNESS,
          `${item.item_name}: corner (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) clips exterior wall face`
        )
      }

      // Rugs (type 8) lie beneath other furniture so skip collision checks for them
      if (item.item_type === 8) continue

      for (const w of walls) {
        const c1 = corners[w.corner1]
        const c2 = corners[w.corner2]
        const dx = c2.x - c1.x
        const dy = c2.y - c1.y
        const len = Math.hypot(dx, dy)
        const nx = (-dy / len) * WALL_HALF_THICKNESS
        const ny = (dx / len) * WALL_HALF_THICKNESS
        const wallPts: Pt[] = [
          { x: c1.x + nx, z: c1.y + ny },
          { x: c2.x + nx, z: c2.y + ny },
          { x: c2.x - nx, z: c2.y - ny },
          { x: c1.x - nx, z: c1.y - ny }
        ]
        const ov = satOverlap(pts, wallPts)
        assert.equal(
          ov > 0.05,
          false,
          `${item.item_name} clips wall ${w.corner1}->${w.corner2} by ${ov.toFixed(2)} cm`
        )
      }

      for (const other of orientedItems) {
        const ov = satOverlap(pts, other.pts)
        assert.equal(
          ov > 0.05,
          false,
          `${item.item_name} overlaps ${other.name} by ${ov.toFixed(2)} cm`
        )
      }
      orientedItems.push({ name: item.item_name, pts })
    }

    // Check door swing arcs and sliding door clearances against furniture
    for (const op of tpl.data.items) {
      if (op.item_type !== 7) continue
      const def = getOpeningDefinition(op.model_url)!
      const halfW = (def.widthCm * op.scale_x) / 2
      let bestWall = walls[0]
      let bestDist = Infinity
      for (const w of walls) {
        const c1 = corners[w.corner1]
        const c2 = corners[w.corner2]
        const { dist } = pointToSegmentDist(op.xpos, op.zpos, c1.x, c1.y, c2.x, c2.y)
        if (dist < bestDist) {
          bestDist = dist
          bestWall = w
        }
      }
      const sym = computeWallOpening2D(
        corners[bestWall.corner1],
        corners[bestWall.corner2],
        { x: op.xpos, y: op.zpos },
        halfW,
        op.item_type,
        op.description,
        op.model_url
      )
      assert.ok(sym)
      if (sym.door) {
        const { hinge, closedTip, openTip } = sym.door
        const radius = Math.hypot(closedTip.x - hinge.x, closedTip.y - hinge.y)
        const u1 = { x: (closedTip.x - hinge.x) / radius, z: (closedTip.y - hinge.y) / radius }
        const u2 = { x: (openTip.x - hinge.x) / radius, z: (openTip.y - hinge.y) / radius }
        for (const item of orientedItems) {
          for (let a = 0; a <= 10; a++) {
            for (let b = 0; b <= 10; b++) {
              const fa = a / 10
              const fb = b / 10
              const px =
                (1 - fa) * (1 - fb) * item.pts[0].x +
                fa * (1 - fb) * item.pts[1].x +
                fa * fb * item.pts[2].x +
                (1 - fa) * fb * item.pts[3].x
              const pz =
                (1 - fa) * (1 - fb) * item.pts[0].z +
                fa * (1 - fb) * item.pts[1].z +
                fa * fb * item.pts[2].z +
                (1 - fa) * fb * item.pts[3].z
              const vx = px - hinge.x
              const vz = pz - hinge.y
              const d1 = vx * u1.x + vz * u1.z
              const d2 = vx * u2.x + vz * u2.z
              const r = Math.hypot(vx, vz)
              assert.equal(
                d1 >= 0 && d2 >= 0 && r < radius - 1,
                false,
                `Door swing "${op.item_name}" hits "${item.name}"`
              )
            }
          }
        }
      } else {
        const n = sym.normal
        const band: Pt[] = [
          { x: sym.start.x + n.x * 40, z: sym.start.y + n.y * 40 },
          { x: sym.end.x + n.x * 40, z: sym.end.y + n.y * 40 },
          { x: sym.end.x - n.x * 40, z: sym.end.y - n.y * 40 },
          { x: sym.start.x - n.x * 40, z: sym.start.y - n.y * 40 }
        ]
        for (const item of orientedItems) {
          const ov = satOverlap(item.pts, band)
          assert.equal(
            ov > 0.5,
            false,
            `Sliding door "${op.item_name}" clearance blocked by "${item.name}" (${ov.toFixed(2)} cm)`
          )
        }
      }
    }
  }
})

test('computeWallOpening2D produces crisp single, double, storefront, sliding, and window CAD geometry', () => {
  assert.equal(parseDoorSwing('Porta Sala [swing:end-right]'), 'end-right')
  assert.equal(parseDoorSwing('Sem tag'), 'start-left')

  const door = computeWallOpening2D(
    { x: 0, y: 0 },
    { x: 400, y: 0 },
    { x: 200, y: 0 },
    40,
    7,
    'Porta [swing:start-right]',
    'procedural://opening/wood-interior-door'
  )
  assert.ok(door && door.kind === 'door' && door.symbolKind === 'door-swing' && door.door)
  assert.equal(door.start.x, 160)
  assert.equal(door.end.x, 240)
  assert.equal(door.door.hinge.x, 160)
  assert.equal(door.door.openTip.x, 160)
  assert.equal(door.door.openTip.y, -80)

  const win = computeWallOpening2D(
    { x: 0, y: 0 },
    { x: 0, y: 300 },
    { x: 0, y: 150 },
    50,
    3,
    'Janela',
    'procedural://opening/sliding-window'
  )
  assert.ok(win && win.kind === 'window' && !win.door)
  assert.equal(win.start.y, 100)
  assert.equal(win.end.y, 200)

  // Ignore regular furniture items
  assert.equal(computeWallOpening2D({ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 200, y: 0 }, 50, 1), null)
})

test('all procedural opening catalog thumbnails exist on disk', () => {
  const expectedFiles = [
    'storefront-entry.jpg',
    'glass-double-door.jpg',
    'sliding-glass-door.jpg',
    'interior-sliding-door.jpg',
    'wood-entry-door.jpg',
    'storefront-vitrine.jpg',
    'balcony-glazing.jpg',
    'sliding-window.jpg',
    'awning-window.jpg'
  ]
  for (const file of expectedFiles) {
    const full = path.join(process.cwd(), 'public', 'images', 'openings', file)
    assert.ok(existsSync(full), `Missing catalog cover image: ${full}`)
  }
})

test('every template wall references valid corners and has non-zero length', () => {
  for (const tpl of APARTMENT_TEMPLATES) {
    const { corners, walls } = tpl.data.floorplan
    assert.ok(walls.length >= 10, `${tpl.id} should contain complete walls`)
    for (const wall of walls) {
      const c1 = corners[wall.corner1]
      const c2 = corners[wall.corner2]
      assert.ok(c1, `${tpl.id}: missing corner1 ${wall.corner1}`)
      assert.ok(c2, `${tpl.id}: missing corner2 ${wall.corner2}`)
      const len = Math.hypot(c2.x - c1.x, c2.y - c1.y)
      assert.ok(len >= 15, `${tpl.id}: wall ${wall.corner1}->${wall.corner2} too short (${len} cm)`)
    }
  }
})

test('all template bounding boxes are realistic metric property dimensions (cm)', () => {
  for (const tpl of APARTMENT_TEMPLATES) {
    const coords = Object.values(tpl.data.floorplan.corners)
    const minX = Math.min(...coords.map((c) => c.x))
    const maxX = Math.max(...coords.map((c) => c.x))
    const minY = Math.min(...coords.map((c) => c.y))
    const maxY = Math.max(...coords.map((c) => c.y))
    const widthM = (maxX - minX) / 100
    const heightM = (maxY - minY) / 100
    assert.ok(widthM >= 5 && widthM <= 15, `${tpl.id} width ${widthM}m out of range`)
    assert.ok(heightM >= 4 && heightM <= 12, `${tpl.id} height ${heightM}m out of range`)
  }
})

test('every corner connects to at least 2 walls so rooms close cleanly', () => {
  for (const tpl of APARTMENT_TEMPLATES) {
    const degree = new Map<string, number>()
    for (const id of Object.keys(tpl.data.floorplan.corners)) {
      degree.set(id, 0)
    }
    for (const wall of tpl.data.floorplan.walls) {
      degree.set(wall.corner1, (degree.get(wall.corner1) ?? 0) + 1)
      degree.set(wall.corner2, (degree.get(wall.corner2) ?? 0) + 1)
    }
    for (const [id, count] of degree.entries()) {
      assert.ok(count >= 2, `${tpl.id}: dangling corner ${id} has degree ${count}`)
    }
  }
})

test('template totalArea matches the sum of listed room areas', () => {
  const parsePtArea = (value: string) =>
    Number.parseFloat(value.replace('m²', '').replace(',', '.').trim())

  for (const tpl of APARTMENT_TEMPLATES) {
    const total = parsePtArea(tpl.totalArea)
    const sum = tpl.rooms.reduce((acc, room) => acc + parsePtArea(room.area), 0)
    assert.ok(
      Math.abs(total - sum) <= 0.1,
      `${tpl.id}: totalArea (${total}) differs from sum of rooms (${sum.toFixed(2)})`
    )
  }
})

test('residencia-suite-78 defines 8 valid floor textures using granilite-claro and basalto-cinza', () => {
  const tpl = APARTMENT_TEMPLATES.find((t) => t.id === 'residencia-suite-78')!
  const floorTextures = tpl.data.floorplan.newFloorTextures as Record<
    string,
    { url: string; scale: number }
  >
  const entries = Object.entries(floorTextures)
  assert.equal(entries.length, 8)

  const cornerIds = new Set(Object.keys(tpl.data.floorplan.corners))
  let graniliteCount = 0
  let basaltoCount = 0

  for (const [key, entry] of entries) {
    const keyCorners = key.split(',')
    assert.ok(keyCorners.length >= 4, `Room texture key should list at least 4 corners: ${key}`)
    const sortedKey = [...keyCorners].sort().join()
    assert.equal(key, sortedKey, `Room texture key must be sorted to match room.getUuid(): ${key}`)
    for (const cid of keyCorners) {
      assert.ok(cornerIds.has(cid), `Unknown corner ID "${cid}" in room texture key: ${key}`)
    }
    assert.ok(entry.url.startsWith('/images/floors/'), `Expected local floor asset: ${entry.url}`)
    const fullPath = path.join(process.cwd(), 'public', entry.url)
    assert.ok(existsSync(fullPath), `Missing floor asset file: ${fullPath}`)
    if (entry.url === '/images/floors/granilite-claro.png') graniliteCount += 1
    if (entry.url === '/images/floors/basalto-cinza.png') basaltoCount += 1
  }

  assert.equal(graniliteCount, 7)
  assert.equal(basaltoCount, 1)
  assert.ok(
    tpl.recommendations.some((r) => r.includes('Granilite Claro') && r.includes('Basalto Cinza')),
    'Template recommendations should explain the Granilite Claro + Basalto Cinza floor pairing'
  )
})

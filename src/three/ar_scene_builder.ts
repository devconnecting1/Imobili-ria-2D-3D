import * as THREE from 'three'
import type { Blueprint3DTemplate } from '../indexdb/blueprint-template'
import {
  PROCEDURAL_OPENING_CATALOG,
  isProceduralOpeningUrl,
  parseProceduralOpeningId
} from '../loaders/opening_catalog'
import { buildProceduralOpening } from '../loaders/procedural_openings'
import { doorPose, hangDoorLeaves } from '../loaders/door_leaves'
import { computeWallOpening2D } from '../floorplanner/opening_geometry'
import { isProceduralFurnitureUrl, parseProceduralFurnitureId } from '../loaders/furniture_catalog'
import { buildProceduralFurniture } from '../loaders/procedural_furniture'
import { Floorplan } from '../model/floorplan'
import type { Model } from '../model/model'
import {
  computeFloorplanBoundsCm,
  projectOpeningOntoWall,
  type FloorplanBoundsCm
} from './ar_math'

const DEFAULT_WALL_HEIGHT_CM = 250
const DEFAULT_WALL_THICKNESS_CM = 10

export interface BuiltArModel {
  /** Root group already centered horizontally at (0,0,0) with floor at y=0, in centimeter units */
  root: THREE.Group
  /** Real-world floorplan bounds in cm */
  boundsCm: FloorplanBoundsCm
  /** Number of rendered walls */
  wallCount: number
  /** Number of rendered architectural openings */
  openingCount: number
}

function createProceduralWoodTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = '#d4b28a'
  ctx.fillRect(0, 0, 512, 512)

  const rows = 10
  const rowH = 512 / rows
  const palette = ['#d8b892', '#cfa97f', '#e0c4a0', '#c9a176', '#dab991']

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 128 + (r * 41) % 72
    const plankW = 256
    for (let x = -plankW; x < 512 + plankW; x += plankW) {
      const idx = Math.abs((r * 7 + Math.floor((x + offset) / plankW) * 3) % palette.length)
      ctx.fillStyle = palette[idx]
      ctx.fillRect(x + offset, r * rowH, plankW - 1.5, rowH - 1.5)

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(110, 74, 40, 0.10)'
      ctx.lineWidth = 1.0
      for (let g = 0; g < 5; g++) {
        const gy = r * rowH + 6 + g * ((rowH - 12) / 5)
        ctx.beginPath()
        ctx.moveTo(x + offset, gy)
        ctx.bezierCurveTo(
          x + offset + plankW * 0.3,
          gy + ((g % 2) * 2 - 1) * 1.6,
          x + offset + plankW * 0.7,
          gy - ((g % 2) * 2 - 1) * 1.6,
          x + offset + plankW - 1.5,
          gy
        )
        ctx.stroke()
      }
    }
    ctx.fillStyle = 'rgba(92, 60, 32, 0.16)'
    ctx.fillRect(0, (r + 1) * rowH - 1.5, 512, 1.5)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  tex.repeat.set(0.011, 0.011)
  return tex
}

function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124)
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.36)')
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.18)')
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Find closed exterior/room polygon loops from serialized corners and walls so the
 * AR model gets solid wood flooring everywhere rooms exist (works cleanly offline/USDZ).
 */
function buildFloorPolygonPoints(
  corners: Record<string, { x: number; y: number }>,
  bounds: FloorplanBoundsCm
): THREE.Vector2[] {
  // Build clean bounding base floor under the footprint using room polygon when convex/simple
  // or per-room shapes derived from live Model when available.
  return [
    new THREE.Vector2(bounds.minX, bounds.minZ),
    new THREE.Vector2(bounds.maxX, bounds.minZ),
    new THREE.Vector2(bounds.maxX, bounds.maxZ),
    new THREE.Vector2(bounds.minX, bounds.maxZ)
  ]
}

interface ArOpeningItem {
  item_name: string
  item_type: number
  model_url: string
  xpos: number
  ypos: number
  zpos: number
  rotation: number
  scale_x: number
  scale_y: number
  scale_z: number
}

/**
 * Build a clean, watertight, CORS-free 3D architectural model Group (in cm) from
 * any serialized Blueprint3D floorplan/template. Works across Live Camera AR,
 * WebXR hit-test AR, and iOS Quick Look USDZ export.
 */
export function buildArGroupFromSerialized(
  data: Blueprint3DTemplate,
  roomPolygons?: Array<Array<{ x: number; y: number }>>,
  options: { floors?: boolean } = {}
): BuiltArModel {
  const corners = data.floorplan.corners
  const walls = data.floorplan.walls
  const items = (data.items ?? []) as ArOpeningItem[]
  const boundsCm = computeFloorplanBoundsCm(corners)

  const root = new THREE.Group()
  root.name = 'ARFloorplanRoot'

  // Inner group offset so bounding box center sits at (0, 0, 0) and floor at y = 0
  const modelGroup = new THREE.Group()
  modelGroup.name = 'ARFloorplanContent'
  modelGroup.position.set(-boundsCm.centerX, 0, -boundsCm.centerZ)
  root.add(modelGroup)

  // a caller that lays its own floors, room by room, turns these off
  const withFloors = options.floors !== false
  const woodTex = withFloors ? createProceduralWoodTexture() : null
  const floorMat = new THREE.MeshStandardMaterial({
    color: woodTex ? 0xffffff : 0xc89b6e,
    ...(woodTex ? { map: woodTex } : {}),
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide
  })

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xf2efe9,
    roughness: 0.88,
    metalness: 0.0
  })

  const slabMat = new THREE.MeshStandardMaterial({
    color: 0xe6e2da,
    roughness: 0.9,
    metalness: 0.0
  })

  // 1. Floor polygons (derive exact room loops via Floorplan so L-shaped plans never have phantom floor)
  let resolvedPolys = roomPolygons
  if (!resolvedPolys || resolvedPolys.length === 0) {
    try {
      const tempFp = new Floorplan()
      tempFp.loadFloorplan(data.floorplan)
      resolvedPolys = tempFp
        .getRooms()
        .map((room) => room.interiorCorners.map((c) => ({ x: c.x, y: c.y })))
        .filter((poly) => poly.length >= 3)
    } catch {
      resolvedPolys = []
    }
  }

  const polys =
    resolvedPolys.length > 0
      ? resolvedPolys.map((poly) => poly.map((p) => new THREE.Vector2(p.x, p.y)))
      : [buildFloorPolygonPoints(corners, boundsCm)]

  for (const pts of polys) {
    if (pts.length < 3) continue
    const shape = new THREE.Shape(pts)
    const floorGeom = new THREE.ShapeGeometry(shape)
    // Align Shape XY -> XZ plane matching Blueprint3D (x -> x, y -> z)
    floorGeom.rotateX(Math.PI / 2)
    const floorMesh = new THREE.Mesh(floorGeom, floorMat)
    floorMesh.position.y = 0.25
    floorMesh.receiveShadow = true
    if (withFloors) modelGroup.add(floorMesh)

    // Thin architectural plinth slab beneath each room for grounded tabletop look
    const slabGeom = new THREE.ExtrudeGeometry(shape, { depth: 6, bevelEnabled: false })
    slabGeom.rotateX(Math.PI / 2)
    const slabMesh = new THREE.Mesh(slabGeom, slabMat)
    slabMesh.position.y = 0
    modelGroup.add(slabMesh)
  }

  // Soft contact shadow directly under the architectural base
  const shadowTex = createContactShadowTexture()
  if (shadowTex) {
    const pad = 140
    const shadowGeom = new THREE.PlaneGeometry(
      boundsCm.widthCm + pad * 2,
      boundsCm.depthCm + pad * 2
    )
    shadowGeom.rotateX(-Math.PI / 2)
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.7
    })
    const shadowMesh = new THREE.Mesh(shadowGeom, shadowMat)
    shadowMesh.position.set(boundsCm.centerX, -6.4, boundsCm.centerZ)
    modelGroup.add(shadowMesh)
  }

  // 2. Match openings to their host walls for exact hole extrusion
  const wallOpenings = new Map<number, Array<{ alongCm: number; halfW: number; minY: number; maxY: number }>>()
  const openingMeshes: THREE.Object3D[] = []

  for (const item of items) {
    if (item.item_type !== 3 && item.item_type !== 7) continue
    if (!isProceduralOpeningUrl(item.model_url)) continue

    const openingId = parseProceduralOpeningId(item.model_url)
    if (!openingId) continue
    const def = PROCEDURAL_OPENING_CATALOG[openingId]

    // Find closest host wall
    let bestWallIdx = -1
    let bestDist = Infinity
    let bestAlong = 0

    for (let wi = 0; wi < walls.length; wi++) {
      const w = walls[wi]
      const c1 = corners[w.corner1]
      const c2 = corners[w.corner2]
      if (!c1 || !c2) continue
      const proj = projectOpeningOntoWall(c1, c2, { x: item.xpos, z: item.zpos })
      if (proj.dist < bestDist) {
        bestDist = proj.dist
        bestWallIdx = wi
        bestAlong = proj.alongCm
      }
    }

    const sx = item.scale_x || 1
    const sy = item.scale_y || 1
    const sz = item.scale_z || 1
    const halfW = (def.widthCm * sx) / 2
    const halfH = (def.heightCm * sy) / 2

    if (bestWallIdx >= 0 && bestDist < 20) {
      const list = wallOpenings.get(bestWallIdx) ?? []
      list.push({
        alongCm: bestAlong,
        halfW,
        minY: item.ypos - halfH,
        maxY: item.ypos + halfH
      })
      wallOpenings.set(bestWallIdx, list)
    }

    // Build real multi-part PBR procedural opening mesh
    const asset = buildProceduralOpening(openingId)
    asset.geometry.computeBoundingBox()
    const bb = asset.geometry.boundingBox
    if (bb) {
      asset.geometry.translate(
        -0.5 * (bb.max.x + bb.min.x),
        -0.5 * (bb.max.y + bb.min.y),
        -0.5 * (bb.max.z + bb.min.z)
      )
    }
    const mesh = new THREE.Mesh(asset.geometry, asset.materials)
    mesh.name = item.item_name || openingId
    mesh.position.set(item.xpos, item.ypos, item.zpos)
    mesh.scale.set(sx, sy, sz)

    if (bestWallIdx >= 0 && bestDist < 20) {
      const w = walls[bestWallIdx]
      const c1 = corners[w.corner1]
      const c2 = corners[w.corner2]
      mesh.rotation.y = Math.atan2(-(c2.y - c1.y), c2.x - c1.x)
    } else {
      mesh.rotation.y = item.rotation || 0
    }

    mesh.castShadow = true
    mesh.receiveShadow = true

    if (asset.leaves.length > 0 && bestWallIdx >= 0 && bestDist < 20) {
      const c1 = corners[walls[bestWallIdx].corner1]
      const c2 = corners[walls[bestWallIdx].corner2]
      const opening2D = computeWallOpening2D(
        c1,
        c2,
        { x: item.xpos, y: item.zpos },
        halfW,
        item.item_type,
        (item as ArOpeningItem & { description?: string }).description,
        item.model_url
      )
      hangDoorLeaves(
        mesh,
        asset.leaves,
        doorPose(opening2D, c1, c2, { x: item.xpos, z: item.zpos }, mesh.rotation.y)
      )
    }
    openingMeshes.push(mesh)
  }

  // 3. Build solid 3D extruded walls with clamped hole cutouts for every opening
  for (let wi = 0; wi < walls.length; wi++) {
    const w = walls[wi]
    const c1 = corners[w.corner1]
    const c2 = corners[w.corner2]
    if (!c1 || !c2) continue

    const dx = c2.x - c1.x
    const dy = c2.y - c1.y
    const len = Math.hypot(dx, dy)
    if (len < 1) continue

    const wallShape = new THREE.Shape([
      new THREE.Vector2(0, 0),
      new THREE.Vector2(len, 0),
      new THREE.Vector2(len, DEFAULT_WALL_HEIGHT_CM),
      new THREE.Vector2(0, DEFAULT_WALL_HEIGHT_CM)
    ])

    const holes = wallOpenings.get(wi) ?? []
    const eps = 0.08
    for (const h of holes) {
      const minX = Math.max(eps, h.alongCm - h.halfW)
      const maxX = Math.min(len - eps, h.alongCm + h.halfW)
      const minY = Math.max(eps, h.minY)
      const maxY = Math.min(DEFAULT_WALL_HEIGHT_CM - eps, h.maxY)
      if (maxX <= minX + 0.5 || maxY <= minY + 0.5) continue
      wallShape.holes.push(
        new THREE.Path([
          new THREE.Vector2(minX, minY),
          new THREE.Vector2(maxX, minY),
          new THREE.Vector2(maxX, maxY),
          new THREE.Vector2(minX, maxY)
        ])
      )
    }

    const wallGeom = new THREE.ExtrudeGeometry(wallShape, {
      depth: DEFAULT_WALL_THICKNESS_CM,
      bevelEnabled: false
    })
    wallGeom.translate(0, 0, -DEFAULT_WALL_THICKNESS_CM / 2)

    const wallMesh = new THREE.Mesh(wallGeom, wallMat)
    wallMesh.position.set(c1.x, 0, c1.y)
    wallMesh.rotation.y = Math.atan2(-dy, dx)
    wallMesh.castShadow = true
    wallMesh.receiveShadow = true
    modelGroup.add(wallMesh)
  }

  for (const openingMesh of openingMeshes) {
    modelGroup.add(openingMesh)
  }

  // 4. Add procedural furniture items so PDF 3D renders match the live furnished layout
  for (const item of items) {
    if (item.item_type === 3 || item.item_type === 7) continue
    if (!isProceduralFurnitureUrl(item.model_url)) continue
    const furnitureId = parseProceduralFurnitureId(item.model_url)
    if (!furnitureId) continue

    const asset = buildProceduralFurniture(furnitureId)
    asset.geometry.computeBoundingBox()
    const bb = asset.geometry.boundingBox
    if (bb) {
      asset.geometry.translate(
        -0.5 * (bb.max.x + bb.min.x),
        -0.5 * (bb.max.y + bb.min.y),
        -0.5 * (bb.max.z + bb.min.z)
      )
    }
    const mesh = new THREE.Mesh(asset.geometry, asset.materials)
    mesh.name = item.item_name || furnitureId
    mesh.userData.isFurniture = true
    mesh.position.set(item.xpos, item.ypos, item.zpos)
    mesh.rotation.y = item.rotation || 0
    mesh.scale.set(item.scale_x || 1, item.scale_y || 1, item.scale_z || 1)
    mesh.castShadow = true
    mesh.receiveShadow = true
    modelGroup.add(mesh)
  }

  return {
    root,
    boundsCm,
    wallCount: walls.length,
    openingCount: openingMeshes.length
  }
}

/**
 * Build an AR model directly from the user's live Blueprint3D Model, preserving
 * exact room floor shapes AND any custom furniture items already loaded in the scene.
 */
export function buildArGroupFromModel(model: Model): BuiltArModel {
  const serialized = JSON.parse(model.exportSerialized()) as Blueprint3DTemplate
  const roomPolygons = model.floorplan
    .getRooms()
    .map((room) => room.interiorCorners.map((c) => ({ x: c.x, y: c.y })))
    .filter((poly) => poly.length >= 3)

  const built = buildArGroupFromSerialized(serialized, roomPolygons)
  const modelGroup = built.root.getObjectByName('ARFloorplanContent')

  // Include non-opening furniture meshes placed by the user
  if (modelGroup) {
    for (const item of model.scene.getItems()) {
      const t = item.metadata?.itemType
      if (t === 3 || t === 7) continue
      const clone = item.clone(true)
      clone.visible = true
      clone.castShadow = true
      clone.receiveShadow = true
      modelGroup.add(clone)
    }
  }

  return built
}

/** Recursively dispose geometries, materials, and textures owned by an AR model group */
export function disposeArGroup(group: THREE.Object3D | null): void {
  if (!group) return
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()

  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.geometry) {
      geometries.add(mesh.geometry)
    }
    if (mesh.material) {
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const mat of list) {
        materials.add(mat)
        const anyMat = mat as THREE.MeshStandardMaterial
        if (anyMat.map) textures.add(anyMat.map)
        if (anyMat.normalMap) textures.add(anyMat.normalMap)
        if (anyMat.roughnessMap) textures.add(anyMat.roughnessMap)
      }
    }
  })

  textures.forEach((t) => t.dispose())
  materials.forEach((m) => m.dispose())
  geometries.forEach((g) => g.dispose())
}

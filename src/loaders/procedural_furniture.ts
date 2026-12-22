import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  PROCEDURAL_FURNITURE_CATALOG,
  parseProceduralFurnitureId,
  type ProceduralFurnitureId
} from './furniture_catalog'

export interface ProceduralFurnitureAsset {
  geometry: THREE.BufferGeometry
  materials: THREE.Material[]
}

interface PartEntry {
  geometry: THREE.BufferGeometry
  materialIndex: number
}

function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone()
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals()
  }
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2))
  }
  g.deleteAttribute('color')
  return g
}

function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  materialIndex: number
): PartEntry {
  const g = normalizeForMerge(new THREE.BoxGeometry(w, h, d))
  g.translate(x, y, z)
  return { geometry: g, materialIndex }
}

function cyl(
  rTop: number,
  rBottom: number,
  h: number,
  x: number,
  y: number,
  z: number,
  materialIndex: number,
  radialSegments = 16,
  rotX = 0,
  rotZ = 0
): PartEntry {
  const g = normalizeForMerge(new THREE.CylinderGeometry(rTop, rBottom, h, radialSegments))
  if (rotX) g.rotateX(rotX)
  if (rotZ) g.rotateZ(rotZ)
  g.translate(x, y, z)
  return { geometry: g, materialIndex }
}

function sphere(
  radius: number,
  x: number,
  y: number,
  z: number,
  materialIndex: number,
  scaleX = 1,
  scaleY = 1,
  scaleZ = 1
): PartEntry {
  const g = normalizeForMerge(new THREE.SphereGeometry(radius, 12, 10))
  g.scale(scaleX, scaleY, scaleZ)
  g.translate(x, y, z)
  return { geometry: g, materialIndex }
}

/**
 * Neutral architectural material palette matching the white / dark-gray app aesthetic.
 * Indices:
 * 0: matteWhite   1: offWhite     2: lightOak    3: charcoal
 * 4: darkGray     5: midGray      6: steel       7: screenDark
 * 8: glassClear   9: foliage      10: ceramic    11: rugGray
 * 12: brick
 */
function createFurnitureMaterials(): THREE.Material[] {
  return [
    new THREE.MeshStandardMaterial({ color: 0xf4f4f3, roughness: 0.56, metalness: 0.02 }), // 0 matteWhite
    new THREE.MeshStandardMaterial({ color: 0xe9e8e4, roughness: 0.84, metalness: 0.0 }),  // 1 offWhite linen
    new THREE.MeshStandardMaterial({ color: 0xc8b298, roughness: 0.68, metalness: 0.02 }), // 2 lightOak
    new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.48, metalness: 0.14 }), // 3 charcoal
    new THREE.MeshStandardMaterial({ color: 0x4b4b4f, roughness: 0.82, metalness: 0.04 }), // 4 darkGray fabric
    new THREE.MeshStandardMaterial({ color: 0x8d8d92, roughness: 0.78, metalness: 0.02 }), // 5 midGray fabric
    new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.24, metalness: 0.86 }), // 6 brushed steel
    new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.18, metalness: 0.4 }),  // 7 screen/gloss dark
    new THREE.MeshPhysicalMaterial({                                                       // 8 clear glass
      color: 0xdbe4ea,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide
    }),
    new THREE.MeshStandardMaterial({ color: 0x4d5d4e, roughness: 0.82, metalness: 0.0 }),  // 9 muted sage foliage
    new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.18, metalness: 0.04 }), // 10 ceramic porcelain
    new THREE.MeshStandardMaterial({ color: 0xd7d6d2, roughness: 0.96, metalness: 0.0 }),  // 11 rug woven gray
    new THREE.MeshStandardMaterial({ color: 0x9c5540, roughness: 0.9, metalness: 0.0 })    // 12 brick
  ]
}

function finalizeParts(parts: PartEntry[], allMaterials: THREE.Material[]): ProceduralFurnitureAsset {
  const usedIndices = Array.from(new Set(parts.map((p) => p.materialIndex))).sort((a, b) => a - b)
  const remap = new Map<number, number>()
  usedIndices.forEach((orig, idx) => remap.set(orig, idx))
  const materials = usedIndices.map((idx) => allMaterials[idx])

  // Group by material so each material has one clean draw range
  const sortedParts = [...parts].sort((a, b) => a.materialIndex - b.materialIndex)
  const geoms = sortedParts.map((p) => p.geometry)
  const merged = mergeGeometries(geoms, false)
  if (!merged) {
    throw new Error('Failed to merge procedural furniture geometries')
  }
  merged.clearGroups()

  let offset = 0
  let currentMat = -1
  let groupStart = 0
  for (const part of sortedParts) {
    const count = part.geometry.getAttribute('position').count
    const mapped = remap.get(part.materialIndex) ?? 0
    if (mapped !== currentMat) {
      if (currentMat >= 0) {
        merged.addGroup(groupStart, offset - groupStart, currentMat)
      }
      currentMat = mapped
      groupStart = offset
    }
    offset += count
    part.geometry.dispose()
  }
  if (currentMat >= 0) {
    merged.addGroup(groupStart, offset - groupStart, currentMat)
  }

  merged.computeBoundingBox()
  merged.computeBoundingSphere()

  // Dispose unused materials
  allMaterials.forEach((mat, idx) => {
    if (!remap.has(idx)) mat.dispose()
  })

  return { geometry: merged, materials }
}

/**
 * Local coordinate convention:
 * - Centered on X/Z, floor sits at y = 0 (Item constructor re-centers bounding box).
 * - Front faces +Z when rotation.y = 0.
 */
function buildParts(id: ProceduralFurnitureId): PartEntry[] {
  const def = PROCEDURAL_FURNITURE_CATALOG[id]
  const W = def.widthCm
  const H = def.heightCm
  const D = def.depthCm
  const parts: PartEntry[] = []

  switch (id) {
    case 'bed-queen': {
      // Base + legs (tucked in front of headboard, inset from sides)
      parts.push(box(W - 5, 18, D - 12, 0, 19, 5, 2))
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(cyl(3, 2.5, 10, sx * (W / 2 - 10), 5, sz * (D / 2 - 12), 3, 10))
        }
      }
      // Upholstered headboard at back (-Z), ends below top cap
      parts.push(box(W - 4, H - 16, 10, 0, 10 + (H - 16) / 2, -D / 2 + 5, 4))
      parts.push(box(W, 6, 11, 0, H - 3, -D / 2 + 5.5, 3))
      // Mattress
      parts.push(box(W - 8, 22, D - 14, 0, 39, 4, 1))
      // Two pillows near headboard
      parts.push(box(64, 12, 38, -36, 55, -D / 2 + 34, 0))
      parts.push(box(64, 12, 38, 36, 55, -D / 2 + 34, 0))
      // Folded blanket throw at foot (+Z) — front lip ends strictly below top sheet bottom (47.5)
      parts.push(box(W - 5, 5, 76, 0, 50, D / 2 - 42, 4))
      parts.push(box(W - 5, 15.5, 4, 0, 39.75, D / 2 - 4, 4))
      return parts
    }
    case 'bed-single': {
      parts.push(box(W - 5, 16, D - 11, 0, 18, 4.5, 2))
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(cyl(2.6, 2.2, 10, sx * (W / 2 - 8), 5, sz * (D / 2 - 10), 3, 10))
        }
      }
      parts.push(box(W, H - 10, 9, 0, (H - 10) / 2 + 10, -D / 2 + 4.5, 5))
      parts.push(box(W - 8, 20, D - 14, 0, 36, 4, 1))
      parts.push(box(58, 11, 36, 0, 51, -D / 2 + 33, 0))
      parts.push(box(W - 5, 4.5, 68, 0, 47, D / 2 - 38, 4))
      return parts
    }
    case 'nightstand': {
      parts.push(box(W, H - 12, D - 4, 0, 12 + (H - 12) / 2, -2, 2))
      parts.push(box(W - 4, 15, 2, 0, H - 12, D / 2 - 3, 0))
      parts.push(box(W - 4, 15, 2, 0, 22, D / 2 - 3, 0))
      parts.push(cyl(1.4, 1.4, 2.0, 0, H - 12, D / 2 - 1, 3, 8, Math.PI / 2))
      parts.push(cyl(1.4, 1.4, 2.0, 0, 22, D / 2 - 1, 3, 8, Math.PI / 2))
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(cyl(2.0, 1.4, 12, sx * (W / 2 - 5), 6, sz * (D / 2 - 6) - 2, 3, 8))
        }
      }
      return parts
    }
    case 'wardrobe-3p':
    case 'wardrobe-2p': {
      const doors = id === 'wardrobe-3p' ? 3 : 2
      parts.push(box(W - 2, 8, D - 6.8, 0, 4, -2.6, 3)) // recessed toe kick (inset from sides/back)
      parts.push(box(W, H - 8, D - 4.5, 0, 8 + (H - 8) / 2, -2.25, 0))
      const doorW = (W - 2) / doors - 1.5
      for (let i = 0; i < doors; i++) {
        const dx = -W / 2 + (W / doors) * (i + 0.5)
        parts.push(box(doorW, H - 14, 2.2, dx, 11 + (H - 14) / 2, D / 2 - 3.4, 0))
        // Vertical dark handle
        const hx = i === 1 && doors === 3 ? dx - doorW / 2 + 6 : dx + (i % 2 === 0 ? doorW / 2 - 6 : -doorW / 2 + 6)
        parts.push(box(1.8, 36, 2.2, hx, 112, D / 2 - 1.1, 3))
      }
      return parts
    }
    case 'desk-office': {
      const deskH = 75
      parts.push(box(W, 3.6, D, 0, deskH - 1.8, 0, 2))
      for (const sx of [-1, 1]) {
        parts.push(box(3.2, deskH - 3.6, 3.2, sx * (W / 2 - 4), (deskH - 3.6) / 2, -D / 2 + 4, 3))
        parts.push(box(3.2, deskH - 3.6, 3.2, sx * (W / 2 - 4), (deskH - 3.6) / 2, D / 2 - 4, 3))
        parts.push(box(2.5, 2.5, D - 10, sx * (W / 2 - 4), 18, 0, 3))
      }
      // Sleek laptop silhouette on top (stays below 95cm window sill)
      parts.push(box(32, 1.2, 22, -6, deskH + 0.6, 4, 6))
      parts.push(box(31.4, 17, 1.2, -6, deskH + 9.1, -7, 7))
      return parts
    }
    case 'chair-modern': {
      parts.push(box(W - 4, 4, D - 4, 0, 44, 0, 0))
      parts.push(box(W - 4, 33, 4, 0, 46 + 16.5, -D / 2 + 3, 0))
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(cyl(2.0, 1.4, 42, sx * (W / 2 - 6), 21, sz * (D / 2 - 6), 2, 8))
        }
      }
      return parts
    }
    case 'sofa-3s': {
      // Base frame + back tucked cleanly between arms (zero shared outer faces)
      parts.push(box(W - 28, 24, D - 4, 0, 22, -2, 4))
      parts.push(box(W - 28, 37, 16, 0, 34 + 37 / 2, -D / 2 + 8, 4))
      parts.push(box(14, 34, D, -W / 2 + 7, 44, 0, 4))
      parts.push(box(14, 34, D, W / 2 - 7, 44, 0, 4))
      // 3 seat cushions & 3 back cushions
      const cw = (W - 32) / 3
      for (let i = 0; i < 3; i++) {
        const cx = -W / 2 + 16 + cw * (i + 0.5)
        parts.push(box(cw - 2, 12, D - 24, cx, 39, 9, 5))
        parts.push(box(cw - 3, 30, 14, cx, 59, -D / 2 + 21, 5))
      }
      // Accent throw pillow (rests cleanly above seat cushion, zero coplanar overlap with back cushion)
      parts.push(box(32, 26, 9, -W / 2 + 28, 58, -D / 2 + 30, 1))
      // Slim dark legs
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(cyl(2.4, 1.6, 10, sx * (W / 2 - 12), 5, sz * (D / 2 - 12), 3, 8))
        }
      }
      return parts
    }
    case 'armchair': {
      // Back sits cleanly above base (zero shared side faces)
      parts.push(box(W - 8, 22, D - 8, 0, 26, 0, 5))
      parts.push(box(W - 8, 34, 14, 0, 37 + 17, -D / 2 + 10, 5))
      parts.push(box(W - 14, 11, D - 18, 0, 40, 6, 1))
      for (const sx of [-1, 1]) {
        parts.push(box(6, 4, D - 14, sx * (W / 2 - 3), 56, 0, 2))
        parts.push(box(4.5, 54, 4.5, sx * (W / 2 - 3), 27, -D / 2 + 8, 2))
        parts.push(box(4.5, 54, 4.5, sx * (W / 2 - 3), 27, D / 2 - 8, 2))
      }
      return parts
    }
    case 'coffee-table': {
      parts.push(box(W, 4, D, 0, H - 2, 0, 2))
      parts.push(box(W - 16, 2.5, D - 16, 0, 12, 0, 3))
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(box(3, H - 4, 3, sx * (W / 2 - 8), (H - 4) / 2, sz * (D / 2 - 8), 3))
        }
      }
      return parts
    }
    case 'dining-table': {
      parts.push(box(W, 4, D, 0, H - 2, 0, 2))
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(cyl(3.2, 2.2, H - 4, sx * (W / 2 - 10), (H - 4) / 2, sz * (D / 2 - 10), 3, 10))
        }
      }
      return parts
    }
    case 'tv-console': {
      // Low console body strictly beneath wood top slab (inset from sides/back to eliminate Z-fighting)
      const consoleH = 48
      const topThick = 3.2
      const bodyH = consoleH - 12 - topThick
      parts.push(box(W - 1.2, bodyH, D - 2.4, 0, 12 + bodyH / 2, -0.8, 0))
      parts.push(box(W, topThick, D - 1.0, 0, consoleH - topThick / 2, -0.5, 2))
      for (let i = 0; i < 3; i++) {
        const dx = -W / 2 + (W / 3) * (i + 0.5)
        parts.push(box(W / 3 - 4, 24, 1.8, dx, 28, D / 2 - 0.9, 0))
      }
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(cyl(2.2, 1.5, 12, sx * (W / 2 - 12), 6, sz * (D / 2 - 7), 3, 8))
        }
      }
      // Wall/stand 55" flat-screen TV
      parts.push(box(122, 69, 3.2, 0, consoleH + 46, -D / 2 + 8, 3))
      parts.push(box(116, 63, 1.2, 0, consoleH + 46, -D / 2 + 9.8, 7))
      parts.push(box(38, 2.5, 16, 0, consoleH + 1.25, -D / 2 + 12, 3))
      parts.push(box(14, 9.5, 4, 0, consoleH + 2.5 + 4.75, -D / 2 + 8, 3))
      return parts
    }
    case 'area-rug': {
      // Non-overlapping center panel + miter-free border strips (zero corner Z-fighting)
      const border = 4
      parts.push(box(W - border * 2, H, D - border * 2, 0, H / 2, 0, 11))
      parts.push(box(W, H, border, 0, H / 2, -D / 2 + border / 2, 5))
      parts.push(box(W, H, border, 0, H / 2, D / 2 - border / 2, 5))
      parts.push(box(border, H, D - border * 2, -W / 2 + border / 2, H / 2, 0, 5))
      parts.push(box(border, H, D - border * 2, W / 2 - border / 2, H / 2, 0, 5))
      return parts
    }
    case 'slim-console': {
      parts.push(box(W, 3.2, D, 0, H - 1.6, 0, 2))
      parts.push(box(W - 8, 12, D - 4, 0, H - 9.2, 0, 0))
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(box(2.2, H - 3.2, 2.2, sx * (W / 2 - 3), (H - 3.2) / 2, sz * (D / 2 - 3), 3))
        }
      }
      return parts
    }
    case 'kitchen-counter-sink': {
      const counterH = 88
      const topThick = 4.5
      const bodyH = counterH - 9 - topThick
      // Recessed toe kick & cabinet body inset cleanly inside countertop slab
      parts.push(box(W - 2.4, 9, D - 6.4, 0, 4.5, -2.6, 3))
      parts.push(box(W - 1.2, bodyH, D - 2.4, 0, 9 + bodyH / 2, -1.0, 0))
      // Countertop slab overhangs cabinet slightly on all sides
      parts.push(box(W, topThick, D - 1.2, 0, counterH - topThick / 2, -0.6, 4))
      // Recessed stainless sink basin (inner floor slightly raised above rim bottom to prevent Z-fighting)
      parts.push(box(56, 2.0, 38, 18, counterH + 1.0, 2, 6))
      parts.push(box(48, 2.2, 30, 18, counterH + 1.4, 2, 3))
      // Arched stainless faucet
      parts.push(cyl(1.6, 1.8, 22, 18, counterH + 11, -18, 6, 10))
      parts.push(cyl(1.3, 1.3, 14, 18, counterH + 22, -11, 6, 10, Math.PI / 2))
      // Cabinet doors seam lines (flush inside D)
      const doors = 4
      const dw = (W - 6) / doors - 1.5
      for (let i = 0; i < doors; i++) {
        const dx = -W / 2 + 1 + ((W - 2) / doors) * (i + 0.5)
        parts.push(box(dw, bodyH - 8, 1.8, dx, 9 + bodyH / 2, D / 2 - 2.0, 0))
        parts.push(box(12, 1.8, 1.8, dx, counterH - 16, D / 2 - 0.9, 3))
      }
      return parts
    }
    case 'stove-4b': {
      const bodyH = H - 2
      const topThick = 2.8
      const baseH = bodyH - topThick
      parts.push(box(W - 0.8, baseH, D - 4.4, 0, baseH / 2, -2.0, 6))
      // Dark cooktop surface with clean side/back overhang
      parts.push(box(W, topThick, D - 3.2, 0, bodyH - topThick / 2, -1.6, 7))
      // 4 dark burners
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(cyl(8.5, 9, 1.8, sx * 14, bodyH + 0.9, sz * 12 - 1.75, 3, 14))
        }
      }
      // Oven door + handle (flush inside D)
      parts.push(box(W - 8, 46, 2.2, 0, 34, D / 2 - 3.3, 7))
      parts.push(box(W - 14, 2.2, 2.8, 0, 56, D / 2 - 1.4, 6))
      // Control knobs bar
      parts.push(box(W - 4, 11, 2.0, 0, bodyH - 10, D / 2 - 3.4, 6))
      for (let i = 0; i < 4; i++) {
        parts.push(cyl(2.0, 2.0, 2.2, -18 + i * 12, bodyH - 10, D / 2 - 1.7, 3, 10, Math.PI / 2))
      }
      return parts
    }
    case 'fridge-duplex': {
      parts.push(box(W, H - 4, D - 5, 0, 4 + (H - 4) / 2, -2.5, 6))
      // Base leveling feet resting flush on floor (y = 0)
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(cyl(3, 2.8, 4, sx * (W / 2 - 8), 2, sz * (D / 2 - 10) - 2.5, 3, 8))
        }
      }
      // Upper freezer & lower fridge doors
      parts.push(box(W - 2, 52, 3.2, 0, H - 28, D / 2 - 3.2, 6))
      parts.push(box(W - 2, H - 62, 3.2, 0, (H - 62) / 2 + 6, D / 2 - 3.2, 6))
      // Vertical recessed charcoal handles on right side
      parts.push(box(2.4, 30, 2.4, -W / 2 + 8, H - 30, D / 2 - 1.2, 3))
      parts.push(box(2.4, 48, 2.4, -W / 2 + 8, H - 92, D / 2 - 1.2, 3))
      return parts
    }
    case 'shower-box': {
      // Non-slip white shower base tray
      parts.push(box(W, 6, D, 0, 3, 0, 10))
      const frameH = H - 10.5
      const frameCenterY = 6 + frameH / 2
      // Tempered glass enclosure & side posts sit cleanly between tray (y=6) and top rail (y=H-4.5)
      parts.push(box(W - 7, frameH, 1.8, 0, frameCenterY, D / 2 - 2.25, 8))
      parts.push(box(3.5, frameH, 3.5, -W / 2 + 1.75, frameCenterY, D / 2 - 2.25, 3))
      parts.push(box(3.5, frameH, 3.5, W / 2 - 1.75, frameCenterY, D / 2 - 2.25, 3))
      // Top aluminum track rail (flush inside W x D)
      parts.push(box(W, 4.5, 4.5, 0, H - 2.25, D / 2 - 2.25, 3))
      // Matte black shower column & rain head at -X wall
      parts.push(cyl(1.4, 1.4, 128, -W / 2 + 6, 128, 0, 3, 8))
      parts.push(box(28, 2.5, 2.5, -W / 2 + 18, 192, 0, 3))
      parts.push(box(18, 2.0, 18, -W / 2 + 30, 189, 0, 3))
      return parts
    }
    case 'toilet-modern': {
      // Rear cistern tank (-Z)
      parts.push(box(W - 4, 38, 19, 0, 56, -D / 2 + 10, 10))
      parts.push(box(W - 2, 3.5, 21, 0, 76, -D / 2 + 10, 10))
      parts.push(cyl(3.2, 3.2, 1.6, 0, 78, -D / 2 + 10, 6, 10))
      // Sculpted bowl & pedestal
      parts.push(cyl(15, 13, 38, 0, 19, 6, 10, 14))
      parts.push(box(32, 36, 26, 0, 18, -8, 10))
      parts.push(cyl(18.5, 16, 6, 0, 41, 10, 10, 16))
      parts.push(cyl(18.2, 18.2, 2.8, 0, 44.5, 10, 0, 16))
      return parts
    }
    case 'bathroom-vanity': {
      const vanityH = 74
      const topThick = 3.6
      const bodyH = vanityH - 18 - topThick
      // Cabinet body sits strictly below ceramic countertop with clean inset on sides/back
      parts.push(box(W - 1.2, bodyH, D - 2.4, 0, 18 + bodyH / 2, -1.1, 2))
      // Slim dark legs resting flush on floor (y = 0)
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(cyl(1.8, 1.4, 18, sx * (W / 2 - 5), 9, sz * (D / 2 - 6) - 1, 3, 8))
        }
      }
      // Ceramic countertop overhangs cabinet cleanly (zero Z-fighting on top, sides, or back)
      parts.push(box(W, topThick, D - 1.2, 0, vanityH - topThick / 2, -0.6, 10))
      // Drawers
      parts.push(box(W - 6, 20, 1.8, 0, 56, D / 2 - 0.9, 0))
      parts.push(box(W - 6, 20, 1.8, 0, 32, D / 2 - 0.9, 0))
      // Vessel basin & faucet
      parts.push(cyl(17, 15, 10, 0, vanityH + 5, 1, 10, 16))
      parts.push(cyl(1.4, 1.6, 18, 0, vanityH + 9, -D / 2 + 7, 3, 8))
      return parts
    }
    case 'washing-machine': {
      parts.push(box(W, H, D - 4.5, 0, H / 2, -2.25, 0))
      // Front dark control bar
      parts.push(box(W - 4, 12, 2.0, 0, H - 9, D / 2 - 3.5, 4))
      parts.push(cyl(2.8, 2.8, 2.0, 0, H - 9, D / 2 - 1.5, 6, 10, Math.PI / 2))
      // Front-loading drum porthole
      parts.push(cyl(19, 19, 2.8, 0, 40, D / 2 - 2.8, 3, 18, Math.PI / 2))
      parts.push(cyl(14, 14, 3.0, 0, 40, D / 2 - 2.3, 7, 18, Math.PI / 2))
      return parts
    }
    case 'laundry-tank': {
      // Pedestal column + deep ceramic tub
      parts.push(box(20, 48, 20, 0, 24, -4, 10))
      parts.push(box(W, 38, D, 0, 67, 0, 10))
      parts.push(box(W - 10, 2, D - 12, 0, 86.2, 2, 4))
      parts.push(cyl(1.4, 1.6, 16, 0, 90, -D / 2 + 6, 6, 8))
      return parts
    }
    case 'plant-pot': {
      parts.push(cyl(16, 12, 38, 0, 19, 0, 3, 14))
      parts.push(cyl(14.5, 14.5, 2, 0, 36.2, 0, 4, 14))
      parts.push(cyl(1.8, 2.4, 62, 0, 53, 0, 2, 8))
      parts.push(sphere(18, 0, 90, 0, 9, 1.1, 1.2, 1.1))
      parts.push(sphere(13, -10, 82, 8, 9, 1.0, 0.9, 1.0))
      parts.push(sphere(13, 10, 98, -7, 9, 0.95, 1.05, 0.95))
      return parts
    }
    case 'bbq-grill': {
      // Brick base with ash door, stone counter, open firebox, hood and chimney
      parts.push(box(W, 86, D - 4, 0, 43, -2, 12))
      parts.push(box(W - 24, 50, 2, 0, 30, D / 2 - 3, 3))
      parts.push(box(W, 6, D, 0, 89, 0, 1))
      for (const sx of [-1, 1]) {
        parts.push(box(10, 58, D - 8, sx * (W / 2 - 5), 121, -4, 12))
      }
      parts.push(box(W - 20, 58, 6, 0, 121, -D / 2 + 3, 3))
      for (let i = 0; i < 6; i++) {
        parts.push(box(2, 2, D - 18, -25 + i * 10, 108, 0, 6))
      }
      parts.push(box(W, 24, D - 4, 0, 162, -2, 12))
      parts.push(box(W - 34, H - 174, D - 30, 0, 174 + (H - 174) / 2, -D / 2 + (D - 30) / 2, 1))
      return parts
    }
  }
}

/** Build a watertight, multi-material Three.js BufferGeometry asset for any procedural furniture URL or ID. */
export function buildProceduralFurniture(urlOrId: string): ProceduralFurnitureAsset {
  const id = (
    urlOrId in PROCEDURAL_FURNITURE_CATALOG
      ? urlOrId
      : parseProceduralFurnitureId(urlOrId)
  ) as ProceduralFurnitureId | null

  if (!id) {
    throw new Error(`Unknown procedural furniture: ${urlOrId}`)
  }

  const allMaterials = createFurnitureMaterials()
  const parts = buildParts(id)
  return finalizeParts(parts, allMaterials)
}

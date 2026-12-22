import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  PROCEDURAL_OPENING_CATALOG,
  parseProceduralOpeningId,
  type ProceduralOpeningId
} from './opening_catalog'

/** A door leaf kept apart from the frame, so it can stand ajar */
export interface DoorLeafPart {
  geometry: THREE.BufferGeometry
  materials: THREE.Material[]
  motion:
    | {
        type: 'swing'
        /** Jamb that holds the hinge: -1 left, 1 right, 'plan' as the plan says */
        hinge: -1 | 1 | 'plan'
        /** Distance from the middle of the opening to the hinge */
        halfSpan: number
      }
    | { type: 'slide'; distance: number }
}

export interface ProceduralOpeningAsset {
  geometry: THREE.BufferGeometry
  materials: THREE.Material[]
  /** Swing leaves reach from the hinge towards +X; sliding ones are centred */
  leaves: DoorLeafPart[]
}

interface PartEntry {
  geometry: THREE.BufferGeometry
  materialIndex: number
}

function makeBoxPart(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  materialIndex: number
): PartEntry {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed()
  g.translate(x, y, z)
  return { geometry: g, materialIndex }
}

function makeCylinderPart(
  radius: number,
  height: number,
  x: number,
  y: number,
  z: number,
  materialIndex: number,
  rotX = 0,
  rotZ = 0
): PartEntry {
  const g = new THREE.CylinderGeometry(radius, radius, height, 12).toNonIndexed()
  if (rotX) g.rotateX(rotX)
  if (rotZ) g.rotateZ(rotZ)
  g.translate(x, y, z)
  return { geometry: g, materialIndex }
}

/**
 * Create shared PBR material palette per opening instance so highlight/selection
 * emissive changes never leak onto other openings in the scene.
 */
function createOpeningMaterials(kind: 'dark-glass' | 'frosted-glass' | 'walnut-wood' | 'white-wood') {
  const aluminumDark = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.32,
    metalness: 0.72
  })

  const steelHandle = new THREE.MeshStandardMaterial({
    color: 0xd9dde2,
    roughness: 0.18,
    metalness: 0.92
  })

  const sillStone = new THREE.MeshStandardMaterial({
    color: 0xd2d5da,
    roughness: 0.65,
    metalness: 0.05
  })

  const sealDark = new THREE.MeshStandardMaterial({
    color: 0x15181d,
    roughness: 0.85,
    metalness: 0.05
  })

  const glassClear = new THREE.MeshPhysicalMaterial({
    color: 0x9bd0f2,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide
  })

  const glassFrosted = new THREE.MeshPhysicalMaterial({
    color: 0xdce8f0,
    roughness: 0.55,
    metalness: 0.04,
    clearcoat: 0.3,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
    side: THREE.DoubleSide
  })

  const walnut = new THREE.MeshStandardMaterial({
    color: 0x7a4e32,
    roughness: 0.58,
    metalness: 0.04
  })

  const walnutFrame = new THREE.MeshStandardMaterial({
    color: 0x523421,
    roughness: 0.62,
    metalness: 0.05
  })

  const doorWhite = new THREE.MeshStandardMaterial({
    color: 0xe0dad0,
    roughness: 0.54,
    metalness: 0.02
  })

  const doorWhiteFrame = new THREE.MeshStandardMaterial({
    color: 0xc5bdb0,
    roughness: 0.58,
    metalness: 0.02
  })

  const grooveDark = new THREE.MeshStandardMaterial({
    color: 0x9b9285,
    roughness: 0.78,
    metalness: 0.04
  })

  if (kind === 'walnut-wood') {
    return [walnutFrame, walnut, steelHandle, sealDark]
  }
  if (kind === 'white-wood') {
    return [doorWhiteFrame, doorWhite, steelHandle, grooveDark, aluminumDark]
  }
  if (kind === 'frosted-glass') {
    return [aluminumDark, steelHandle, sillStone, sealDark, glassFrosted]
  }
  return [aluminumDark, steelHandle, sillStone, sealDark, glassClear]
}

/**
 * Merge opaque parts first and transparent glass parts last so alpha blending
 * over frames, handles, and interior rooms renders cleanly without sorting artifacts.
 */
function finalizeParts(parts: PartEntry[], materials: THREE.Material[]): ProceduralOpeningAsset {
  const sorted = [...parts].sort((a, b) => {
    const aTrans = materials[a.materialIndex]?.transparent ? 1 : 0
    const bTrans = materials[b.materialIndex]?.transparent ? 1 : 0
    if (aTrans !== bTrans) return aTrans - bTrans
    return a.materialIndex - b.materialIndex
  })

  const geoms: THREE.BufferGeometry[] = []
  const usedMatIndices: number[] = []
  const matRemap = new Map<number, number>()
  const finalMaterials: THREE.Material[] = []

  for (const p of sorted) {
    let remapped = matRemap.get(p.materialIndex)
    if (remapped === undefined) {
      remapped = finalMaterials.length
      matRemap.set(p.materialIndex, remapped)
      finalMaterials.push(materials[p.materialIndex])
    }
    usedMatIndices.push(remapped)
    geoms.push(p.geometry)
  }

  const merged = mergeGeometries(geoms, true)
  if (!merged) {
    throw new Error('Failed to merge procedural opening geometries')
  }

  // Reassign materialIndex per group to match compact finalMaterials array
  merged.groups.forEach((group, idx) => {
    group.materialIndex = usedMatIndices[idx]
  })

  merged.computeVertexNormals()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()

  geoms.forEach((g) => g.dispose())

  return { geometry: merged, materials: finalMaterials, leaves: [] }
}

/** A swing leaf modelled around x = 0 and moved so its hinge is at the origin */
function swingLeaf(
  parts: PartEntry[],
  materials: THREE.Material[],
  leafWidth: number,
  hinge: -1 | 1 | 'plan',
  halfSpan: number
): DoorLeafPart {
  for (const part of parts) part.geometry.translate(leafWidth / 2, 0, 0)
  const { geometry, materials: used } = finalizeParts(parts, materials)
  return { geometry, materials: used, motion: { type: 'swing', hinge, halfSpan } }
}

/** Add outer perimeter frame around [-W/2..W/2, -H/2..H/2] */
function pushOuterFrame(
  parts: PartEntry[],
  W: number,
  H: number,
  D: number,
  jambW: number,
  matIdx: number,
  includeBottom = true,
  bottomMatIdx = matIdx
) {
  parts.push(makeBoxPart(jambW, H, D, -W / 2 + jambW / 2, 0, 0, matIdx))
  parts.push(makeBoxPart(jambW, H, D, W / 2 - jambW / 2, 0, 0, matIdx))
  parts.push(makeBoxPart(W - jambW * 2, jambW, D, 0, H / 2 - jambW / 2, 0, matIdx))
  if (includeBottom) {
    parts.push(makeBoxPart(W - jambW * 2, jambW * 0.9, D, 0, -H / 2 + (jambW * 0.9) / 2, 0, bottomMatIdx))
  }
}

/** Add dual-sided tubular pull handle pair (vertical bar + 2 standoffs per face) */
function pushDoubleSidedPullBar(
  parts: PartEntry[],
  x: number,
  yCenter: number,
  barLen: number,
  halfDoorDepth: number,
  matIdx: number
) {
  const standOff = 2.6
  const barR = 0.95
  const postR = 0.65
  for (const side of [-1, 1]) {
    const zBar = side * (halfDoorDepth + standOff)
    parts.push(makeCylinderPart(barR, barLen, x, yCenter, zBar, matIdx))
    for (const dy of [-barLen * 0.36, barLen * 0.36]) {
      parts.push(
        makeCylinderPart(
          postR,
          standOff,
          x,
          yCenter + dy,
          side * (halfDoorDepth + standOff / 2),
          matIdx,
          Math.PI / 2
        )
      )
    }
  }
}

/** Build sleek architectural lever handle on both sides of a door leaf */
function pushLeverHandle(
  parts: PartEntry[],
  x: number,
  y: number,
  dir: number,
  halfLeafThick: number,
  matIdx: number
) {
  for (const side of [-1, 1]) {
    const zPlate = side * (halfLeafThick + 0.45)
    parts.push(makeBoxPart(4.2, 6.2, 0.9, x, y, zPlate, matIdx))
    parts.push(makeBoxPart(1.6, 1.6, 2.8, x, y + 0.8, side * (halfLeafThick + 1.8), matIdx))
    parts.push(makeBoxPart(11.5, 1.4, 1.4, x + dir * 4.9, y + 0.8, side * (halfLeafThick + 3.0), matIdx))
  }
}

function buildStorefrontEntry(W: number, H: number, D: number): ProceduralOpeningAsset {
  // Materials: [0]=aluminumDark, [1]=steelHandle, [2]=sillStone, [3]=sealDark, [4]=glassClear
  const materials = createOpeningMaterials('dark-glass')
  const parts: PartEntry[] = []
  const fw = 5.0
  const transomH = 5.0

  // Outer storefront frame (no tall bottom sill inside doorway)
  pushOuterFrame(parts, W, H, D * 0.92, fw, 0, false)
  // Low stone/aluminum threshold plate at floor level
  parts.push(makeBoxPart(W - fw * 2, 1.4, D * 0.96, 0, -H / 2 + 0.7, 0, 2))

  // Door bay occupies center 45% (symmetric double glass doors)
  const doorBayW = W * 0.45
  const sideBayW = (W - fw * 2 - doorBayW - fw * 2) / 2
  const innerTop = H / 2 - fw
  const innerBottom = -H / 2 + 1.4
  const innerH = innerTop - innerBottom
  const transomY = innerBottom + innerH * 0.84

  // Two vertical structural mullions separating sidelight vitrines from central double door
  const mulX = doorBayW / 2 + fw / 2
  for (const s of [-1, 1]) {
    parts.push(makeBoxPart(fw, innerH, D * 0.92, s * mulX, (innerTop + innerBottom) / 2, 0, 0))
  }

  // Subtle horizontal transom bar across upper storefront band
  parts.push(makeBoxPart(W - fw * 2, transomH * 0.75, D * 0.72, 0, transomY, 0, 0))

  // Low kickplate rails under the two fixed sidelight vitrines
  const leftSideX = -mulX - fw / 2 - sideBayW / 2
  const rightSideX = mulX + fw / 2 + sideBayW / 2
  const kickH = 12
  for (const sx of [leftSideX, rightSideX]) {
    parts.push(makeBoxPart(sideBayW, kickH, D * 0.65, sx, innerBottom + kickH / 2, 0, 0))
    // Lower fixed vitrine glass
    const gH = transomY - transomH * 0.375 - (innerBottom + kickH)
    parts.push(
      makeBoxPart(
        sideBayW - 1.2,
        gH,
        1.6,
        sx,
        innerBottom + kickH + gH / 2,
        0,
        4
      )
    )
    // Upper transom glass
    const tH = innerTop - (transomY + transomH * 0.375)
    parts.push(makeBoxPart(sideBayW - 1.2, tH, 1.6, sx, transomY + transomH * 0.375 + tH / 2, 0, 4))
  }

  // Central double tempered glass door leaves (no pillar between them!)
  const leafGap = 0.8
  const leafW = (doorBayW - leafGap) / 2
  const doorH = transomY - transomH * 0.375 - innerBottom
  const doorY = innerBottom + doorH / 2
  const railH = 4.2
  const leaves = ([-1, 1] as const).map((jamb) =>
    glassLeaf(materials, jamb, doorBayW / 2, leafW, doorH, innerBottom, railH, 62)
  )

  // Center upper transom glass above double doors
  const cTopH = innerTop - (transomY + transomH * 0.375)
  parts.push(
    makeBoxPart(doorBayW - 1.0, cTopH, 1.6, 0, transomY + transomH * 0.375 + cTopH / 2, 0, 4)
  )

  return { ...finalizeParts(parts, materials), leaves }
}

function buildGlassDoubleDoor(W: number, H: number, D: number): ProceduralOpeningAsset {
  const materials = createOpeningMaterials('dark-glass')
  const parts: PartEntry[] = []
  const fw = 5.0

  pushOuterFrame(parts, W, H, D * 0.9, fw, 0, false)
  parts.push(makeBoxPart(W - fw * 2, 1.2, D * 0.92, 0, -H / 2 + 0.6, 0, 2))

  const innerW = W - fw * 2
  const innerH = H - fw - 1.2
  const innerBottom = -H / 2 + 1.2
  const leafGap = 0.8
  const leafW = (innerW - leafGap) / 2
  const railH = 4.6

  const leaves = ([-1, 1] as const).map((jamb) =>
    glassLeaf(materials, jamb, innerW / 2, leafW, innerH, innerBottom, railH, 60)
  )

  return { ...finalizeParts(parts, materials), leaves }
}

/** One frameless glass leaf, with its rails, pivots and pull bar */
function glassLeaf(
  materials: THREE.Material[],
  jamb: -1 | 1,
  halfSpan: number,
  width: number,
  height: number,
  bottom: number,
  railH: number,
  barLength: number
): DoorLeafPart {
  const parts: PartEntry[] = [
    makeBoxPart(width - 0.6, railH, 4.2, 0, bottom + railH / 2, 0, 0),
    makeBoxPart(width - 0.6, railH, 4.2, 0, bottom + height - railH / 2, 0, 0),
    // stainless pivot patches at the hinge end
    makeBoxPart(10, 4.5, 4.8, -width / 2 + 5.5, bottom + 2.4, 0, 1),
    makeBoxPart(10, 4.5, 4.8, -width / 2 + 5.5, bottom + height - 2.4, 0, 1),
    makeBoxPart(width - 0.8, height - railH * 2, 1.8, 0, bottom + height / 2, 0, 4)
  ]
  pushDoubleSidedPullBar(parts, width / 2 - 9, bottom + 108, barLength, 1.3, 1)
  return swingLeaf(parts, materials, width, jamb, halfSpan)
}

function buildStorefrontVitrine(W: number, H: number, D: number): ProceduralOpeningAsset {
  const materials = createOpeningMaterials('dark-glass')
  const parts: PartEntry[] = []
  const fw = 4.5

  pushOuterFrame(parts, W, H, D * 0.9, fw, 0, true, 0)
  // Stone sill ledge flush with opening width (projects in Z only)
  parts.push(makeBoxPart(W, 2.2, D + 1.5, 0, -H / 2 + 1.1, 0, 2))

  const innerW = W - fw * 2
  const innerH = H - fw * 2
  const panels = Math.max(2, Math.round(W / 100))
  const paneW = (innerW - (panels - 1) * 3.0) / panels

  for (let i = 0; i < panels; i++) {
    const px = -innerW / 2 + paneW / 2 + i * (paneW + 3.0)
    parts.push(makeBoxPart(paneW - 0.6, innerH - 0.6, 1.6, px, 0, 0, 4))
    if (i < panels - 1) {
      parts.push(makeBoxPart(3.0, innerH, D * 0.6, px + paneW / 2 + 1.5, 0, 0, 0))
    }
  }

  return finalizeParts(parts, materials)
}

function buildSlidingGlassDoor(
  W: number,
  H: number,
  D: number,
  panelCount: 2 | 4
): ProceduralOpeningAsset {
  const materials = createOpeningMaterials('dark-glass')
  const parts: PartEntry[] = []
  const fw = 4.6
  const stile = 3.8

  // Outer perimeter frame with dual track recessed channel
  pushOuterFrame(parts, W, H, D * 0.92, fw, 0, true, 0)
  // Track ridge lines at bottom sill
  parts.push(makeBoxPart(W - fw * 2, 1.4, 1.2, 0, -H / 2 + fw * 0.95, -2.2, 1))
  parts.push(makeBoxPart(W - fw * 2, 1.4, 1.2, 0, -H / 2 + fw * 0.95, 2.2, 1))

  const innerW = W - fw * 2
  const innerH = H - fw * 1.9
  const overlap = 3.8
  const leafW = (innerW + overlap * (panelCount - 1)) / panelCount
  const leafY = -H / 2 + fw * 0.9 + innerH / 2

  // the moving leaves are left partly open, over the fixed ones
  const opened = leafW * 0.6
  const shift = panelCount === 4 ? [0, -opened, opened, 0] : [0, -opened]

  for (let i = 0; i < panelCount; i++) {
    const xStart = -innerW / 2 + i * (leafW - overlap)
    const lx = xStart + leafW / 2 + shift[i]
    // Alternate panels on front/rear sliding tracks
    const zTrack =
      panelCount === 4
        ? i === 1 || i === 2
          ? 2.1
          : -2.1
        : i % 2 === 0
          ? -2.1
          : 2.1

    // Slim aluminum stiles & rails around glass leaf
    parts.push(makeBoxPart(stile, innerH, 3.0, lx - leafW / 2 + stile / 2, leafY, zTrack, 0))
    parts.push(makeBoxPart(stile, innerH, 3.0, lx + leafW / 2 - stile / 2, leafY, zTrack, 0))
    parts.push(makeBoxPart(leafW - stile * 2, stile, 3.0, lx, leafY + innerH / 2 - stile / 2, zTrack, 0))
    parts.push(makeBoxPart(leafW - stile * 2, stile * 1.2, 3.0, lx, leafY - innerH / 2 + (stile * 1.2) / 2, zTrack, 0))

    // Tempered clear blue-tinted glass sheet
    parts.push(
      makeBoxPart(leafW - stile * 2, innerH - stile * 2.2, 1.2, lx, leafY + stile * 0.1, zTrack, 4)
    )

    // Vertical handles on sliding leaves
    if (panelCount === 2) {
      const hx = i === 0 ? lx - leafW / 2 + stile * 1.15 : lx + leafW / 2 - stile * 1.15
      pushDoubleSidedPullBar(parts, hx, leafY - 8, 28, 1.6, 1)
    } else if (i === 1 || i === 2) {
      const hx = i === 1 ? lx + leafW / 2 - stile * 1.2 : lx - leafW / 2 + stile * 1.2
      pushDoubleSidedPullBar(parts, hx, leafY - 8, 34, 1.6, 1)
    }
  }

  return finalizeParts(parts, materials)
}

function buildBalconyGlazing(W: number, H: number, D: number): ProceduralOpeningAsset {
  const materials = createOpeningMaterials('dark-glass')
  const parts: PartEntry[] = []
  const railH = 3.6
  const sideW = 3.2

  // Slim top & bottom track rails across panoramic balcony width
  parts.push(makeBoxPart(W, railH, D * 0.85, 0, H / 2 - railH / 2, 0, 0))
  parts.push(makeBoxPart(W, railH, D * 0.85, 0, -H / 2 + railH / 2, 0, 0))
  parts.push(makeBoxPart(sideW, H - railH * 2, D * 0.85, -W / 2 + sideW / 2, 0, 0, 0))
  parts.push(makeBoxPart(sideW, H - railH * 2, D * 0.85, W / 2 - sideW / 2, 0, 0, 0))
  // Subtle stone/metal sill ledge flush with opening width
  parts.push(makeBoxPart(W, 2.0, D + 1.4, 0, -H / 2 + 1.0, 0, 2))

  // Continuous folding/sliding glass curtain panels with slim dark aluminum vertical joints
  const innerW = W - sideW * 2
  const innerH = H - railH * 2
  const panes = 6
  const paneW = innerW / panes
  for (let i = 0; i < panes; i++) {
    const px = -innerW / 2 + paneW / 2 + i * paneW
    parts.push(makeBoxPart(paneW - 0.9, innerH - 0.4, 1.3, px, 0, i % 2 === 0 ? -0.4 : 0.4, 4))
    if (i < panes - 1) {
      parts.push(makeBoxPart(1.1, innerH, 2.2, px + paneW / 2, 0, 0, 3))
    }
  }

  return finalizeParts(parts, materials)
}

function buildInteriorSlidingDoor(W: number, H: number, D: number): ProceduralOpeningAsset {
  // Materials: [0]=doorWhiteFrame, [1]=doorWhite, [2]=steelHandle, [3]=grooveDark, [4]=aluminumDark
  const materials = createOpeningMaterials('white-wood')
  const parts: PartEntry[] = []
  const jamb = 3.8
  const halfD = D / 2

  // Clean symmetric jamb casing around wall opening (covers both wall faces)
  pushOuterFrame(parts, W, H, D * 0.94, jamb, 0, false)

  // Symmetric exposed matte black top track rails on both faces, kept strictly inside H
  const railY = H / 2 - 4.4
  const railZ = halfD - 1.1
  for (const s of [-1, 1]) {
    parts.push(makeBoxPart(W, 2.8, 1.8, 0, railY, s * railZ, 4))
  }

  // The slab is kept apart, so it can stand partly slid into the wall
  const leafW = W - jamb * 1.6
  const leafH = H - jamb - 2.0
  const leafY = -H / 2 + leafH / 2 + 0.6
  const leafD = 4.2
  const slab: PartEntry[] = [makeBoxPart(leafW, leafH, leafD, 0, leafY, 0, 1)]

  // Subtle horizontal architectural grooves visible on both faces
  for (const gy of [-leafH * 0.22, 0, leafH * 0.22]) {
    slab.push(makeBoxPart(leafW - 6, 0.9, leafD + 0.4, 0, leafY + gy, 0, 3))
  }

  // Twin roller hangers on both faces strictly below H/2 (max Y = H/2 - 1.4)
  for (const s of [-1, 1]) {
    for (const rx of [-leafW * 0.34, leafW * 0.34]) {
      parts.push(makeBoxPart(3.0, 5.2, 1.2, rx, railY - 1.2, s * railZ, 4))
      parts.push(makeCylinderPart(1.6, 1.2, rx, railY + 1.0, s * (halfD - 0.6), 2, Math.PI / 2))
    }
  }

  // Vertical pull handles on both faces
  for (const s of [-1, 1]) {
    slab.push(makeBoxPart(2.8, 18, 1.0, 0, leafY - 4, s * (leafD / 2 + 0.5), 2))
  }

  const { geometry, materials: used } = finalizeParts(slab, materials)
  const leaf: DoorLeafPart = {
    geometry,
    materials: used,
    motion: { type: 'slide', distance: leafW * 0.6 }
  }

  return { ...finalizeParts(parts, materials), leaves: [leaf] }
}

function buildGlassPartition(W: number, H: number, D: number): ProceduralOpeningAsset {
  const materials = createOpeningMaterials('dark-glass')
  const parts: PartEntry[] = []
  const fw = 3.2

  // Ultra-slim dark aluminum frame framing open-feel commercial glass partition
  pushOuterFrame(parts, W, H, D * 0.94, fw, 0, false)
  parts.push(makeBoxPart(W - fw * 2, 1.6, D * 0.96, 0, -H / 2 + 0.8, 0, 0))
  parts.push(makeBoxPart(W - fw * 2 - 0.6, H - fw - 1.8, 1.6, 0, (-fw + 1.6) / 2, 0, 4))

  return finalizeParts(parts, materials)
}

function buildWoodEntryDoor(W: number, H: number, D: number): ProceduralOpeningAsset {
  // Materials: [0]=walnutFrame, [1]=walnut, [2]=steelHandle, [3]=sealDark
  const materials = createOpeningMaterials('walnut-wood')
  const parts: PartEntry[] = []
  const fw = 5.4

  pushOuterFrame(parts, W, H, D, fw, 0, false)
  const leafW = W - fw * 2 - 0.8
  const leafH = H - fw - 0.8
  const leafY = -H / 2 + leafH / 2 + 0.4
  const leafD = 4.6

  // Solid walnut door slab
  const slab: PartEntry[] = [makeBoxPart(leafW, leafH, leafD, 0, leafY, 0, 1)]
  // Horizontal modern recessed trim strips
  for (const ry of [-leafH * 0.28, -leafH * 0.08, leafH * 0.12, leafH * 0.32]) {
    slab.push(makeBoxPart(leafW - 2, 1.0, leafD + 0.4, 0, leafY + ry, 0, 3))
  }
  // Tall modern stainless steel bar pull handle on both faces, away from the hinge
  pushDoubleSidedPullBar(slab, leafW * 0.35, leafY - 2, 56, leafD / 2, 2)
  const leaf = swingLeaf(slab, materials, leafW, 'plan', leafW / 2)

  return { ...finalizeParts(parts, materials), leaves: [leaf] }
}

function buildWoodInteriorDoor(W: number, H: number, D: number): ProceduralOpeningAsset {
  // Materials: [0]=doorWhiteFrame, [1]=doorWhite, [2]=steelHandle, [3]=grooveDark, [4]=aluminumDark
  const materials = createOpeningMaterials('white-wood')
  const parts: PartEntry[] = []
  const fw = 4.8

  pushOuterFrame(parts, W, H, D, fw, 0, false)
  const leafW = W - fw * 2 - 0.8
  const leafH = H - fw - 0.8
  const leafY = -H / 2 + leafH / 2 + 0.4
  const leafD = 3.8

  // Contemporary matte white slab
  const slab: PartEntry[] = [makeBoxPart(leafW, leafH, leafD, 0, leafY, 0, 1)]
  // Subtle horizontal frieze lines for realism
  for (const ry of [-leafH * 0.24, leafH * 0.05, leafH * 0.32]) {
    slab.push(makeBoxPart(leafW - 10, 0.9, leafD + 0.3, 0, leafY + ry, 0, 3))
  }
  // Brushed satin lever handle, away from the hinge
  pushLeverHandle(slab, leafW * 0.36, leafY - 6, -1, leafD / 2, 2)
  const leaf = swingLeaf(slab, materials, leafW, 'plan', leafW / 2)

  return { ...finalizeParts(parts, materials), leaves: [leaf] }
}

function buildSlidingWindow(W: number, H: number, D: number): ProceduralOpeningAsset {
  const materials = createOpeningMaterials('dark-glass')
  const parts: PartEntry[] = []
  const fw = 4.0
  const stile = 3.2

  pushOuterFrame(parts, W, H, D * 0.9, fw, 0, true, 0)
  // Subtle projecting stone window sill ledge flush with opening width
  parts.push(makeBoxPart(W, 2.2, D + 2.0, 0, -H / 2 + 1.1, 0, 2))

  const innerW = W - fw * 2
  const innerH = H - fw * 2
  const overlap = 3.4
  const leafW = (innerW + overlap) / 2

  for (const i of [0, 1]) {
    const lx = i === 0 ? -innerW / 2 + leafW / 2 : innerW / 2 - leafW / 2
    const zTrack = i === 0 ? -1.9 : 1.9
    parts.push(makeBoxPart(stile, innerH, 2.8, lx - leafW / 2 + stile / 2, 0, zTrack, 0))
    parts.push(makeBoxPart(stile, innerH, 2.8, lx + leafW / 2 - stile / 2, 0, zTrack, 0))
    parts.push(makeBoxPart(leafW - stile * 2, stile, 2.8, lx, innerH / 2 - stile / 2, zTrack, 0))
    parts.push(makeBoxPart(leafW - stile * 2, stile, 2.8, lx, -innerH / 2 + stile / 2, zTrack, 0))
    parts.push(makeBoxPart(leafW - stile * 2, innerH - stile * 2, 1.1, lx, 0, zTrack, 4))
  }
  // Small center sliding latch
  parts.push(makeBoxPart(1.6, 8, 1.0, 0, -2, 3.6, 1))

  return finalizeParts(parts, materials)
}

function buildAwningWindow(W: number, H: number, D: number): ProceduralOpeningAsset {
  // Frosted privacy glass maxim-ar / basculante window
  const materials = createOpeningMaterials('frosted-glass')
  const parts: PartEntry[] = []
  const fw = 3.8

  pushOuterFrame(parts, W, H, D * 0.9, fw, 0, true, 0)
  parts.push(makeBoxPart(W, 2.0, D + 1.8, 0, -H / 2 + 1.0, 0, 2))

  const innerW = W - fw * 2
  const innerH = H - fw * 2
  const sashBar = 2.6

  // Slightly recessed inner sash bars
  parts.push(makeBoxPart(innerW, sashBar, 2.6, 0, innerH / 2 - sashBar / 2, 0, 0))
  parts.push(makeBoxPart(innerW, sashBar, 2.6, 0, -innerH / 2 + sashBar / 2, 0, 0))
  parts.push(makeBoxPart(sashBar, innerH - sashBar * 2, 2.6, -innerW / 2 + sashBar / 2, 0, 0, 0))
  parts.push(makeBoxPart(sashBar, innerH - sashBar * 2, 2.6, innerW / 2 - sashBar / 2, 0, 0, 0))
  // Horizontal frosted glazing bar / privacy frosted pane
  parts.push(makeBoxPart(innerW - sashBar * 2, innerH - sashBar * 2, 1.2, 0, 0, 0, 4))
  // Bottom maxim-ar lever latch
  parts.push(makeBoxPart(9, 1.6, 2.2, 0, -innerH / 2 + sashBar + 1.2, 1.8, 1))

  return finalizeParts(parts, materials)
}

export function buildProceduralOpening(urlOrId: string): ProceduralOpeningAsset {
  const id: ProceduralOpeningId =
    (urlOrId in PROCEDURAL_OPENING_CATALOG
      ? (urlOrId as ProceduralOpeningId)
      : parseProceduralOpeningId(urlOrId)) ?? 'wood-interior-door'

  const def = PROCEDURAL_OPENING_CATALOG[id]
  const { widthCm: W, heightCm: H, depthCm: D } = def

  switch (id) {
    case 'storefront-entry':
      return buildStorefrontEntry(W, H, D)
    case 'glass-double-door':
      return buildGlassDoubleDoor(W, H, D)
    case 'storefront-vitrine':
      return buildStorefrontVitrine(W, H, D)
    case 'sliding-glass-door':
      return buildSlidingGlassDoor(W, H, D, 2)
    case 'sliding-glass-door-4p':
      return buildSlidingGlassDoor(W, H, D, 4)
    case 'balcony-glazing':
      return buildBalconyGlazing(W, H, D)
    case 'interior-sliding-door':
      return buildInteriorSlidingDoor(W, H, D)
    case 'glass-partition':
      return buildGlassPartition(W, H, D)
    case 'wood-entry-door':
      return buildWoodEntryDoor(W, H, D)
    case 'wood-interior-door':
      return buildWoodInteriorDoor(W, H, D)
    case 'sliding-window':
      return buildSlidingWindow(W, H, D)
    case 'awning-window':
      return buildAwningWindow(W, H, D)
  }
}

import * as THREE from 'three'
import type { Item } from '../items/item'

export interface TopDownBounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  spanX: number
  spanZ: number
  centerX: number
  centerZ: number
  widthPx: number
  heightPx: number
}

export interface TopDownSnapshot {
  canvas: HTMLCanvasElement
  bounds: TopDownBounds
}

/**
 * Pure helper computing tightly fitted world bounds and exact aspect-locked
 * pixel dimensions for a top-down floorplan render.
 */
export function computeTopDownBounds(
  corners: ReadonlyArray<{ x: number; y: number }>,
  options: { paddingCm?: number; maxDimensionPx?: number; maxPxPerCm?: number } = {}
): TopDownBounds | null {
  if (!corners || corners.length < 3) return null

  const paddingCm = options.paddingCm ?? 64
  const maxDimensionPx = options.maxDimensionPx ?? 1440
  const maxPxPerCm = options.maxPxPerCm ?? 2.0

  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity

  for (const c of corners) {
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) continue
    if (c.x < minX) minX = c.x
    if (c.x > maxX) maxX = c.x
    if (c.y < minZ) minZ = c.y
    if (c.y > maxZ) maxZ = c.y
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minZ)) return null

  minX -= paddingCm
  maxX += paddingCm
  minZ -= paddingCm
  maxZ += paddingCm

  const spanX = Math.max(100, maxX - minX)
  const spanZ = Math.max(100, maxZ - minZ)
  const maxSpan = Math.max(spanX, spanZ)

  const pxPerCm = Math.min(maxPxPerCm, maxDimensionPx / maxSpan)
  const widthPx = Math.max(64, Math.round(spanX * pxPerCm))
  const heightPx = Math.max(64, Math.round(spanZ * pxPerCm))

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    spanX,
    spanZ,
    centerX: (minX + maxX) * 0.5,
    centerZ: (minZ + maxZ) * 0.5,
    widthPx,
    heightPx
  }
}

/**
 * Straight-down camera for the humanized plan. It is orthographic on purpose: with any
 * perspective, tall pieces (fridge, wardrobe, grill) lean away from the centre and are
 * drawn over the walls, or outside the plan.
 */
export function createTopDownCamera(bounds: TopDownBounds): THREE.OrthographicCamera {
  const halfX = bounds.spanX / 2
  const halfZ = bounds.spanZ / 2
  const camera = new THREE.OrthographicCamera(-halfX, halfX, halfZ, -halfZ, 1, 2000)
  camera.up.set(0, 0, -1)
  camera.position.set(bounds.centerX, 1000, bounds.centerZ)
  camera.lookAt(bounds.centerX, 0, bounds.centerZ)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return camera
}

export interface RenderTopDownParams {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  corners: ReadonlyArray<{ x: number; y: number }>
  items: ReadonlyArray<Item>
  skyboxMesh?: THREE.Object3D | null
  wallMeshesToHide?: ReadonlyArray<THREE.Object3D | null | undefined>
  lightsToHide?: ReadonlyArray<THREE.Object3D | null | undefined>
  restoreRender?: () => void
  showSunlight?: boolean
}

/**
 * Renders the live Three.js furniture and floor textures from straight above while
 * temporarily hiding the 3D wall planes, so the 2D floorplanner draws crisp walls on top.
 * Every point (x, any height, z) lands on the same canvas spot as (x, z) in the 2D plan.
 */
export function renderTopDownSceneSnapshot(params: RenderTopDownParams): TopDownSnapshot | null {
  if (typeof document === 'undefined') return null

  const bounds = computeTopDownBounds(params.corners)
  if (!bounds) return null

  const {
    renderer,
    scene,
    items,
    skyboxMesh,
    wallMeshesToHide = [],
    lightsToHide = [],
    restoreRender
  } = params

  const prevSize = new THREE.Vector2()
  renderer.getSize(prevSize)
  const prevPixelRatio = renderer.getPixelRatio()
  const prevClearColor = new THREE.Color()
  renderer.getClearColor(prevClearColor)
  const prevClearAlpha = renderer.getClearAlpha()
  const prevAutoClear = renderer.autoClear
  const prevShadowAutoUpdate = renderer.shadowMap.autoUpdate

  const savedVisibility: Array<{ obj: THREE.Object3D; visible: boolean }> = []
  const hideTemporarily = (obj: THREE.Object3D | null | undefined) => {
    if (!obj) return
    savedVisibility.push({ obj, visible: obj.visible })
    obj.visible = false
  }

  hideTemporarily(skyboxMesh)
  for (const w of wallMeshesToHide) hideTemporarily(w)
  for (const l of lightsToHide) hideTemporarily(l)

  for (const item of items) {
    const itemType = item.metadata?.itemType
    // Hide vertical window (3) and door (7) items so crisp 2D CAD openings draw cleanly in the 2D walls
    if (itemType === 3 || itemType === 7) {
      hideTemporarily(item)
    }
  }

  // Balanced neutral studio lighting rig giving crisp 3D furniture contrast and soft contact shadows
  const rig = new THREE.Group()
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd4d4d8, 1.85)
  hemi.position.set(bounds.centerX, 1400, bounds.centerZ)
  rig.add(hemi)

  const maxSpan = Math.max(bounds.spanX, bounds.spanZ)
  const keyLight = new THREE.DirectionalLight(0xffffff, params.showSunlight === false ? 0.85 : 1.38)
  keyLight.position.set(
    bounds.centerX - maxSpan * 0.54,
    740,
    bounds.centerZ - maxSpan * 0.40
  )
  keyLight.target.position.set(bounds.centerX, 0, bounds.centerZ)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 1024)
  const shadowHalf = maxSpan * 0.65
  keyLight.shadow.camera.left = -shadowHalf
  keyLight.shadow.camera.right = shadowHalf
  keyLight.shadow.camera.top = shadowHalf
  keyLight.shadow.camera.bottom = -shadowHalf
  keyLight.shadow.camera.near = 100
  keyLight.shadow.camera.far = 2600
  keyLight.shadow.bias = -0.0005
  keyLight.shadow.normalBias = 0.05
  keyLight.shadow.radius = 2.4
  rig.add(keyLight)
  rig.add(keyLight.target)

  const fillLight = new THREE.DirectionalLight(0xffffff, 0.28)
  fillLight.position.set(
    bounds.centerX + maxSpan * 0.5,
    520,
    bounds.centerZ + maxSpan * 0.45
  )
  fillLight.target.position.set(bounds.centerX, 0, bounds.centerZ)
  rig.add(fillLight)
  rig.add(fillLight.target)

  scene.add(rig)

  const camera = createTopDownCamera(bounds)

  const outCanvas = document.createElement('canvas')
  outCanvas.width = bounds.widthPx
  outCanvas.height = bounds.heightPx
  const outCtx = outCanvas.getContext('2d')

  try {
    renderer.setPixelRatio(1)
    renderer.setSize(bounds.widthPx, bounds.heightPx, false)
    renderer.autoClear = true
    renderer.setClearColor(0xffffff, 0)
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = true
    renderer.clear()
    renderer.render(scene, camera)

    if (outCtx) {
      outCtx.clearRect(0, 0, bounds.widthPx, bounds.heightPx)
      outCtx.drawImage(renderer.domElement, 0, 0, bounds.widthPx, bounds.heightPx)
    }
  } finally {
    scene.remove(rig)
    keyLight.shadow.map?.dispose()
    for (const entry of savedVisibility) {
      entry.obj.visible = entry.visible
    }
    renderer.setClearColor(prevClearColor, prevClearAlpha)
    renderer.autoClear = prevAutoClear
    renderer.shadowMap.autoUpdate = prevShadowAutoUpdate
    renderer.setPixelRatio(prevPixelRatio)
    if (prevSize.x > 0 && prevSize.y > 0) {
      renderer.setSize(prevSize.x, prevSize.y, false)
    }
    restoreRender?.()
  }

  return {
    canvas: outCanvas,
    bounds
  }
}

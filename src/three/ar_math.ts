export type ArScalePresetId = 'maquete-50' | 'maquete-20' | 'maquete-10' | 'real-1'

export interface ArScalePreset {
  id: ArScalePresetId
  label: string
  ratioLabel: string
  /** Multiplier applied after converting cm -> meters (1.0 = real life 1:1) */
  factor: number
  /** Typical viewing distance from camera in meters */
  cameraDistanceM: number
  /** Typical camera height in meters */
  cameraHeightM: number
}

export const AR_SCALE_PRESETS: readonly ArScalePreset[] = [
  {
    id: 'maquete-50',
    label: '1:50',
    ratioLabel: 'Maquete compacta (1:50)',
    factor: 0.02,
    cameraDistanceM: 0.48,
    cameraHeightM: 0.36
  },
  {
    id: 'maquete-20',
    label: '1:20',
    ratioLabel: 'Maquete de mesa (1:20)',
    factor: 0.05,
    cameraDistanceM: 0.95,
    cameraHeightM: 0.7
  },
  {
    id: 'maquete-10',
    label: '1:10',
    ratioLabel: 'Maquete grande (1:10)',
    factor: 0.1,
    cameraDistanceM: 1.75,
    cameraHeightM: 1.25
  },
  {
    id: 'real-1',
    label: '1:1',
    ratioLabel: 'Escala real (1:1)',
    factor: 1.0,
    cameraDistanceM: 14.0,
    cameraHeightM: 10.0
  }
]

export function getArScalePreset(id: ArScalePresetId): ArScalePreset {
  return AR_SCALE_PRESETS.find((preset) => preset.id === id) ?? AR_SCALE_PRESETS[1]
}

export interface FloorplanBoundsCm {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  widthCm: number
  depthCm: number
  centerX: number
  centerZ: number
}

export function computeFloorplanBoundsCm(
  corners: Record<string, { x: number; y: number }>
): FloorplanBoundsCm {
  const vals = Object.values(corners)
  if (vals.length === 0) {
    return {
      minX: 0,
      maxX: 400,
      minZ: 0,
      maxZ: 400,
      widthCm: 400,
      depthCm: 400,
      centerX: 200,
      centerZ: 200
    }
  }

  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity

  for (const c of vals) {
    if (c.x < minX) minX = c.x
    if (c.x > maxX) maxX = c.x
    if (c.y < minZ) minZ = c.y
    if (c.y > maxZ) maxZ = c.y
  }

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    widthCm: Math.max(maxX - minX, 1),
    depthCm: Math.max(maxZ - minZ, 1),
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2
  }
}

export interface ArTransformResult {
  /** Scale factor converting Blueprint3D cm directly to AR scene meters */
  worldScale: number
  /** Local offset inside scaled group so model is centered at (0, 0, 0) and sits on y = 0 */
  offsetX: number
  offsetY: number
  offsetZ: number
  displayWidthM: number
  displayDepthM: number
  realWidthM: number
  realDepthM: number
}

export function computeArTransform(
  boundsCm: FloorplanBoundsCm,
  presetId: ArScalePresetId,
  userScaleMultiplier = 1
): ArTransformResult {
  const preset = getArScalePreset(presetId)
  const clampedMult = clampScaleMultiplier(userScaleMultiplier)
  const worldScale = 0.01 * preset.factor * clampedMult
  const realWidthM = boundsCm.widthCm / 100
  const realDepthM = boundsCm.depthCm / 100

  return {
    worldScale,
    offsetX: -boundsCm.centerX,
    offsetY: 0,
    offsetZ: -boundsCm.centerZ,
    displayWidthM: realWidthM * preset.factor * clampedMult,
    displayDepthM: realDepthM * preset.factor * clampedMult,
    realWidthM,
    realDepthM
  }
}

export function clampScaleMultiplier(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.max(0.25, Math.min(4.0, value))
}

export interface ArCapabilityInput {
  hasMediaDevices: boolean
  hasWebXrImmersiveAr: boolean
  userAgent: string
}

export interface ArCapability {
  supportsLiveCamera: boolean
  supportsWebXrAr: boolean
  supportsIosQuickLook: boolean
  preferredMode: 'webxr' | 'quicklook' | 'camera' | 'preview'
}

export function classifyArCapability(input: ArCapabilityInput): ArCapability {
  const ua = input.userAgent || ''
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && /Mobile/i.test(ua))

  const supportsIosQuickLook = isIos
  const supportsWebXrAr = input.hasWebXrImmersiveAr
  const supportsLiveCamera = input.hasMediaDevices

  let preferredMode: ArCapability['preferredMode'] = 'preview'
  if (supportsWebXrAr) preferredMode = 'webxr'
  else if (supportsIosQuickLook) preferredMode = 'quicklook'
  else if (supportsLiveCamera) preferredMode = 'camera'

  return {
    supportsLiveCamera,
    supportsWebXrAr,
    supportsIosQuickLook,
    preferredMode
  }
}

export function projectOpeningOntoWall(
  wallStart: { x: number; y: number },
  wallEnd: { x: number; y: number },
  point: { x: number; z: number }
): { t: number; dist: number; alongCm: number; wallLenCm: number } {
  const dx = wallEnd.x - wallStart.x
  const dy = wallEnd.y - wallStart.y
  const wallLenCm = Math.hypot(dx, dy)
  if (wallLenCm <= 1e-6) {
    return { t: 0, dist: Infinity, alongCm: 0, wallLenCm: 0 }
  }
  const tRaw = ((point.x - wallStart.x) * dx + (point.z - wallStart.y) * dy) / (wallLenCm * wallLenCm)
  const t = Math.max(0, Math.min(1, tRaw))
  const px = wallStart.x + dx * t
  const py = wallStart.y + dy * t
  const dist = Math.hypot(point.x - px, point.z - py)
  return { t, dist, alongCm: t * wallLenCm, wallLenCm }
}

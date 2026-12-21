import {
  getOpeningDefinition,
  type OpeningSymbolKind
} from '../loaders/opening_catalog'

export type OpeningKind = 'door' | 'window'

export type DoorSwingSpec = 'start-left' | 'start-right' | 'end-left' | 'end-right'

export interface Point2D {
  x: number
  y: number
}

export interface DoorLeaf2D {
  hinge: Point2D
  closedTip: Point2D
  openTip: Point2D
  startAngle: number
  endAngle: number
  anticlockwise: boolean
}

export interface WallOpening2D {
  kind: OpeningKind
  symbolKind: OpeningSymbolKind
  width: number
  center: Point2D
  start: Point2D
  end: Point2D
  /** Unit vector along the wall from wallStart -> wallEnd */
  tangent: Point2D
  /** Unit normal pointing to the left of the wall direction (-ty, tx) */
  normal: Point2D
  /** Normal multiplier (+1 for left, -1 for right) matching swing side */
  swingSign: 1 | -1
  /** Primary single swing door leaf (for door-swing) */
  door?: DoorLeaf2D
  /** Double swing door leaves (for door-double-glass and storefront-entry) */
  doubleLeaves?: [DoorLeaf2D, DoorLeaf2D]
  /** Optional sub-ranges along [0..1] for storefront-entry: left vitrine, doors, right vitrine */
  storefrontBays?: {
    leftEnd: Point2D
    rightStart: Point2D
  }
}

const SWING_TAG_REGEX = /\[swing:(start-left|start-right|end-left|end-right)\]/i

/**
 * Parse an optional `[swing:...]` directive from item metadata description.
 */
export function parseDoorSwing(description?: string): DoorSwingSpec {
  if (!description) return 'start-left'
  const match = description.match(SWING_TAG_REGEX)
  if (!match) return 'start-left'
  return match[1].toLowerCase() as DoorSwingSpec
}

function buildDoorLeaf(
  hinge: Point2D,
  closedTip: Point2D,
  normal: Point2D,
  swingSign: 1 | -1
): DoorLeaf2D {
  const leafWidth = Math.hypot(closedTip.x - hinge.x, closedTip.y - hinge.y)
  const openTip: Point2D = {
    x: hinge.x + normal.x * swingSign * leafWidth,
    y: hinge.y + normal.y * swingSign * leafWidth
  }

  const startAngle = Math.atan2(closedTip.y - hinge.y, closedTip.x - hinge.x)
  const endAngle = Math.atan2(openTip.y - hinge.y, openTip.x - hinge.x)

  let delta = endAngle - startAngle
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2
  const anticlockwise = delta < 0

  return {
    hinge,
    closedTip,
    openTip,
    startAngle,
    endAngle,
    anticlockwise
  }
}

function resolveSymbolKind(itemType: number, modelUrl?: string): OpeningSymbolKind {
  const def = getOpeningDefinition(modelUrl)
  if (def) return def.symbolKind
  return itemType === 7 ? 'door-swing' : 'window-sliding'
}

/**
 * Compute world-space 2D architectural opening geometry for a wall-attached item
 * (door = itemType 7, window = itemType 3). Returns null for non-openings or
 * degenerate walls.
 */
export function computeWallOpening2D(
  wallStart: Point2D,
  wallEnd: Point2D,
  itemPos: Point2D,
  itemHalfWidth: number,
  itemType?: number,
  description?: string,
  modelUrl?: string
): WallOpening2D | null {
  if (itemType !== 3 && itemType !== 7) return null
  if (!Number.isFinite(itemHalfWidth) || itemHalfWidth <= 1) return null

  const dx = wallEnd.x - wallStart.x
  const dy = wallEnd.y - wallStart.y
  const wallLen = Math.hypot(dx, dy)
  if (wallLen < 10) return null

  const tx = dx / wallLen
  const ty = dy / wallLen
  // Left-hand perpendicular normal in canvas world coords (+x right, +y down)
  const nx = -ty
  const ny = tx

  // Project item center onto wall segment
  const relX = itemPos.x - wallStart.x
  const relY = itemPos.y - wallStart.y
  let along = relX * tx + relY * ty

  const clampedHalf = Math.min(itemHalfWidth, wallLen / 2 - 0.5)
  if (clampedHalf <= 1) return null

  if (along - clampedHalf < 0.5) along = clampedHalf + 0.5
  if (along + clampedHalf > wallLen - 0.5) along = wallLen - clampedHalf - 0.5

  const startDist = along - clampedHalf
  const endDist = along + clampedHalf

  const center: Point2D = { x: wallStart.x + tx * along, y: wallStart.y + ty * along }
  const start: Point2D = { x: wallStart.x + tx * startDist, y: wallStart.y + ty * startDist }
  const end: Point2D = { x: wallStart.x + tx * endDist, y: wallStart.y + ty * endDist }
  const width = endDist - startDist

  const swing = parseDoorSwing(description)
  const isStartHinge = swing.startsWith('start-')
  const swingSign: 1 | -1 = swing.endsWith('-right') ? -1 : 1
  const symbolKind = resolveSymbolKind(itemType, modelUrl)
  const normal = { x: nx, y: ny }

  const result: WallOpening2D = {
    kind: itemType === 7 ? 'door' : 'window',
    symbolKind,
    width,
    center,
    start,
    end,
    tangent: { x: tx, y: ty },
    normal,
    swingSign
  }

  if (symbolKind === 'door-swing') {
    const hinge = isStartHinge ? start : end
    const closedTip = isStartHinge ? end : start
    result.door = buildDoorLeaf(hinge, closedTip, normal, swingSign)
  } else if (symbolKind === 'door-double-glass') {
    result.doubleLeaves = [
      buildDoorLeaf(start, center, normal, swingSign),
      buildDoorLeaf(end, center, normal, swingSign)
    ]
  } else if (symbolKind === 'storefront-entry') {
    const doorFrac = 0.45
    const leftEndDist = startDist + width * ((1 - doorFrac) / 2)
    const rightStartDist = endDist - width * ((1 - doorFrac) / 2)
    const leftEnd: Point2D = {
      x: wallStart.x + tx * leftEndDist,
      y: wallStart.y + ty * leftEndDist
    }
    const rightStart: Point2D = {
      x: wallStart.x + tx * rightStartDist,
      y: wallStart.y + ty * rightStartDist
    }
    result.storefrontBays = { leftEnd, rightStart }
    result.doubleLeaves = [
      buildDoorLeaf(leftEnd, center, normal, swingSign),
      buildDoorLeaf(rightStart, center, normal, swingSign)
    ]
  }

  return result
}

export interface Point2D {
  x: number
  y: number
}

export interface CornerLike extends Point2D {
  distanceFrom(x: number, y: number): number
}

export interface WallLike {
  distanceFrom(x: number, y: number): number
}

/** Maximum finger movement (CSS pixels) that still counts as a tap instead of a drag/pan. */
export const TOUCH_TAP_SLOP_PX = 14

/** Screen-space hit tolerance (CSS pixels) for grabbing a corner with touch. */
export const TOUCH_CORNER_HIT_PX = 18

/** Screen-space hit tolerance (CSS pixels) for grabbing or deleting a wall with touch. */
export const TOUCH_WALL_HIT_PX = 28

/** Screen-space radius (CSS pixels) where a corner takes priority over attached walls in delete mode. */
export const TOUCH_DELETE_CORNER_PRIORITY_PX = 14

/** Screen-space snap radius (CSS pixels) for snapping drawn wall endpoints onto existing corners. */
export const TOUCH_DRAW_SNAP_PX = 22

/** Screen-space radius (CSS pixels) around the previous drawn corner to finish drawing on tap. */
export const TOUCH_DRAW_STOP_PX = 16

/** Convert a screen-space tolerance in CSS pixels into floorplan world units (cm). */
export function computeHitToleranceCm(pixels: number, cmPerPixel: number): number {
  if (!Number.isFinite(pixels) || !Number.isFinite(cmPerPixel) || pixels <= 0 || cmPerPixel <= 0) {
    return 0
  }
  return pixels * cmPerPixel
}

/** Return true if pointer movement stayed within the tap slop radius. */
export function isTapGesture(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  slopPx: number = TOUCH_TAP_SLOP_PX
): boolean {
  return Math.hypot(endX - startX, endY - startY) <= slopPx
}

/** Find the closest corner within tolerance, or null if none is close enough. */
export function findClosestCorner<T extends CornerLike>(
  corners: readonly T[],
  x: number,
  y: number,
  toleranceCm: number
): T | null {
  let closest: T | null = null
  let minDistance = toleranceCm

  for (let i = 0; i < corners.length; i++) {
    const corner = corners[i]
    const dist = corner.distanceFrom(x, y)
    if (dist < minDistance) {
      minDistance = dist
      closest = corner
    }
  }

  return closest
}

/** Find the closest wall within tolerance, or null if none is close enough. */
export function findClosestWall<T extends WallLike>(
  walls: readonly T[],
  x: number,
  y: number,
  toleranceCm: number
): T | null {
  let closest: T | null = null
  let minDistance = toleranceCm

  for (let i = 0; i < walls.length; i++) {
    const wall = walls[i]
    const dist = wall.distanceFrom(x, y)
    if (dist < minDistance) {
      minDistance = dist
      closest = wall
    }
  }

  return closest
}

/**
 * Pick the best target to delete in DELETE mode.
 * Corners only take precedence over walls when the tap is squarely on the vertex,
 * preventing accidental multi-wall deletions when tapping near a wall end on mobile.
 */
export function pickDeleteTarget<C extends CornerLike, W extends WallLike>(
  corners: readonly C[],
  walls: readonly W[],
  x: number,
  y: number,
  cornerPriorityCm: number,
  wallToleranceCm: number,
  cornerFallbackCm: number
): { corner: C | null; wall: W | null } {
  const exactCorner = findClosestCorner(corners, x, y, cornerPriorityCm)
  if (exactCorner) {
    return { corner: exactCorner, wall: null }
  }

  const wall = findClosestWall(walls, x, y, wallToleranceCm)
  if (wall) {
    return { corner: null, wall }
  }

  const fallbackCorner = findClosestCorner(corners, x, y, cornerFallbackCm)
  if (fallbackCorner) {
    return { corner: fallbackCorner, wall: null }
  }

  return { corner: null, wall: null }
}

/**
 * Compute the snapped target coordinates for DRAW mode.
 * Snaps to existing corners first (to make closing loops reliable on touch screens),
 * otherwise applies horizontal/vertical axis snapping relative to the previous corner.
 */
export function computeDrawTarget<C extends CornerLike>(
  mouseX: number,
  mouseY: number,
  lastNode: C | null,
  corners: readonly C[],
  axisSnapToleranceCm: number,
  cornerSnapToleranceCm: number
): { x: number; y: number; snappedCorner: C | null } {
  if (cornerSnapToleranceCm > 0 && corners.length > 0) {
    const snappedCorner = findClosestCorner(corners, mouseX, mouseY, cornerSnapToleranceCm)
    if (snappedCorner) {
      return {
        x: snappedCorner.x,
        y: snappedCorner.y,
        snappedCorner
      }
    }
  }

  let targetX = mouseX
  let targetY = mouseY

  if (lastNode) {
    if (Math.abs(mouseX - lastNode.x) < axisSnapToleranceCm) {
      targetX = lastNode.x
    }
    if (Math.abs(mouseY - lastNode.y) < axisSnapToleranceCm) {
      targetY = lastNode.y
    }
  }

  return {
    x: targetX,
    y: targetY,
    snappedCorner: null
  }
}

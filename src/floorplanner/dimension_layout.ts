/**
 * Decides where each wall length is written on the 2D plan, so a measurement is
 * never drawn over a room name, a window, a door swing or another measurement.
 * Everything here is in canvas pixels.
 */
import type { Point2D, WallOpening2D } from './opening_geometry'

export interface Box {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** One side of a wall where its length can be written */
export interface DimensionFace {
  start: Point2D
  end: Point2D
  /** A point on the wall's centre line, which tells on which side the room is */
  wall: Point2D
  text: string
  textWidth: number
}

export interface PlacedDimension {
  text: string
  x: number
  y: number
  /** Reading angle in radians, along the wall and never upside down */
  angle: number
  box: Box
}

/** Where along the wall to try, from the middle outwards */
const POSITIONS = [0.5, 0.35, 0.65, 0.22, 0.78, 0.1, 0.9]
/** Rows of text into the room, when the one beside the wall is taken */
const ROWS = 3
const GAP_PX = 2

export function boxAround(center: Point2D, width: number, height: number, angle = 0): Box {
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  const halfX = (width * cos + height * sin) / 2
  const halfY = (width * sin + height * cos) / 2
  return {
    minX: center.x - halfX,
    minY: center.y - halfY,
    maxX: center.x + halfX,
    maxY: center.y + halfY
  }
}

export function boxesOverlap(a: Box, b: Box): boolean {
  const slack = 0.5
  return (
    a.minX < b.maxX - slack &&
    b.minX < a.maxX - slack &&
    a.minY < b.maxY - slack &&
    b.minY < a.maxY - slack
  )
}

function boxOfPoints(points: Point2D[], grow = 0): Box {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return {
    minX: Math.min(...xs) - grow,
    minY: Math.min(...ys) - grow,
    maxX: Math.max(...xs) + grow,
    maxY: Math.max(...ys) + grow
  }
}

/** The strip of wall an opening takes, plus the area each door leaf sweeps */
export function openingBoxes(
  opening: WallOpening2D,
  toCanvas: (p: Point2D) => Point2D,
  halfWallPx: number
): Box[] {
  const { normal } = opening
  const strip = [opening.start, opening.end].flatMap((p) => {
    const c = toCanvas(p)
    return [
      { x: c.x + normal.x * halfWallPx, y: c.y + normal.y * halfWallPx },
      { x: c.x - normal.x * halfWallPx, y: c.y - normal.y * halfWallPx }
    ]
  })
  const leaves = [opening.door, ...(opening.doubleLeaves ?? [])].filter(
    (leaf): leaf is NonNullable<typeof leaf> => Boolean(leaf)
  )
  return [
    boxOfPoints(strip),
    ...leaves.map((leaf) =>
      boxOfPoints([leaf.hinge, leaf.closedTip, leaf.openTip].map(toCanvas))
    )
  ]
}

interface MeasuredEdge {
  interiorStart(): Point2D
  interiorEnd(): Point2D
  interiorDistance(): number
}

export interface MeasuredWall {
  frontEdge: MeasuredEdge | null
  backEdge: MeasuredEdge | null
  getStartX(): number
  getStartY(): number
  getEndX(): number
  getEndY(): number
}

/** The room faces of a wall that can carry its length, shortest first */
export function dimensionFaces(
  wall: MeasuredWall,
  toX: (cm: number) => number,
  toY: (cm: number) => number,
  format: (cm: number) => string,
  measure: (text: string) => number,
  minLengthCm: number
): DimensionFace[] {
  const middle = {
    x: toX((wall.getStartX() + wall.getEndX()) / 2),
    y: toY((wall.getStartY() + wall.getEndY()) / 2)
  }
  return [wall.backEdge, wall.frontEdge]
    .filter((edge): edge is MeasuredEdge => Boolean(edge))
    .sort((a, b) => a.interiorDistance() - b.interiorDistance())
    .filter((edge) => edge.interiorDistance() >= minLengthCm)
    .map((edge) => {
      const start = edge.interiorStart()
      const end = edge.interiorEnd()
      const text = format(edge.interiorDistance())
      return {
        start: { x: toX(start.x), y: toY(start.y) },
        end: { x: toX(end.x), y: toY(end.y) },
        wall: middle,
        text,
        textWidth: measure(text)
      }
    })
}

function placeOne(
  faces: DimensionFace[],
  taken: Box[],
  textHeight: number
): PlacedDimension | null {
  for (let row = 0; row < ROWS; row++) {
    for (const face of faces) {
      const dx = face.end.x - face.start.x
      const dy = face.end.y - face.start.y
      const length = Math.hypot(dx, dy)
      if (length < 1) continue
      const tx = dx / length
      const ty = dy / length
      const midX = (face.start.x + face.end.x) / 2
      const midY = (face.start.y + face.end.y) / 2
      const side = -ty * (midX - face.wall.x) + tx * (midY - face.wall.y) >= 0 ? 1 : -1
      const depth = textHeight / 2 + GAP_PX + row * (textHeight + GAP_PX)

      let angle = Math.atan2(dy, dx)
      if (angle > Math.PI / 2 + 1e-6) angle -= Math.PI
      if (angle <= -Math.PI / 2 + 1e-6) angle += Math.PI

      for (const t of POSITIONS) {
        const along = t * length
        const half = face.textWidth / 2
        if (along - half < -GAP_PX || along + half > length + GAP_PX) continue
        const center = {
          x: face.start.x + tx * along - ty * side * depth,
          y: face.start.y + ty * along + tx * side * depth
        }
        const box = boxAround(center, face.textWidth, textHeight, angle)
        if (taken.some((other) => boxesOverlap(box, other))) continue
        return { text: face.text, x: center.x, y: center.y, angle, box }
      }
    }
  }
  return null
}

/**
 * One label per wall. `walls` holds, for each wall, its faces in order of
 * preference. A wall with no free spot is left without a measurement rather than
 * covering something. Short walls go first, since they have the least room.
 */
export function layoutDimensions(
  walls: DimensionFace[][],
  obstacles: Box[],
  textHeight: number
): PlacedDimension[] {
  const shortest = (faces: DimensionFace[]) =>
    Math.min(...faces.map((f) => Math.hypot(f.end.x - f.start.x, f.end.y - f.start.y)))
  const placed: PlacedDimension[] = []
  const taken = [...obstacles]
  for (const faces of [...walls].filter((f) => f.length > 0).sort((a, b) => shortest(a) - shortest(b))) {
    const label = placeOne(faces, taken, textHeight)
    if (!label) continue
    placed.push(label)
    taken.push(label.box)
  }
  return placed
}

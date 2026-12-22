/**
 * Builds a ready-made property from its rooms, openings and furniture.
 *
 * Rooms are rectilinear polygons in cm (x grows east, y grows south) measured
 * on the wall centre lines. Corners, walls, usable room areas and floor keys are
 * derived from them, so a template only describes the property itself.
 */
import type { Blueprint3DTemplate } from '@blueprint3d/indexdb/blueprint-template'
import { RoomType } from '@blueprint3d/types/room_types'
import type {
  ApartmentTemplate,
  RoomLabelSpec,
  TemplateCategory,
  TemplateRoomSummary
} from '../apartment-templates'
import {
  PROCEDURAL_OPENING_CATALOG,
  type ProceduralOpeningId
} from '../../src/loaders/opening_catalog'
import {
  PROCEDURAL_FURNITURE_CATALOG,
  type ProceduralFurnitureId
} from '../../src/loaders/furniture_catalog'
import { ARCHITECTURAL_FLOOR_TEXTURES } from '../../src/three/floor_catalog'

export type Point = readonly [number, number]
export type Side = 'n' | 's' | 'e' | 'w'

export interface RoomSpec {
  name: string
  poly: Point[]
  /** id in ARCHITECTURAL_FLOOR_TEXTURES */
  floor: string
  /** Where the name is written; defaults to the middle of the bounding box */
  label?: Point
}

export interface OpeningSpec {
  id: ProceduralOpeningId
  /** Centre of the opening, on a wall */
  at: Point
  name: string
  width?: number
  height?: number
  /** Window sill height from the floor */
  sill?: number
  /** Side of the opening that holds the hinge (swing doors) */
  hinge?: Side
  /** Side of the wall the leaf opens into (swing doors) */
  into?: Side
}

export interface FurnitureSpec {
  id: ProceduralFurnitureId
  /** Centre of the piece */
  at: Point
  /** Side the front of the piece looks at; defaults to south */
  face?: Side
}

export interface PropertySpec {
  id: string
  category: Extract<TemplateCategory, 'apartamento' | 'casa'>
  title: string
  shortTitle: string
  bedrooms: number
  bathrooms: number
  hasBalcony: boolean
  rooms: RoomSpec[]
  openings: OpeningSpec[]
  furniture: FurnitureSpec[]
}

const WALL_TEXTURE = {
  url: 'https://cdn-images.lumenfeng.com/models-cover/wallmap.png',
  stretch: true,
  scale: 0
}

const ROTATION: Record<Side, number> = {
  s: 0,
  e: Math.PI / 2,
  n: Math.PI,
  w: -Math.PI / 2
}

export function rect(x0: number, y0: number, x1: number, y1: number): Point[] {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1]
  ]
}

const cornerId = ([x, y]: Point) => `p_${x}_${y}`

/** Corners met while walking the polygon, including T-junctions of neighbours */
function boundary(poly: Point[], corners: Point[]): Point[] {
  const out: Point[] = []
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]
    if (a[0] !== b[0] && a[1] !== b[1]) {
      throw new Error(`Room edge is not straight: ${cornerId(a)} -> ${cornerId(b)}`)
    }
    const axis = a[0] === b[0] ? 1 : 0
    const fixed = 1 - axis
    const low = Math.min(a[axis], b[axis])
    const high = Math.max(a[axis], b[axis])
    const between = corners
      .filter((c) => c[fixed] === a[fixed] && c[axis] > low && c[axis] < high)
      .sort((p, q) => (b[axis] > a[axis] ? p[axis] - q[axis] : q[axis] - p[axis]))
    out.push(a, ...between)
  })
  return out
}

/** Half of the editor's 10 cm wall: the strip each wall takes from a room */
const HALF_WALL_CM = 5

/**
 * Usable floor of a room, without the walls. The polygon is rectilinear and runs
 * on the wall centre lines, so moving every side in by half a wall takes the
 * perimeter times that strip and gives back the four net corner squares.
 */
function usableAreaM2(poly: Point[]): number {
  let twiceArea = 0
  let perimeter = 0
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]
    twiceArea += a[0] * b[1] - b[0] * a[1]
    perimeter += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])
  })
  const gross = Math.abs(twiceArea) / 2
  return (gross - perimeter * HALF_WALL_CM + 4 * HALF_WALL_CM ** 2) / 10000
}

export function formatM2(value: number): string {
  return `${value.toFixed(2).replace('.', ',')} m²`
}

interface Segment {
  a: Point
  b: Point
}

function wallAt(walls: Segment[], [x, y]: Point): Segment {
  const found = walls.find(({ a, b }) =>
    a[1] === b[1]
      ? y === a[1] && x > a[0] && x < b[0]
      : x === a[0] && y > a[1] && y < b[1]
  )
  if (!found) throw new Error(`No wall under the opening at ${x},${y}`)
  return found
}

function openingItem(walls: Segment[], spec: OpeningSpec) {
  const def = PROCEDURAL_OPENING_CATALOG[spec.id]
  const { a, b } = wallAt(walls, spec.at)
  const horizontal = a[1] === b[1]
  const width = spec.width ?? def.widthCm
  const height = spec.height ?? def.heightCm
  const base = {
    item_name: spec.name,
    model_url: def.modelUrl,
    xpos: spec.at[0],
    zpos: spec.at[1],
    // wall normal is (-dy, dx); walls run east or south
    rotation: horizontal ? 0 : Number((-Math.PI / 2).toFixed(6)),
    scale_x: Number((width / def.widthCm).toFixed(4)),
    scale_y: Number((height / def.heightCm).toFixed(4)),
    scale_z: 1,
    fixed: false,
    resizable: true
  }

  if (def.itemType === 3) {
    const sill = spec.sill ?? def.defaultSillCm
    return {
      ...base,
      item_type: 3,
      ypos: Number((sill + height / 2).toFixed(2)),
      description: spec.name
    }
  }

  const hinge = spec.hinge ?? (horizontal ? 'w' : 'n')
  const into = spec.into ?? (horizontal ? 's' : 'w')
  const atStart = horizontal ? hinge === 'w' : hinge === 'n'
  // "left" of an eastbound wall is south, of a southbound wall is west
  const toLeft = horizontal ? into === 's' : into === 'w'
  const swing = `${atStart ? 'start' : 'end'}-${toLeft ? 'left' : 'right'}`

  return {
    ...base,
    item_type: 7,
    ypos: Number((height / 2 + 0.05).toFixed(2)),
    description: `${spec.name} [swing:${swing}]`
  }
}

function furnitureItem(spec: FurnitureSpec) {
  const def = PROCEDURAL_FURNITURE_CATALOG[spec.id]
  return {
    item_name: def.labelPt,
    item_type: def.itemType,
    model_url: def.modelUrl,
    xpos: spec.at[0],
    ypos: Number((def.heightCm / 2).toFixed(2)),
    zpos: spec.at[1],
    rotation: Number(ROTATION[spec.face ?? 's'].toFixed(6)),
    scale_x: 1,
    scale_y: 1,
    scale_z: 1,
    fixed: false,
    resizable: true,
    description: def.labelPt
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function defineProperty(spec: PropertySpec): ApartmentTemplate {
  const declared = new Map<string, Point>()
  for (const room of spec.rooms) {
    for (const point of room.poly) declared.set(cornerId(point), point)
  }
  const points = [...declared.values()]

  const corners: Record<string, { x: number; y: number }> = {}
  for (const [id, [x, y]] of declared) corners[id] = { x, y }

  const walls = new Map<string, Segment>()
  const floors: Record<string, { url: string; scale: number }> = {}
  const rooms: TemplateRoomSummary[] = []
  const roomLabels: RoomLabelSpec[] = []
  let total = 0

  for (const room of spec.rooms) {
    const loop = boundary(room.poly, points)
    loop.forEach((p, i) => {
      const q = loop[(i + 1) % loop.length]
      // every wall runs east or south
      const [a, b] = p[0] < q[0] || p[1] < q[1] ? [p, q] : [q, p]
      walls.set(`${cornerId(a)}|${cornerId(b)}`, { a, b })
    })

    const texture = ARCHITECTURAL_FLOOR_TEXTURES.find((f) => f.id === room.floor)
    if (!texture) throw new Error(`Unknown floor: ${room.floor}`)
    floors[loop.map(cornerId).sort().join()] = { url: texture.url, scale: texture.scale }

    const area = usableAreaM2(room.poly)
    total += Number(area.toFixed(2))
    rooms.push({ name: room.name, area: formatM2(area) })

    const xs = room.poly.map((p) => p[0])
    const ys = room.poly.map((p) => p[1])
    const [x, y] = room.label ?? [
      (Math.min(...xs) + Math.max(...xs)) / 2,
      (Math.min(...ys) + Math.max(...ys)) / 2
    ]
    roomLabels.push({ name: room.name, x, y })
  }

  const segments = [...walls.values()]
  const data = {
    floorplan: {
      corners,
      walls: segments.map(({ a, b }) => ({
        corner1: cornerId(a),
        corner2: cornerId(b),
        frontTexture: { ...WALL_TEXTURE },
        backTexture: { ...WALL_TEXTURE }
      })),
      wallTextures: [],
      floorTextures: {},
      newFloorTextures: floors,
      roomLabels
    },
    items: [
      ...spec.openings.map((opening) => openingItem(segments, opening)),
      ...spec.furniture.map(furnitureItem)
    ]
  } as Blueprint3DTemplate

  const categoryLabel = spec.category === 'casa' ? 'Casa' : 'Apartamento'
  const totalArea = formatM2(total)

  return {
    id: spec.id,
    category: spec.category,
    categoryLabel,
    title: spec.title,
    shortTitle: spec.shortTitle,
    imageAlt: `Maquete 3D: ${spec.title}`,
    totalArea,
    specsSummary: [
      spec.bedrooms === 0 ? 'Studio' : plural(spec.bedrooms, 'quarto', 'quartos'),
      plural(spec.bathrooms, 'banheiro', 'banheiros')
    ].join(' · '),
    bedrooms: spec.bedrooms,
    bathrooms: spec.bathrooms,
    hasBalcony: spec.hasBalcony,
    roomType: RoomType.LIVING_ROOM,
    rooms,
    roomLabels,
    data
  }
}

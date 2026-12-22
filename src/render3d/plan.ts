/**
 * Turns the app's own serialized plan into what the realistic render needs for one
 * room: its outline, its walls with their doors and windows, and its furniture.
 */

import { Floorplan, type SavedFloorplan } from '../model/floorplan'
import type { SerializedItem } from '../model/model'
import { computeWallOpening2D, type WallOpening2D } from '../floorplanner/opening_geometry'
import {
  parseProceduralOpeningId,
  PROCEDURAL_OPENING_CATALOG,
  type ProceduralOpeningId
} from '../loaders/opening_catalog'
import {
  PROCEDURAL_FURNITURE_CATALOG,
  PROCEDURAL_FURNITURE_PREFIX,
  type ProceduralFurnitureDef
} from '../loaders/furniture_catalog'
import { STAGING } from './staging'

export interface SerializedPlan {
  floorplan: SavedFloorplan
  items: SerializedItem[]
}

export interface Point {
  x: number
  y: number
}

export interface RenderOpening extends WallOpening2D {
  id: ProceduralOpeningId
  /** Height of the bottom edge above the floor, cm */
  sill: number
  /** Height of the opening itself, cm */
  height: number
}

export interface RenderWall {
  start: Point
  end: Point
  openings: RenderOpening[]
}

export interface RenderPiece {
  def: ProceduralFurnitureDef
  x: number
  z: number
  /** Radians, as in the 3D view: 0 faces the bottom of the plan */
  rotation: number
  scaleX: number
  scaleZ: number
}

export interface RenderRoom {
  name: string
  polygon: Point[]
  walls: RenderWall[]
  furniture: RenderPiece[]
  /** Pieces in the room that have no realistic model yet */
  missing: string[]
  floorTexture: { url: string; scale: number } | null
}

/** How far from a wall's centre line a door or window still belongs to it, cm */
const OPENING_REACH = 18

export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]
    const b = polygon[j]
    const crosses = a.y > point.y !== b.y > point.y
    if (crosses && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

function polygonArea(polygon: Point[]): number {
  let twice = 0
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    twice += polygon[j].x * polygon[i].y - polygon[i].x * polygon[j].y
  }
  return Math.abs(twice) / 2
}

function distanceToSegment(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length))
  return Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy)
}

interface FoundRoom {
  name: string
  cornerIds: string[]
  polygon: Point[]
}

/** The plan's rooms, computed by the same floorplan model the editor uses. */
export function findRooms(plan: SerializedPlan): FoundRoom[] {
  const floorplan = new Floorplan()
  floorplan.loadFloorplan(plan.floorplan)
  const labels = plan.floorplan.roomLabels ?? []
  return floorplan.getRooms().map((room, index) => {
    const polygon = room.corners.map((corner) => ({ x: corner.x, y: corner.y }))
    const label = labels.find((entry) => pointInPolygon(entry, polygon))
    return {
      name: label?.name ?? `Cômodo ${index + 1}`,
      cornerIds: room.corners.map((corner) => corner.id),
      polygon
    }
  })
}

function openingOf(item: SerializedItem, start: Point, end: Point): RenderOpening | null {
  const id = parseProceduralOpeningId(item.model_url)
  if (!id) return null
  const def = PROCEDURAL_OPENING_CATALOG[id]
  const height = def.heightCm * (item.scale_y ?? 1)
  const geometry = computeWallOpening2D(
    start,
    end,
    { x: item.xpos, y: item.zpos },
    (def.widthCm * (item.scale_x ?? 1)) / 2,
    item.item_type,
    item.description,
    item.model_url
  )
  if (!geometry) return null
  const sill = def.itemType === 7 ? 0 : Math.max(0, item.ypos - height / 2)
  return { ...geometry, id, sill, height }
}

export function buildRenderRoom(plan: SerializedPlan, roomName?: string): RenderRoom {
  const rooms = findRooms(plan)
  if (rooms.length === 0) throw new Error('A planta não tem nenhum cômodo fechado.')
  const room =
    rooms.find((entry) => entry.name === roomName) ??
    [...rooms].sort((a, b) => polygonArea(b.polygon) - polygonArea(a.polygon))[0]

  const corners = plan.floorplan.corners
  const walls: RenderWall[] = []
  for (const wall of plan.floorplan.walls) {
    const i = room.cornerIds.indexOf(wall.corner1)
    const j = room.cornerIds.indexOf(wall.corner2)
    if (i < 0 || j < 0) continue
    const gap = Math.abs(i - j)
    if (gap !== 1 && gap !== room.cornerIds.length - 1) continue
    walls.push({ start: corners[wall.corner1], end: corners[wall.corner2], openings: [] })
  }

  for (const item of plan.items) {
    if (!parseProceduralOpeningId(item.model_url)) continue
    const position = { x: item.xpos, y: item.zpos }
    const wall = walls.find((entry) => distanceToSegment(position, entry.start, entry.end) <= OPENING_REACH)
    if (!wall) continue
    const opening = openingOf(item, wall.start, wall.end)
    if (opening) wall.openings.push(opening)
  }

  const furniture: RenderPiece[] = []
  const missing: string[] = []
  for (const item of plan.items) {
    if (!item.model_url?.startsWith(PROCEDURAL_FURNITURE_PREFIX)) continue
    if (!pointInPolygon({ x: item.xpos, y: item.zpos }, room.polygon)) continue
    const id = item.model_url.slice(PROCEDURAL_FURNITURE_PREFIX.length)
    const def = PROCEDURAL_FURNITURE_CATALOG[id as ProceduralFurnitureDef['id']]
    if (!def || !STAGING[def.id]) {
      missing.push(item.item_name)
      continue
    }
    furniture.push({
      def,
      x: item.xpos,
      z: item.zpos,
      rotation: item.rotation,
      scaleX: item.scale_x ?? 1,
      scaleZ: item.scale_z ?? 1
    })
  }

  const key = [...room.cornerIds].sort().join()
  return {
    name: room.name,
    polygon: room.polygon,
    walls,
    furniture,
    missing,
    floorTexture: plan.floorplan.newFloorTextures?.[key] ?? null
  }
}

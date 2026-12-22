import type { RoomLabelSpec } from '../../lib/apartment-templates'
import { getFurnitureDefinition, type FurnitureSymbol2D } from '../loaders/furniture_catalog'

export type HumanizedRoomZone =
  | 'living'
  | 'bedroom'
  | 'dining'
  | 'kitchen'
  | 'bathroom'
  | 'laundry'
  | 'balcony'
  | 'circulation'
  | 'office'
  | 'default'

export type HumanizedFloorMaterial = 'oak-wood' | 'marble-tile' | 'outdoor-stone'

export interface PointXY {
  x: number
  y: number
}

export interface ZoneStyleSpec {
  zone: HumanizedRoomZone
  labelPt: string
  floorMaterial: HumanizedFloorMaterial
  materialNamePt: string
  swatchHex: string
}

export const HUMANIZED_ZONE_STYLES: Record<HumanizedRoomZone, ZoneStyleSpec> = {
  living: {
    zone: 'living',
    labelPt: 'Área Social',
    floorMaterial: 'oak-wood',
    materialNamePt: 'Madeira carvalho natural',
    swatchHex: '#c9a882'
  },
  dining: {
    zone: 'dining',
    labelPt: 'Jantar / Copa',
    floorMaterial: 'oak-wood',
    materialNamePt: 'Madeira carvalho natural',
    swatchHex: '#c9a882'
  },
  bedroom: {
    zone: 'bedroom',
    labelPt: 'Área Íntima',
    floorMaterial: 'oak-wood',
    materialNamePt: 'Madeira carvalho natural',
    swatchHex: '#c9a882'
  },
  office: {
    zone: 'office',
    labelPt: 'Escritório',
    floorMaterial: 'oak-wood',
    materialNamePt: 'Madeira carvalho natural',
    swatchHex: '#c9a882'
  },
  circulation: {
    zone: 'circulation',
    labelPt: 'Circulação',
    floorMaterial: 'oak-wood',
    materialNamePt: 'Madeira carvalho contínua',
    swatchHex: '#c9a882'
  },
  kitchen: {
    zone: 'kitchen',
    labelPt: 'Cozinha',
    floorMaterial: 'marble-tile',
    materialNamePt: 'Porcelanato marmorizado claro',
    swatchHex: '#dfe2e5'
  },
  bathroom: {
    zone: 'bathroom',
    labelPt: 'Banheiro',
    floorMaterial: 'marble-tile',
    materialNamePt: 'Porcelanato acetinado claro',
    swatchHex: '#d8dde2'
  },
  laundry: {
    zone: 'laundry',
    labelPt: 'Serviços',
    floorMaterial: 'marble-tile',
    materialNamePt: 'Porcelanato técnico antiderrapante',
    swatchHex: '#d6dade'
  },
  balcony: {
    zone: 'balcony',
    labelPt: 'Varanda',
    floorMaterial: 'outdoor-stone',
    materialNamePt: 'Pedra cinza natural externa',
    swatchHex: '#c8cbce'
  },
  default: {
    zone: 'default',
    labelPt: 'Ambiente',
    floorMaterial: 'oak-wood',
    materialNamePt: 'Madeira carvalho natural',
    swatchHex: '#c9a882'
  }
}

export const HUMANIZED_WALL_PALETTE = {
  cutFill: '#4a4d52',
  cutFillHover: '#27272a',
  cutFillDelete: '#dc2626',
  cutBorder: '#27272a',
  cutInnerHighlight: 'rgba(255, 255, 255, 0.14)',
  outerShadow: 'rgba(15, 17, 20, 0.16)',
  innerShadow: 'rgba(15, 17, 20, 0.14)'
} as const

export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export function isPointInPolygon(point: PointXY, polygon: PointXY[]): boolean {
  if (polygon.length < 3) return false
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x
    const yi = polygon[i].y
    const xj = polygon[j].x
    const yj = polygon[j].y
    const intersects =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || 1e-9) + xi
    if (intersects) inside = !inside
  }
  return inside
}

export function polygonCentroid(polygon: PointXY[]): PointXY {
  if (polygon.length === 0) return { x: 0, y: 0 }
  let sx = 0
  let sy = 0
  for (const p of polygon) {
    sx += p.x
    sy += p.y
  }
  return { x: sx / polygon.length, y: sy / polygon.length }
}

export function polygonAreaCm2(polygon: PointXY[]): number {
  if (polygon.length < 3) return 0
  let sum = 0
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]
    const b = polygon[(i + 1) % polygon.length]
    sum += a.x * b.y - b.x * a.y
  }
  return Math.abs(sum) * 0.5
}

export function polygonAreaM2(polygon: PointXY[]): number {
  return polygonAreaCm2(polygon) / 10000
}

/** Floor left inside the walls, which is what a listing calls the usable area */
export function usableRoomAreaM2(room: { corners: PointXY[]; interiorCorners: PointXY[] }): number {
  return polygonAreaM2(room.interiorCorners.length >= 3 ? room.interiorCorners : room.corners)
}

export function formatAreaM2Pt(areaM2: number): string {
  return `${Math.max(0, areaM2).toFixed(2).replace('.', ',')} m²`
}

/**
 * Find the best matching label inside a room polygon (or fallback to nearest inside bounding box).
 */
export function findRoomLabel(polygon: PointXY[], labels: RoomLabelSpec[]): RoomLabelSpec | null {
  if (polygon.length < 3 || labels.length === 0) return null
  const inside = labels.filter((l) => isPointInPolygon({ x: l.x, y: l.y }, polygon))
  if (inside.length === 0) return null
  if (inside.length === 1) return inside[0]
  const center = polygonCentroid(polygon)
  let best = inside[0]
  let bestDist = Infinity
  for (const l of inside) {
    const d = Math.hypot(l.x - center.x, l.y - center.y)
    if (d < bestDist) {
      bestDist = d
      best = l
    }
  }
  return best
}

/**
 * Classify a room into a semantic humanized zone from its label and contained furniture.
 */
export function classifyRoomZone(
  label?: string,
  furnitureSymbols: FurnitureSymbol2D[] = []
): HumanizedRoomZone {
  const norm = normalizeText(label ?? '')

  if (norm) {
    if (/\b(bwc|banheiro|lavabo|wc|banho|sanitario|bath|toilet)\b/.test(norm)) {
      return 'bathroom'
    }
    if (/\b(servico|servicos|lavanderia|area de servico|laundry|utility)\b/.test(norm)) {
      return 'laundry'
    }
    if (/\b(cozinha|kitchen|gourmet)\b/.test(norm)) {
      // Note: "Cozinha/Copa" gets clean marble porcelain tile matching images 2 & 3 wet areas
      return 'kitchen'
    }
    if (/\b(varanda|sacada|terraco|balcony|terrace|deck|quintal)\b/.test(norm)) {
      return 'balcony'
    }
    if (/\b(circ|circulacao|hall|corredor|corridor|passagem)\b/.test(norm)) {
      return 'circulation'
    }
    if (/\b(suite|dormitorio|quarto|bedroom|closet)\b/.test(norm)) {
      return 'bedroom'
    }
    if (/\b(escritorio|office|home office|estudo)\b/.test(norm)) {
      return 'office'
    }
    if (/\b(copa|jantar|dining)\b/.test(norm)) {
      return 'dining'
    }
    if (/\b(sala|living|estar|tv|recepcao|salao|loja|comercio)\b/.test(norm)) {
      return 'living'
    }
  }

  // Fallback: infer from placed furniture symbols
  const has = (sym: FurnitureSymbol2D) => furnitureSymbols.includes(sym)

  if (has('shower') || has('toilet') || has('vanity')) return 'bathroom'
  if (has('washer') || has('tank')) return 'laundry'
  if (has('stove') || has('kitchen-sink') || has('fridge')) return 'kitchen'
  if (has('bed') || has('wardrobe')) return 'bedroom'
  if (has('sofa') || has('armchair') || has('rug')) return 'living'
  if (has('desk')) return 'office'

  return 'default'
}

export function resolveFloorMaterial(
  zone: HumanizedRoomZone
): HumanizedFloorMaterial {
  return HUMANIZED_ZONE_STYLES[zone].floorMaterial
}

export function extractFurnitureSymbolsFromItems(
  items: Array<{ metadata?: { modelUrl?: string; itemType?: number }; model_url?: string }>
): FurnitureSymbol2D[] {
  const symbols: FurnitureSymbol2D[] = []
  for (const item of items) {
    const url = item.metadata?.modelUrl ?? item.model_url
    const def = getFurnitureDefinition(url)
    if (def) {
      symbols.push(def.symbol2D)
    }
  }
  return symbols
}

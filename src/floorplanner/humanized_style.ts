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

export interface RoomInputForHumanized {
  corners: PointXY[]
  areaM2: number
  label?: string
  furnitureSymbols: FurnitureSymbol2D[]
  hasWindow?: boolean
  hasDoor?: boolean
}

export interface HumanizedRecommendation {
  id: string
  category: 'material' | 'lighting' | 'staging' | 'circulation' | 'template'
  title: string
  description: string
  targetRoom?: string
  action?: 'add-items' | 'open-templates' | 'disable-dimensions' | 'enable-sunlight'
  actionLabel?: string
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

export interface BuildHumanizedRecommendationsInput {
  rooms: RoomInputForHumanized[]
  doorCount: number
  windowCount: number
  furnitureCount: number
  showSunlight: boolean
  showDimensions: boolean
  templateRecommendations?: string[]
}

/**
 * Generate smart, contextual recommendations specifically aligned with the
 * Humanized 2D Floorplan presentation (materials, natural lighting, staging, and layout).
 */
export function buildHumanizedRecommendations(
  input: BuildHumanizedRecommendationsInput
): HumanizedRecommendation[] {
  const recs: HumanizedRecommendation[] = []
  const totalArea = input.rooms.reduce((sum, r) => sum + r.areaM2, 0)
  const roomZones = input.rooms.map((r) => ({
    room: r,
    zone: classifyRoomZone(r.label, r.furnitureSymbols)
  }))

  const wetCount = roomZones.filter(
    (rz) => rz.zone === 'kitchen' || rz.zone === 'bathroom' || rz.zone === 'laundry'
  ).length
  const woodCount = roomZones.filter(
    (rz) => HUMANIZED_ZONE_STYLES[rz.zone].floorMaterial === 'oak-wood'
  ).length

  if (input.rooms.length === 0) {
    recs.push({
      id: 'humanized-no-rooms',
      category: 'staging',
      title: 'Feche as paredes para aplicar pisos e sombras',
      description:
        'A planta humanizada aplica Porcelanato Granilite Claro como padrão dentro de ambientes fechados com iluminação e sombras 3D.',
      action: 'open-templates',
      actionLabel: 'Ver modelo pronto'
    })
    return recs
  }

  // 1. Material harmony recommendation
  if (wetCount > 0 && woodCount > 0) {
    recs.push({
      id: 'humanized-material-contrast',
      category: 'material',
      title: 'Base neutra integrada valoriza o imóvel',
      description: `Porcelanato Granilite Claro contínuo em ${woodCount} ${woodCount === 1 ? 'ambiente' : 'ambientes'} principais e revestimento mineral antiderrapante nas áreas de serviço/molhadas, com leitura limpa em cinza e branco.`
    })
  } else {
    recs.push({
      id: 'humanized-material-base',
      category: 'material',
      title: 'Paleta de apresentação editorial ativa',
      description:
        'Paredes em grafite escuro com sombra projetada destacam o contorno da planta sobre fundo claro neutro, facilitando a leitura imediata.'
    })
  }

  // 2. Natural daylight recommendation
  if (input.windowCount === 0) {
    recs.push({
      id: 'humanized-no-windows',
      category: 'lighting',
      title: 'Adicione janelas para ativar feixes de sol',
      description:
        'Com janelas e esquadrias posicionadas, a planta humanizada projeta luz natural diagonal pelos ambientes e evidencia a ventilação.',
      action: 'add-items',
      actionLabel: 'Adicionar janelas'
    })
  } else if (!input.showSunlight) {
    recs.push({
      id: 'humanized-enable-sunlight',
      category: 'lighting',
      title: 'Ative os feixes de luz natural',
      description: `${input.windowCount} ${input.windowCount === 1 ? 'abertura envidraçada pronta' : 'aberturas envidraçadas prontas'} para projetar iluminação solar suave nos pisos.`,
      action: 'enable-sunlight',
      actionLabel: 'Ligar luz natural'
    })
  } else {
    recs.push({
      id: 'humanized-sunlight-active',
      category: 'lighting',
      title: 'Incidência de luz natural destacada',
      description: `${input.windowCount} ${input.windowCount === 1 ? 'abertura' : 'aberturas'} gerando feixes solares diagonais e profundidade realista em toda a planta.`
    })
  }

  // 3. Staging / furnishing recommendations per room
  if (input.furnitureCount === 0) {
    recs.push({
      id: 'humanized-add-furniture',
      category: 'staging',
      title: 'Mobílie para mostrar escala real',
      description:
        'Sofás com almofadas, camas com enxoval, tapetes e plantas tornam a planta humanizada muito mais persuasiva em anúncios.',
      action: 'add-items',
      actionLabel: 'Adicionar móveis'
    })
  } else {
    const livingWithoutRug = roomZones.find(
      (rz) => rz.zone === 'living' && rz.room.furnitureSymbols.includes('sofa') && !rz.room.furnitureSymbols.includes('rug')
    )
    const livingWithoutPlant = roomZones.find(
      (rz) => rz.zone === 'living' && !rz.room.furnitureSymbols.includes('plant')
    )
    const bedroomWithoutBed = roomZones.find(
      (rz) => rz.zone === 'bedroom' && !rz.room.furnitureSymbols.includes('bed')
    )

    if (livingWithoutRug) {
      recs.push({
        id: 'humanized-add-rug',
        category: 'staging',
        title: 'Inclua um tapete na área de estar',
        description:
          'O tapete delimita a zona de conversa sobre o piso de madeira e cria o visual acolhedor de plantas humanizadas premium.',
        targetRoom: livingWithoutRug.room.label,
        action: 'add-items',
        actionLabel: 'Abrir catálogo'
      })
    } else if (livingWithoutPlant) {
      recs.push({
        id: 'humanized-add-plant',
        category: 'staging',
        title: 'Toque de vegetação na sala',
        description:
          'Vasos com plantas verdes trazem frescor e quebram a monotonia dos tons neutros, elevando a percepção de bem-estar.',
        targetRoom: livingWithoutPlant.room.label
      })
    } else if (bedroomWithoutBed) {
      recs.push({
        id: 'humanized-add-bed',
        category: 'staging',
        title: 'Posicione cama no dormitório',
        description: `O ambiente ${bedroomWithoutBed.room.label ?? 'de dormir'} ainda não tem cama posicionada para demonstrar circulação lateral.`,
        targetRoom: bedroomWithoutBed.room.label
      })
    }
  }

  // 4. Clean presentation tip when technical dimensions are on
  if (input.showDimensions && recs.length < 4) {
    recs.push({
      id: 'humanized-hide-dims',
      category: 'circulation',
      title: 'Modo vitrine sem excesso de cotas',
      description:
        'Para enviar em anúncios ou redes sociais, ocultar as medidas das paredes deixa o desenho limpo e valoriza os acabamentos.',
      action: 'disable-dimensions',
      actionLabel: 'Ocultar cotas'
    })
  }

  // 5. Compact / area note
  if (totalArea > 0 && recs.length < 4 && input.templateRecommendations?.[0]) {
    recs.push({
      id: 'humanized-template-rec',
      category: 'template',
      title: 'Orientação arquitetônica da planta',
      description: input.templateRecommendations[0]
    })
  }

  // 6. Include second template note if space allows
  if (recs.length < 4 && input.templateRecommendations?.[1]) {
    recs.push({
      id: 'humanized-template-rec-2',
      category: 'circulation',
      title: 'Dica de circulação e integração',
      description: input.templateRecommendations[1]
    })
  }

  return recs.slice(0, 4)
}

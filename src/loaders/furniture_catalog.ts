export const PROCEDURAL_FURNITURE_PREFIX = 'procedural://furniture/'

export type ProceduralFurnitureId =
  | 'bed-queen'
  | 'bed-single'
  | 'nightstand'
  | 'wardrobe-3p'
  | 'wardrobe-2p'
  | 'desk-office'
  | 'chair-modern'
  | 'sofa-3s'
  | 'armchair'
  | 'coffee-table'
  | 'dining-table'
  | 'tv-console'
  | 'area-rug'
  | 'slim-console'
  | 'kitchen-counter-sink'
  | 'stove-4b'
  | 'fridge-duplex'
  | 'shower-box'
  | 'toilet-modern'
  | 'bathroom-vanity'
  | 'washing-machine'
  | 'laundry-tank'
  | 'plant-pot'
  | 'bbq-grill'
  | 'floor-lamp'
  | 'dresser'
  | 'bookshelf'
  | 'side-table'
  | 'round-table'
  | 'pouf'
  | 'sofa-2s'
  | 'sofa-l'

export type FurnitureSymbol2D =
  | 'bed'
  | 'nightstand'
  | 'wardrobe'
  | 'desk'
  | 'chair'
  | 'sofa'
  | 'armchair'
  | 'table'
  | 'console'
  | 'rug'
  | 'kitchen-sink'
  | 'stove'
  | 'fridge'
  | 'shower'
  | 'toilet'
  | 'vanity'
  | 'washer'
  | 'tank'
  | 'plant'
  | 'grill'
  | 'round'
  | 'corner-sofa'

export interface ProceduralFurnitureDef {
  id: ProceduralFurnitureId
  modelUrl: string
  itemType: 1 | 8
  widthCm: number
  heightCm: number
  depthCm: number
  labelPt: string
  symbol2D: FurnitureSymbol2D
}

/**
 * Built-in architectural furniture catalog (in cm, front faces +Z at rotation.y = 0).
 * Neutral white, light oak, warm gray, and charcoal palette with zero external network dependencies.
 */
export const PROCEDURAL_FURNITURE_CATALOG: Record<ProceduralFurnitureId, ProceduralFurnitureDef> = {
  'bed-queen': {
    id: 'bed-queen',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}bed-queen`,
    itemType: 1,
    widthCm: 164,
    heightCm: 102,
    depthCm: 204,
    labelPt: 'Cama Queen',
    symbol2D: 'bed'
  },
  'bed-single': {
    id: 'bed-single',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}bed-single`,
    itemType: 1,
    widthCm: 104,
    heightCm: 94,
    depthCm: 196,
    labelPt: 'Cama Solteiro',
    symbol2D: 'bed'
  },
  nightstand: {
    id: 'nightstand',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}nightstand`,
    itemType: 1,
    widthCm: 44,
    heightCm: 50,
    depthCm: 41.4,
    labelPt: 'Criado-mudo',
    symbol2D: 'nightstand'
  },
  'wardrobe-3p': {
    id: 'wardrobe-3p',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}wardrobe-3p`,
    itemType: 1,
    widthCm: 160,
    heightCm: 220,
    depthCm: 58.3,
    labelPt: 'Guarda-roupa 3 Portas',
    symbol2D: 'wardrobe'
  },
  'wardrobe-2p': {
    id: 'wardrobe-2p',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}wardrobe-2p`,
    itemType: 1,
    widthCm: 120,
    heightCm: 220,
    depthCm: 56.3,
    labelPt: 'Guarda-roupa 2 Portas',
    symbol2D: 'wardrobe'
  },
  'desk-office': {
    id: 'desk-office',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}desk-office`,
    itemType: 1,
    widthCm: 118,
    heightCm: 93,
    depthCm: 52,
    labelPt: 'Mesa de Estudo',
    symbol2D: 'desk'
  },
  'chair-modern': {
    id: 'chair-modern',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}chair-modern`,
    itemType: 1,
    widthCm: 46,
    heightCm: 80,
    depthCm: 46,
    labelPt: 'Cadeira',
    symbol2D: 'chair'
  },
  'sofa-3s': {
    id: 'sofa-3s',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}sofa-3s`,
    itemType: 1,
    widthCm: 220,
    heightCm: 82,
    depthCm: 88,
    labelPt: 'Sofá 3 Lugares',
    symbol2D: 'sofa'
  },
  armchair: {
    id: 'armchair',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}armchair`,
    itemType: 1,
    widthCm: 76,
    heightCm: 78,
    depthCm: 74,
    labelPt: 'Poltrona',
    symbol2D: 'armchair'
  },
  'coffee-table': {
    id: 'coffee-table',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}coffee-table`,
    itemType: 1,
    widthCm: 112,
    heightCm: 40,
    depthCm: 60,
    labelPt: 'Mesa de Centro',
    symbol2D: 'table'
  },
  'dining-table': {
    id: 'dining-table',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}dining-table`,
    itemType: 1,
    widthCm: 136,
    heightCm: 75,
    depthCm: 78,
    labelPt: 'Mesa de Copa',
    symbol2D: 'table'
  },
  'tv-console': {
    id: 'tv-console',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}tv-console`,
    itemType: 1,
    widthCm: 180,
    heightCm: 129,
    depthCm: 44,
    labelPt: 'Rack com TV',
    symbol2D: 'console'
  },
  'area-rug': {
    id: 'area-rug',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}area-rug`,
    itemType: 8,
    widthCm: 250,
    heightCm: 1.7,
    depthCm: 200,
    labelPt: 'Tapete',
    symbol2D: 'rug'
  },
  'slim-console': {
    id: 'slim-console',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}slim-console`,
    itemType: 1,
    widthCm: 76,
    heightCm: 82,
    depthCm: 26,
    labelPt: 'Aparador Slim',
    symbol2D: 'console'
  },
  'kitchen-counter-sink': {
    id: 'kitchen-counter-sink',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}kitchen-counter-sink`,
    itemType: 1,
    widthCm: 176,
    heightCm: 112,
    depthCm: 62.6,
    labelPt: 'Bancada com Pia',
    symbol2D: 'kitchen-sink'
  },
  'stove-4b': {
    id: 'stove-4b',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}stove-4b`,
    itemType: 1,
    widthCm: 60,
    heightCm: 90,
    depthCm: 63.7,
    labelPt: 'Fogão 4 Bocas',
    symbol2D: 'stove'
  },
  'fridge-duplex': {
    id: 'fridge-duplex',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}fridge-duplex`,
    itemType: 1,
    widthCm: 74,
    heightCm: 180,
    depthCm: 73.5,
    labelPt: 'Geladeira Duplex',
    symbol2D: 'fridge'
  },
  'shower-box': {
    id: 'shower-box',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}shower-box`,
    itemType: 1,
    widthCm: 126,
    heightCm: 202,
    depthCm: 88,
    labelPt: 'Box Chuveiro',
    symbol2D: 'shower'
  },
  'toilet-modern': {
    id: 'toilet-modern',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}toilet-modern`,
    itemType: 1,
    widthCm: 40,
    heightCm: 79,
    depthCm: 66,
    labelPt: 'Vaso Sanitário',
    symbol2D: 'toilet'
  },
  'bathroom-vanity': {
    id: 'bathroom-vanity',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}bathroom-vanity`,
    itemType: 1,
    widthCm: 60,
    heightCm: 92,
    depthCm: 46,
    labelPt: 'Gabinete Pia BWC',
    symbol2D: 'vanity'
  },
  'washing-machine': {
    id: 'washing-machine',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}washing-machine`,
    itemType: 1,
    widthCm: 60,
    heightCm: 86,
    depthCm: 62.3,
    labelPt: 'Máquina de Lavar',
    symbol2D: 'washer'
  },
  'laundry-tank': {
    id: 'laundry-tank',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}laundry-tank`,
    itemType: 1,
    widthCm: 56,
    heightCm: 98,
    depthCm: 50,
    labelPt: 'Tanque de Lavar',
    symbol2D: 'tank'
  },
  'plant-pot': {
    id: 'plant-pot',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}plant-pot`,
    itemType: 1,
    widthCm: 46,
    heightCm: 112,
    depthCm: 42,
    labelPt: 'Vaso com Planta',
    symbol2D: 'plant'
  },
  'bbq-grill': {
    id: 'bbq-grill',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}bbq-grill`,
    itemType: 1,
    widthCm: 80,
    heightCm: 230,
    depthCm: 60,
    labelPt: 'Churrasqueira',
    symbol2D: 'grill'
  },
  'floor-lamp': {
    id: 'floor-lamp',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}floor-lamp`,
    itemType: 1,
    widthCm: 42,
    heightCm: 165,
    depthCm: 42,
    labelPt: 'Luminária de Piso',
    symbol2D: 'round'
  },
  'dresser': {
    id: 'dresser',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}dresser`,
    itemType: 1,
    widthCm: 120,
    heightCm: 86,
    depthCm: 46,
    labelPt: 'Cômoda',
    symbol2D: 'console'
  },
  'bookshelf': {
    id: 'bookshelf',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}bookshelf`,
    itemType: 1,
    widthCm: 90,
    heightCm: 182,
    depthCm: 32,
    labelPt: 'Estante',
    symbol2D: 'console'
  },
  'side-table': {
    id: 'side-table',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}side-table`,
    itemType: 1,
    widthCm: 46,
    heightCm: 56,
    depthCm: 46,
    labelPt: 'Mesa Lateral',
    symbol2D: 'round'
  },
  'round-table': {
    id: 'round-table',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}round-table`,
    itemType: 1,
    widthCm: 100,
    heightCm: 75,
    depthCm: 100,
    labelPt: 'Mesa Redonda',
    symbol2D: 'round'
  },
  'pouf': {
    id: 'pouf',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}pouf`,
    itemType: 1,
    widthCm: 56,
    heightCm: 42,
    depthCm: 56,
    labelPt: 'Puff',
    symbol2D: 'round'
  },
  'sofa-2s': {
    id: 'sofa-2s',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}sofa-2s`,
    itemType: 1,
    widthCm: 160,
    heightCm: 82,
    depthCm: 88,
    labelPt: 'Sofá 2 Lugares',
    symbol2D: 'sofa'
  },
  'sofa-l': {
    id: 'sofa-l',
    modelUrl: `${PROCEDURAL_FURNITURE_PREFIX}sofa-l`,
    itemType: 1,
    widthCm: 250,
    heightCm: 82,
    depthCm: 170,
    labelPt: 'Sofá em L',
    symbol2D: 'corner-sofa'
  }
}

export function isProceduralFurnitureUrl(url?: string): boolean {
  return typeof url === 'string' && url.startsWith(PROCEDURAL_FURNITURE_PREFIX)
}

export function parseProceduralFurnitureId(url?: string): ProceduralFurnitureId | null {
  if (!isProceduralFurnitureUrl(url)) return null
  const id = url!.slice(PROCEDURAL_FURNITURE_PREFIX.length).trim()
  if (id in PROCEDURAL_FURNITURE_CATALOG) {
    return id as ProceduralFurnitureId
  }
  return null
}

export function getFurnitureDefinition(urlOrId?: string): ProceduralFurnitureDef | null {
  if (!urlOrId) return null
  if (urlOrId in PROCEDURAL_FURNITURE_CATALOG) {
    return PROCEDURAL_FURNITURE_CATALOG[urlOrId as ProceduralFurnitureId]
  }
  const parsed = parseProceduralFurnitureId(urlOrId)
  return parsed ? PROCEDURAL_FURNITURE_CATALOG[parsed] : null
}

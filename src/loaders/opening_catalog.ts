export const PROCEDURAL_OPENING_PREFIX = 'procedural://opening/'

export type ProceduralOpeningId =
  | 'storefront-entry'
  | 'glass-double-door'
  | 'storefront-vitrine'
  | 'sliding-glass-door'
  | 'sliding-glass-door-4p'
  | 'balcony-glazing'
  | 'interior-sliding-door'
  | 'glass-partition'
  | 'wood-entry-door'
  | 'wood-interior-door'
  | 'sliding-window'
  | 'awning-window'

export type OpeningSymbolKind =
  | 'door-swing'
  | 'door-double-glass'
  | 'storefront-entry'
  | 'door-sliding-glass'
  | 'door-sliding-glass-4p'
  | 'door-sliding-interior'
  | 'window-sliding'
  | 'window-vitrine'
  | 'window-balcony'
  | 'window-awning'
  | 'window-partition'

export interface ProceduralOpeningDef {
  id: ProceduralOpeningId
  modelUrl: string
  itemType: 3 | 7
  widthCm: number
  heightCm: number
  depthCm: number
  defaultSillCm: number
  symbolKind: OpeningSymbolKind
  labelPt: string
  catalogKey?: string
}

export const PROCEDURAL_OPENING_CATALOG: Record<ProceduralOpeningId, ProceduralOpeningDef> = {
  'storefront-entry': {
    id: 'storefront-entry',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}storefront-entry`,
    itemType: 7,
    widthCm: 420,
    heightCm: 220,
    depthCm: 14,
    defaultSillCm: 0.05,
    symbolKind: 'storefront-entry',
    labelPt: 'Fachada Comercial (Porta Dupla + Vitrines)',
    catalogKey: 'storefrontEntry'
  },
  'glass-double-door': {
    id: 'glass-double-door',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}glass-double-door`,
    itemType: 7,
    widthCm: 172,
    heightCm: 215,
    depthCm: 14,
    defaultSillCm: 0.05,
    symbolKind: 'door-double-glass',
    labelPt: 'Porta Dupla de Vidro',
    catalogKey: 'glassDoubleDoor'
  },
  'storefront-vitrine': {
    id: 'storefront-vitrine',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}storefront-vitrine`,
    itemType: 3,
    widthCm: 180,
    heightCm: 185,
    depthCm: 13,
    defaultSillCm: 35,
    symbolKind: 'window-vitrine',
    labelPt: 'Vitrine Comercial de Vidro',
    catalogKey: 'storefrontVitrine'
  },
  'sliding-glass-door': {
    id: 'sliding-glass-door',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}sliding-glass-door`,
    itemType: 7,
    widthCm: 180,
    heightCm: 210,
    depthCm: 13,
    defaultSillCm: 0.05,
    symbolKind: 'door-sliding-glass',
    labelPt: 'Porta de Correr de Vidro (2 Folhas)',
    catalogKey: 'slidingGlassDoor'
  },
  'sliding-glass-door-4p': {
    id: 'sliding-glass-door-4p',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}sliding-glass-door-4p`,
    itemType: 7,
    widthCm: 460,
    heightCm: 215,
    depthCm: 13,
    defaultSillCm: 0.05,
    symbolKind: 'door-sliding-glass-4p',
    labelPt: 'Esquadria Panorâmica de Correr (4 Folhas)',
    catalogKey: 'slidingGlassDoor4p'
  },
  'balcony-glazing': {
    id: 'balcony-glazing',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}balcony-glazing`,
    itemType: 3,
    widthCm: 420,
    heightCm: 145,
    depthCm: 13,
    defaultSillCm: 75,
    symbolKind: 'window-balcony',
    labelPt: 'Envidraçamento Panorâmico de Varanda',
    catalogKey: 'balconyGlazing'
  },
  'interior-sliding-door': {
    id: 'interior-sliding-door',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}interior-sliding-door`,
    itemType: 7,
    widthCm: 96,
    heightCm: 210,
    depthCm: 13,
    defaultSillCm: 0.05,
    symbolKind: 'door-sliding-interior',
    labelPt: 'Porta de Correr Interna',
    catalogKey: 'interiorSlidingDoor'
  },
  'glass-partition': {
    id: 'glass-partition',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}glass-partition`,
    itemType: 3,
    widthCm: 130,
    heightCm: 210,
    depthCm: 12,
    defaultSillCm: 2,
    symbolKind: 'window-partition',
    labelPt: 'Divisória / Passagem em Vidro',
    catalogKey: 'glassPartition'
  },
  'wood-entry-door': {
    id: 'wood-entry-door',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}wood-entry-door`,
    itemType: 7,
    widthCm: 92,
    heightCm: 212,
    depthCm: 13.5,
    defaultSillCm: 0.05,
    symbolKind: 'door-swing',
    labelPt: 'Porta de Entrada em Madeira',
    catalogKey: 'woodEntryDoor'
  },
  'wood-interior-door': {
    id: 'wood-interior-door',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}wood-interior-door`,
    itemType: 7,
    widthCm: 80,
    heightCm: 210,
    depthCm: 12.5,
    defaultSillCm: 0.05,
    symbolKind: 'door-swing',
    labelPt: 'Porta Interna Contemporânea',
    catalogKey: 'woodInteriorDoor'
  },
  'sliding-window': {
    id: 'sliding-window',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}sliding-window`,
    itemType: 3,
    widthCm: 150,
    heightCm: 120,
    depthCm: 13,
    defaultSillCm: 95,
    symbolKind: 'window-sliding',
    labelPt: 'Janela de Correr Alumínio',
    catalogKey: 'slidingWindow'
  },
  'awning-window': {
    id: 'awning-window',
    modelUrl: `${PROCEDURAL_OPENING_PREFIX}awning-window`,
    itemType: 3,
    widthCm: 70,
    heightCm: 65,
    depthCm: 13,
    defaultSillCm: 150,
    symbolKind: 'window-awning',
    labelPt: 'Janela Maxim-Ar (Vidro Jateado)',
    catalogKey: 'awningWindow'
  }
}

export function isProceduralOpeningUrl(url?: string): boolean {
  return typeof url === 'string' && url.startsWith(PROCEDURAL_OPENING_PREFIX)
}

export function parseProceduralOpeningId(url?: string): ProceduralOpeningId | null {
  if (!isProceduralOpeningUrl(url)) return null
  const id = url!.slice(PROCEDURAL_OPENING_PREFIX.length).trim()
  if (id in PROCEDURAL_OPENING_CATALOG) {
    return id as ProceduralOpeningId
  }
  return null
}

export function getOpeningDefinition(urlOrId?: string): ProceduralOpeningDef | null {
  if (!urlOrId) return null
  if (urlOrId in PROCEDURAL_OPENING_CATALOG) {
    return PROCEDURAL_OPENING_CATALOG[urlOrId as ProceduralOpeningId]
  }
  const parsed = parseProceduralOpeningId(urlOrId)
  return parsed ? PROCEDURAL_OPENING_CATALOG[parsed] : null
}

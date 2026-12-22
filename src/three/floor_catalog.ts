import type { HumanizedRoomZone } from '../floorplanner/humanized_style'

export type FloorCategory = 'madeira' | 'porcelanato' | 'cimento' | 'pedra' | 'externo'

export interface FloorTextureOption {
  id: string
  /** Translation key inside BluePrint.textureSelector.floors */
  i18nKey: string
  /** Default pt-BR name (used as fallback & alt) */
  name: string
  /** Short architectural subtitle */
  subtitlePt: string
  /** Local seamless tileable texture URL under /images/floors/ */
  url: string
  /** Thumbnail URL (same local asset for instant parity) */
  thumbnail: string
  stretch: boolean
  /** World scale in cm per texture repeat in Three.js */
  scale: number
  /** Visual swatch color for 2D humanized legend / fallback */
  swatchHex: string
  category: FloorCategory
  /** Room zones this finish suits; the picker lists those first */
  recommendedZones: HumanizedRoomZone[]
  /** Whether this finish has slip-resistant / wet-area suitability */
  wetAreaSafe: boolean
}

/**
 * Curated architectural floor catalog designed for Brazilian residential,
 * commercial, wet-area, and balcony projects. All textures are local seamless
 * PNG assets generated in public/images/floors/ so 3D and thumbnails always load.
 */
export const ARCHITECTURAL_FLOOR_TEXTURES: FloorTextureOption[] = [
  {
    id: 'carvalho-natural',
    i18nKey: 'carvalhoNatural',
    name: 'Carvalho Natural',
    subtitlePt: 'Réguas de madeira clara acetinada',
    url: '/images/floors/carvalho-natural.png',
    thumbnail: '/images/floors/carvalho-natural.png',
    stretch: false,
    scale: 240,
    swatchHex: '#c8ab8a',
    category: 'madeira',
    recommendedZones: ['living', 'dining', 'bedroom', 'office', 'circulation', 'default'],
    wetAreaSafe: false
  },
  {
    id: 'nogueira-espinha',
    i18nKey: 'nogueiraEspinha',
    name: 'Espinha de Peixe Nogueira',
    subtitlePt: 'Parquet clássico em desenho chevron',
    url: '/images/floors/nogueira-espinha.png',
    thumbnail: '/images/floors/nogueira-espinha.png',
    stretch: false,
    scale: 220,
    swatchHex: '#8d6443',
    category: 'madeira',
    recommendedZones: ['living', 'dining', 'office'],
    wetAreaSafe: false
  },
  {
    id: 'porcelanato-calacata',
    i18nKey: 'porcelanatoCalacata',
    name: 'Porcelanato Calacata',
    subtitlePt: 'Marmorizado claro com veios cinza',
    url: '/images/floors/porcelanato-calacata.png',
    thumbnail: '/images/floors/porcelanato-calacata.png',
    stretch: false,
    scale: 200,
    swatchHex: '#e7e9ec',
    category: 'porcelanato',
    recommendedZones: ['kitchen', 'bathroom', 'laundry', 'living'],
    wetAreaSafe: true
  },
  {
    id: 'granilite-claro',
    i18nKey: 'graniliteClaro',
    name: 'Porcelanato Granilite Claro',
    subtitlePt: 'Retificado claro com microfragmentos minerais',
    url: '/images/floors/granilite-claro.png',
    thumbnail: '/images/floors/granilite-claro.png',
    stretch: false,
    scale: 180,
    swatchHex: '#dfe0dd',
    category: 'porcelanato',
    recommendedZones: ['living', 'kitchen', 'bathroom', 'dining', 'circulation', 'bedroom', 'office', 'default'],
    wetAreaSafe: true
  },
  {
    id: 'cimento-queimado',
    i18nKey: 'cimentoQueimado',
    name: 'Cimento Queimado',
    subtitlePt: 'Microcimento mineral cinza contemporâneo',
    url: '/images/floors/cimento-queimado.png',
    thumbnail: '/images/floors/cimento-queimado.png',
    stretch: false,
    scale: 240,
    swatchHex: '#b4b6b8',
    category: 'cimento',
    recommendedZones: ['living', 'office', 'kitchen', 'circulation'],
    wetAreaSafe: true
  },
  {
    id: 'travertino-romano',
    i18nKey: 'travertinoRomano',
    name: 'Travertino Romano',
    subtitlePt: 'Porcelanato bege acetinado em placas',
    url: '/images/floors/travertino-romano.png',
    thumbnail: '/images/floors/travertino-romano.png',
    stretch: false,
    scale: 210,
    swatchHex: '#d5c7b2',
    category: 'pedra',
    recommendedZones: ['bathroom', 'living', 'dining', 'circulation'],
    wetAreaSafe: true
  },
  {
    id: 'ladrilho-hidraulico',
    i18nKey: 'ladrilhoHidraulico',
    name: 'Ladrilho Hidráulico',
    subtitlePt: 'Estampa geométrica artesanal azul e areia',
    url: '/images/floors/ladrilho-hidraulico.png',
    thumbnail: '/images/floors/ladrilho-hidraulico.png',
    stretch: false,
    scale: 120,
    swatchHex: '#b6c2cb',
    category: 'porcelanato',
    recommendedZones: ['kitchen', 'laundry', 'balcony', 'bathroom'],
    wetAreaSafe: true
  },
  {
    id: 'deck-ipe',
    i18nKey: 'deckIpe',
    name: 'Deck Ipê Externo',
    subtitlePt: 'Ripado de madeira tropical natural',
    url: '/images/floors/deck-ipe.png',
    thumbnail: '/images/floors/deck-ipe.png',
    stretch: false,
    scale: 180,
    swatchHex: '#8d5b34',
    category: 'externo',
    recommendedZones: ['balcony'],
    wetAreaSafe: true
  },
  {
    id: 'basalto-cinza',
    i18nKey: 'basaltoCinza',
    name: 'Pedra Basalto Cinza',
    subtitlePt: 'Lajota antiderrapante de tom mineral',
    url: '/images/floors/basalto-cinza.png',
    thumbnail: '/images/floors/basalto-cinza.png',
    stretch: false,
    scale: 190,
    swatchHex: '#7d8186',
    category: 'externo',
    recommendedZones: ['balcony', 'laundry'],
    wetAreaSafe: true
  },
  {
    id: 'laminado-freijo',
    i18nKey: 'laminadoFreijo',
    name: 'Madeira Freijó',
    subtitlePt: 'Tonalidade mel quente brasileira',
    url: '/images/floors/laminado-freijo.png',
    thumbnail: '/images/floors/laminado-freijo.png',
    stretch: false,
    scale: 240,
    swatchHex: '#b88856',
    category: 'madeira',
    recommendedZones: ['bedroom', 'living', 'office', 'dining'],
    wetAreaSafe: false
  }
]

/** Find a floor texture option by its texture URL */
export function findFloorTextureByUrl(url?: string): FloorTextureOption | undefined {
  if (!url) return undefined
  return ARCHITECTURAL_FLOOR_TEXTURES.find((t) => t.url === url || t.thumbnail === url)
}

/** Determine whether a floor finish is recommended for the given room zone */
export function isFloorRecommendedForZone(
  floor: FloorTextureOption,
  zone: HumanizedRoomZone
): boolean {
  return floor.recommendedZones.includes(zone)
}

/**
 * Sort floors so recommendations for the active room zone appear first,
 * keeping catalog order stable within each group.
 */
export function sortFloorsForZone(
  zone: HumanizedRoomZone,
  floors: FloorTextureOption[] = ARCHITECTURAL_FLOOR_TEXTURES
): FloorTextureOption[] {
  const recommended = floors.filter((f) => isFloorRecommendedForZone(f, zone))
  const others = floors.filter((f) => !isFloorRecommendedForZone(f, zone))
  return [...recommended, ...others]
}

/** Short pt-BR zone display names for the floor selector header */
export const FLOOR_ZONE_LABELS_PT: Record<HumanizedRoomZone, string> = {
  living: 'Sala de Estar',
  dining: 'Sala de Jantar',
  bedroom: 'Quarto / Suíte',
  kitchen: 'Cozinha',
  bathroom: 'Banheiro',
  laundry: 'Área de Serviço',
  balcony: 'Varanda / Externa',
  circulation: 'Circulação',
  office: 'Escritório',
  default: 'Ambiente'
}

/** Short category labels for compact filter buttons inside TextureSelector */
export const FLOOR_CATEGORY_LABELS_PT: Record<FloorCategory | 'all', string> = {
  all: 'Todos',
  madeira: 'Madeira',
  porcelanato: 'Porcelanato',
  cimento: 'Cimento',
  pedra: 'Pedra',
  externo: 'Externo'
}

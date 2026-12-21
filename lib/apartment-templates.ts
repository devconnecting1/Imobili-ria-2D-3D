import type { Blueprint3DTemplate } from '@blueprint3d/indexdb/blueprint-template'
import { RoomType } from '@blueprint3d/types/room_types'
import {
  PROCEDURAL_OPENING_CATALOG,
  type ProceduralOpeningId
} from '../src/loaders/opening_catalog'
import {
  PROCEDURAL_FURNITURE_CATALOG,
  type ProceduralFurnitureId
} from '../src/loaders/furniture_catalog'

export interface TemplateRoomSummary {
  name: string
  area: string
}

export type TemplateCategory = 'residencia' | 'casa' | 'apartamento' | 'comercio' | 'kitnet'

export interface RoomLabelSpec {
  name: string
  x: number
  y: number
}

export interface ApartmentTemplate {
  id: string
  category: TemplateCategory
  categoryLabel: string
  title: string
  subtitle: string
  image: string
  imageAlt: string
  totalArea: string
  specsSummary: string
  bedrooms: number
  bathrooms: number
  hasBalcony: boolean
  roomType: RoomType
  idealFor: string
  rooms: TemplateRoomSummary[]
  roomLabels: RoomLabelSpec[]
  recommendations: string[]
  data: Blueprint3DTemplate
}

const DEFAULT_WALL_TEXTURE = {
  url: 'https://cdn-images.lumenfeng.com/models-cover/wallmap.png',
  stretch: true,
  scale: 0
}

type CornerMap = Record<string, { x: number; y: number }>

type DoorSwingSpec = 'start-left' | 'start-right' | 'end-left' | 'end-right'

interface OpeningSpec {
  openingId: ProceduralOpeningId
  corner1: string
  corner2: string
  /** Fractional position (0..1) along corner1 -> corner2 */
  t: number
  /** Target opening width in cm (defaults to catalog native width) */
  widthCm?: number
  /** Target opening height in cm (defaults to catalog native height) */
  heightCm?: number
  /** Window sill height in cm from floor (defaults to catalog defaultSillCm) */
  sillCm?: number
  /** Optional 2D door swing / slide side relative to corner1 -> corner2 */
  swing?: DoorSwingSpec
  /** Human-readable Portuguese label */
  name: string
}

interface FurnitureSpec {
  furnitureId: ProceduralFurnitureId
  /** Center X in cm */
  x: number
  /** Center Z in cm (mapped from 2D Y) */
  z: number
  /** Y rotation in radians (0 faces +Z South, Math.PI/2 faces +X East, Math.PI faces -Z North, -Math.PI/2 faces -X West) */
  rotation: number
  /** Human-readable Portuguese label */
  name: string
}

function createOpeningItem(corners: CornerMap, spec: OpeningSpec) {
  const c1 = corners[spec.corner1]
  const c2 = corners[spec.corner2]
  if (!c1 || !c2) {
    throw new Error(`Invalid opening wall corners: ${spec.corner1} -> ${spec.corner2}`)
  }

  const def = PROCEDURAL_OPENING_CATALOG[spec.openingId]
  const dx = c2.x - c1.x
  const dy = c2.y - c1.y
  const len = Math.hypot(dx, dy)
  if (len <= 0) {
    throw new Error(`Zero-length opening wall: ${spec.corner1} -> ${spec.corner2}`)
  }

  const xpos = Number((c1.x + dx * spec.t).toFixed(2))
  const zpos = Number((c1.y + dy * spec.t).toFixed(2))
  // Match WallItem normal convention: normal = (-dy, dx)
  const rotation = Number(Math.atan2(-dy / len, dx / len).toFixed(6))

  const widthCm = spec.widthCm ?? def.widthCm
  const heightCm = spec.heightCm ?? def.heightCm
  const scaleX = Number((widthCm / def.widthCm).toFixed(4))
  const scaleY = Number((heightCm / def.heightCm).toFixed(4))

  if (def.itemType === 7) {
    const ypos = Number((heightCm / 2 + 0.05).toFixed(2))
    const swingTag = spec.swing ?? 'start-left'

    return {
      item_name: spec.name,
      item_type: 7,
      model_url: def.modelUrl,
      xpos,
      ypos,
      zpos,
      rotation,
      scale_x: scaleX,
      scale_y: scaleY,
      scale_z: 1,
      fixed: false,
      resizable: true,
      description: `${spec.name} [swing:${swingTag}]`
    }
  }

  const sillCm = spec.sillCm ?? def.defaultSillCm
  const ypos = Number((sillCm + heightCm / 2).toFixed(2))

  return {
    item_name: spec.name,
    item_type: 3,
    model_url: def.modelUrl,
    xpos,
    ypos,
    zpos,
    rotation,
    scale_x: scaleX,
    scale_y: scaleY,
    scale_z: 1,
    fixed: false,
    resizable: true,
    description: spec.name
  }
}

function createFurnitureItem(spec: FurnitureSpec) {
  const def = PROCEDURAL_FURNITURE_CATALOG[spec.furnitureId]
  return {
    item_name: spec.name,
    item_type: def.itemType,
    model_url: def.modelUrl,
    xpos: spec.x,
    ypos: Number((def.heightCm / 2).toFixed(2)),
    zpos: spec.z,
    rotation: Number(spec.rotation.toFixed(6)),
    scale_x: 1,
    scale_y: 1,
    scale_z: 1,
    fixed: false,
    resizable: true,
    description: spec.name
  }
}

type FloorTextureEntry = { url: string; scale: number }

function roomTextureKey(cornerIds: string[]): string {
  return [...cornerIds].sort().join()
}

function buildFloorplanLayout(
  corners: CornerMap,
  edges: Array<[string, string]>,
  openings: OpeningSpec[] = [],
  furniture: FurnitureSpec[] = [],
  roomLabels: RoomLabelSpec[] = [],
  newFloorTextures: Record<string, FloorTextureEntry> = {}
): Blueprint3DTemplate {
  return {
    floorplan: {
      corners,
      walls: edges.map(([corner1, corner2]) => ({
        corner1,
        corner2,
        frontTexture: { ...DEFAULT_WALL_TEXTURE },
        backTexture: { ...DEFAULT_WALL_TEXTURE }
      })),
      wallTextures: [],
      floorTextures: {},
      newFloorTextures,
      ...(roomLabels.length > 0 ? { roomLabels } : {})
    } as Blueprint3DTemplate['floorplan'],
    items: [
      ...openings.map((spec) => createOpeningItem(corners, spec)),
      ...furniture.map((spec) => createFurnitureItem(spec))
    ]
  }
}

const RESIDENCIA_ROOM_LABELS: RoomLabelSpec[] = [
  { name: 'Suíte', x: 190, y: 150 },
  { name: 'BWC Suíte', x: 120, y: 370 },
  { name: 'BWC Social', x: 120, y: 510 },
  { name: 'CIRC.', x: 310, y: 440 },
  { name: 'Dormitório', x: 190, y: 730 },
  { name: 'Sala', x: 560, y: 78 },
  { name: 'Cozinha/Copa', x: 550, y: 660 },
  { name: 'Serviços', x: 820, y: 580 }
]

const GRANILITE_CLARO_TEXTURE: FloorTextureEntry = {
  url: '/images/floors/granilite-claro.png',
  scale: 180
}

const BASALTO_CINZA_TEXTURE: FloorTextureEntry = {
  url: '/images/floors/basalto-cinza.png',
  scale: 190
}

const RESIDENCIA_FLOOR_TEXTURES: Record<string, FloorTextureEntry> = {
  [roomTextureKey(['p_0_0', 'p_380_0', 'p_380_300', 'p_240_300', 'p_0_300'])]: GRANILITE_CLARO_TEXTURE,
  [roomTextureKey(['p_0_300', 'p_240_300', 'p_240_440', 'p_0_440'])]: GRANILITE_CLARO_TEXTURE,
  [roomTextureKey(['p_0_440', 'p_240_440', 'p_240_580', 'p_0_580'])]: GRANILITE_CLARO_TEXTURE,
  [roomTextureKey(['p_240_300', 'p_380_300', 'p_380_440', 'p_380_580', 'p_240_580', 'p_240_440'])]: GRANILITE_CLARO_TEXTURE,
  [roomTextureKey(['p_0_580', 'p_240_580', 'p_380_580', 'p_380_880', 'p_0_880'])]: GRANILITE_CLARO_TEXTURE,
  [roomTextureKey(['p_380_0', 'p_920_0', 'p_920_440', 'p_720_440', 'p_380_440', 'p_380_300'])]: GRANILITE_CLARO_TEXTURE,
  [roomTextureKey(['p_380_440', 'p_720_440', 'p_720_720', 'p_720_880', 'p_380_880', 'p_380_580'])]: GRANILITE_CLARO_TEXTURE,
  [roomTextureKey(['p_720_440', 'p_920_440', 'p_920_720', 'p_720_720'])]: BASALTO_CINZA_TEXTURE
}

/**
 * Planta Residencial Completa (920 × 880 cm com recuo externo — 77,76 m²)
 * Ala íntima à esquerda: Suíte, BWC Suíte, BWC Social, CIRC. e Dormitório
 * Ala social e de serviço à direita: Sala, Cozinha/Copa e Serviços
 */
const RESIDENCIA_SUITE_DATA = buildFloorplanLayout(
  {
    p_0_0: { x: 0, y: 0 },
    p_380_0: { x: 380, y: 0 },
    p_920_0: { x: 920, y: 0 },
    p_0_300: { x: 0, y: 300 },
    p_240_300: { x: 240, y: 300 },
    p_380_300: { x: 380, y: 300 },
    p_0_440: { x: 0, y: 440 },
    p_240_440: { x: 240, y: 440 },
    p_380_440: { x: 380, y: 440 },
    p_720_440: { x: 720, y: 440 },
    p_920_440: { x: 920, y: 440 },
    p_0_580: { x: 0, y: 580 },
    p_240_580: { x: 240, y: 580 },
    p_380_580: { x: 380, y: 580 },
    p_720_720: { x: 720, y: 720 },
    p_920_720: { x: 920, y: 720 },
    p_0_880: { x: 0, y: 880 },
    p_380_880: { x: 380, y: 880 },
    p_720_880: { x: 720, y: 880 }
  },
  [
    // Outer north
    ['p_0_0', 'p_380_0'],
    ['p_380_0', 'p_920_0'],
    // Outer east (stepped at Serviços)
    ['p_920_0', 'p_920_440'],
    ['p_920_440', 'p_920_720'],
    ['p_920_720', 'p_720_720'],
    ['p_720_720', 'p_720_880'],
    // Outer south
    ['p_720_880', 'p_380_880'],
    ['p_380_880', 'p_0_880'],
    // Outer west
    ['p_0_880', 'p_0_580'],
    ['p_0_580', 'p_0_440'],
    ['p_0_440', 'p_0_300'],
    ['p_0_300', 'p_0_0'],
    // Central vertical spine separating intimate & social wings
    ['p_380_0', 'p_380_300'],
    ['p_380_300', 'p_380_440'],
    ['p_380_440', 'p_380_580'],
    ['p_380_580', 'p_380_880'],
    // BWCs & CIRC. dividers
    ['p_0_300', 'p_240_300'],
    ['p_240_300', 'p_380_300'],
    ['p_0_440', 'p_240_440'],
    ['p_0_580', 'p_240_580'],
    ['p_240_580', 'p_380_580'],
    ['p_240_300', 'p_240_440'],
    ['p_240_440', 'p_240_580'],
    // Sala / Cozinha-Copa / Serviços dividers
    ['p_380_440', 'p_720_440'],
    ['p_720_440', 'p_920_440'],
    ['p_720_440', 'p_720_720']
  ],
  [
    // Portas principais e internas
    { openingId: 'wood-entry-door', corner1: 'p_380_0', corner2: 'p_920_0', t: 0.2, widthCm: 94, heightCm: 214, swing: 'start-left', name: 'Porta de Entrada Principal' },
    { openingId: 'wood-interior-door', corner1: 'p_0_300', corner2: 'p_240_300', t: 0.72, widthCm: 72, swing: 'end-left', name: 'Porta BWC Suíte' },
    { openingId: 'wood-interior-door', corner1: 'p_240_300', corner2: 'p_380_300', t: 0.5, widthCm: 80, swing: 'end-right', name: 'Porta Suíte' },
    { openingId: 'interior-sliding-door', corner1: 'p_240_440', corner2: 'p_240_580', t: 0.5, widthCm: 76, swing: 'start-left', name: 'Porta de Correr BWC Social' },
    { openingId: 'wood-interior-door', corner1: 'p_240_580', corner2: 'p_380_580', t: 0.5, widthCm: 80, swing: 'end-left', name: 'Porta Dormitório' },
    { openingId: 'interior-sliding-door', corner1: 'p_380_300', corner2: 'p_380_440', t: 0.5, widthCm: 110, heightCm: 212, swing: 'start-right', name: 'Porta de Correr Circulação' },
    { openingId: 'sliding-glass-door', corner1: 'p_380_440', corner2: 'p_720_440', t: 0.5, widthCm: 220, heightCm: 212, name: 'Esquadria de Correr Sala / Cozinha' },
    { openingId: 'interior-sliding-door', corner1: 'p_720_440', corner2: 'p_720_720', t: 0.58, widthCm: 92, heightCm: 210, swing: 'start-right', name: 'Porta de Correr Serviços' },
    { openingId: 'wood-entry-door', corner1: 'p_920_720', corner2: 'p_720_720', t: 0.5, widthCm: 82, heightCm: 212, swing: 'start-left', name: 'Porta Externa Serviços' },
    // Janelas de iluminação e ventilação cruzada
    { openingId: 'sliding-window', corner1: 'p_0_0', corner2: 'p_380_0', t: 0.5, widthCm: 160, heightCm: 125, sillCm: 95, name: 'Janela Suíte' },
    { openingId: 'awning-window', corner1: 'p_0_440', corner2: 'p_0_300', t: 0.5, widthCm: 70, heightCm: 65, sillCm: 150, name: 'Janela Maxim-Ar BWC Suíte' },
    { openingId: 'awning-window', corner1: 'p_0_580', corner2: 'p_0_440', t: 0.5, widthCm: 70, heightCm: 65, sillCm: 150, name: 'Janela Maxim-Ar BWC Social' },
    { openingId: 'sliding-window', corner1: 'p_380_880', corner2: 'p_0_880', t: 0.5, widthCm: 155, heightCm: 125, sillCm: 95, name: 'Janela Dormitório' },
    { openingId: 'sliding-window', corner1: 'p_720_880', corner2: 'p_380_880', t: 0.5, widthCm: 160, heightCm: 115, sillCm: 105, name: 'Janela Cozinha/Copa' },
    { openingId: 'sliding-window', corner1: 'p_380_0', corner2: 'p_920_0', t: 0.68, widthCm: 220, heightCm: 135, sillCm: 85, name: 'Janela Ampla Sala' },
    { openingId: 'sliding-window', corner1: 'p_920_0', corner2: 'p_920_440', t: 0.45, widthCm: 180, heightCm: 125, sillCm: 95, name: 'Janela Lateral Sala' },
    { openingId: 'awning-window', corner1: 'p_920_440', corner2: 'p_920_720', t: 0.5, widthCm: 90, heightCm: 90, sillCm: 120, name: 'Janela Serviços' }
  ],
  [
    // Suíte (11,40 m²)
    { furnitureId: 'bed-queen', x: 109, z: 140, rotation: Math.PI / 2, name: 'Cama Queen' },
    { furnitureId: 'nightstand', x: 28, z: 32, rotation: Math.PI / 2, name: 'Criado-mudo Norte' },
    { furnitureId: 'nightstand', x: 28, z: 248, rotation: Math.PI / 2, name: 'Criado-mudo Sul' },
    { furnitureId: 'wardrobe-3p', x: 344, z: 128, rotation: -Math.PI / 2, name: 'Guarda-roupa Suíte' },
    { furnitureId: 'plant-pot', x: 292, z: 30, rotation: 0, name: 'Planta Suíte' },
    // BWC Suíte (3,36 m²)
    { furnitureId: 'shower-box', x: 51, z: 370, rotation: Math.PI / 2, name: 'Box BWC Suíte' },
    { furnitureId: 'toilet-modern', x: 132, z: 402, rotation: Math.PI, name: 'Vaso BWC Suíte' },
    { furnitureId: 'bathroom-vanity', x: 198, z: 411, rotation: Math.PI, name: 'Gabinete Pia BWC Suíte' },
    // BWC Social (3,36 m²)
    { furnitureId: 'shower-box', x: 51, z: 510, rotation: Math.PI / 2, name: 'Box BWC Social' },
    { furnitureId: 'toilet-modern', x: 132, z: 478, rotation: 0, name: 'Vaso BWC Social' },
    { furnitureId: 'bathroom-vanity', x: 162, z: 551, rotation: Math.PI, name: 'Gabinete Pia BWC Social' },
    // CIRC. (3,92 m²)
    { furnitureId: 'slim-console', x: 260, z: 374, rotation: Math.PI / 2, name: 'Aparador Circulação' },
    // Dormitório (11,40 m²)
    { furnitureId: 'bed-single', x: 105, z: 656, rotation: Math.PI / 2, name: 'Cama Dormitório' },
    { furnitureId: 'nightstand', x: 28, z: 738, rotation: Math.PI / 2, name: 'Criado-mudo Dormitório' },
    { furnitureId: 'wardrobe-2p', x: 345, z: 738, rotation: -Math.PI / 2, name: 'Guarda-roupa Dormitório' },
    { furnitureId: 'desk-office', x: 160, z: 847, rotation: Math.PI, name: 'Mesa de Estudo' },
    { furnitureId: 'chair-modern', x: 160, z: 794, rotation: 0, name: 'Cadeira Estudo' },
    // Sala (23,76 m²)
    { furnitureId: 'tv-console', x: 409, z: 208, rotation: Math.PI / 2, name: 'Rack com TV' },
    { furnitureId: 'area-rug', x: 610, z: 205, rotation: Math.PI / 2, name: 'Tapete Sala' },
    { furnitureId: 'coffee-table', x: 580, z: 205, rotation: Math.PI / 2, name: 'Mesa de Centro' },
    { furnitureId: 'sofa-3s', x: 720, z: 205, rotation: -Math.PI / 2, name: 'Sofá 3 Lugares' },
    { furnitureId: 'armchair', x: 835, z: 360, rotation: -Math.PI * 0.75, name: 'Poltrona Sala' },
    { furnitureId: 'plant-pot', x: 878, z: 42, rotation: 0, name: 'Planta Sala' },
    // Cozinha/Copa (14,96 m²)
    { furnitureId: 'stove-4b', x: 418, z: 514, rotation: Math.PI / 2, name: 'Fogão 4 Bocas' },
    { furnitureId: 'kitchen-counter-sink', x: 418, z: 638, rotation: Math.PI / 2, name: 'Bancada com Pia' },
    { furnitureId: 'fridge-duplex', x: 424, z: 770, rotation: Math.PI / 2, name: 'Geladeira Duplex' },
    { furnitureId: 'dining-table', x: 595, z: 748, rotation: Math.PI / 2, name: 'Mesa de Copa' },
    { furnitureId: 'chair-modern', x: 528, z: 716, rotation: Math.PI / 2, name: 'Cadeira Copa 1' },
    { furnitureId: 'chair-modern', x: 528, z: 780, rotation: Math.PI / 2, name: 'Cadeira Copa 2' },
    { furnitureId: 'chair-modern', x: 662, z: 716, rotation: -Math.PI / 2, name: 'Cadeira Copa 3' },
    { furnitureId: 'chair-modern', x: 662, z: 780, rotation: -Math.PI / 2, name: 'Cadeira Copa 4' },
    // Serviços (5,60 m²)
    { furnitureId: 'washing-machine', x: 762, z: 478, rotation: 0, name: 'Máquina de Lavar' },
    { furnitureId: 'laundry-tank', x: 842, z: 472, rotation: 0, name: 'Tanque de Lavar' }
  ],
  RESIDENCIA_ROOM_LABELS,
  RESIDENCIA_FLOOR_TEXTURES
)

export const APARTMENT_TEMPLATES: ApartmentTemplate[] = [
  {
    id: 'residencia-suite-78',
    category: 'residencia',
    categoryLabel: 'Residencial',
    title: 'Residência 2Q com Suíte',
    subtitle: 'Planta completa e mobiliada com alas separadas, 2 BWCs e copa integrada',
    image: '/images/templates/residencia-suite.jpg',
    imageAlt:
      'Planta baixa mobiliada com Suíte, BWC Suíte, BWC Social, CIRC., Dormitório, Sala, Cozinha/Copa e Serviços',
    totalArea: '77,76 m²',
    specsSummary: 'Residencial · 77,76 m² · Suíte + Dormitório · 2 BWC',
    bedrooms: 2,
    bathrooms: 2,
    hasBalcony: false,
    roomType: RoomType.LIVING_ROOM,
    idealFor: 'Casais ou pequenas famílias que buscam layout otimizado, privacidade íntima e mobiliário bem dimensionado',
    rooms: [
      { name: 'Sala', area: '23,76 m²' },
      { name: 'Cozinha/Copa', area: '14,96 m²' },
      { name: 'Suíte', area: '11,40 m²' },
      { name: 'Dormitório', area: '11,40 m²' },
      { name: 'Serviços', area: '5,60 m²' },
      { name: 'CIRC.', area: '3,92 m²' },
      { name: 'BWC Suíte', area: '3,36 m²' },
      { name: 'BWC Social', area: '3,36 m²' }
    ],
    roomLabels: RESIDENCIA_ROOM_LABELS,
    recommendations: [
      'A CIRC. central (1,40 m de largura) isola Suíte, Dormitório e BWC Social da Sala com porta de correr para maior conforto acústico.',
      'Os 2 BWCs compartilham a mesma parede hidráulica, reduzindo custos de instalação e facilitando manutenção.',
      'Na Sala (23,76 m²), o sofá foi afastado da janela leste e posicionado a 2,48 m do rack com TV para circulação livre até a Cozinha/Copa.',
      'A Cozinha/Copa reúne o triângulo funcional (fogão, pia e geladeira) na parede oeste e mesa de copa próxima à janela sul, com porta de correr para Serviços.',
      'O Porcelanato Granilite Claro unifica Sala, Cozinha/Copa, CIRC., quartos e BWCs para ampliar visualmente a planta, enquanto a Pedra Basalto Cinza antiderrapante protege a área de Serviços (use Carvalho Natural ou Madeira Freijó nos quartos se preferir mais aconchego térmico).'
    ],
    data: RESIDENCIA_SUITE_DATA
  }
]

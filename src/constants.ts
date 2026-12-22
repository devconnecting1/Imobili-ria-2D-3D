import { PROCEDURAL_FURNITURE_CATALOG, type ProceduralFurnitureId } from './loaders/furniture_catalog'
import { PROCEDURAL_OPENING_CATALOG, type ProceduralOpeningId } from './loaders/opening_catalog'
import { ARCHITECTURAL_FLOOR_TEXTURES } from './three/floor_catalog'

// Item categories
export type ItemCategory =
  | 'bed'
  | 'drawer'
  | 'wardrobe'
  | 'light'
  | 'storage'
  | 'table'
  | 'chair'
  | 'sofa'
  | 'armchair'
  | 'stool'
  | 'door'
  | 'window'
  | 'kitchen'
  | 'bathroom'
  | 'decor'

export interface Item {
  key: string
  name: string
  /** Empty when the picture is drawn in the browser from the model */
  image: string
  model: string
  type: string
  category: ItemCategory
  description?: string
}

// The project's own models, in the order the list shows them
const OWN_FURNITURE: Record<ProceduralFurnitureId, ItemCategory> = {
  'bed-queen': 'bed',
  'bed-single': 'bed',
  nightstand: 'drawer',
  dresser: 'drawer',
  'wardrobe-3p': 'wardrobe',
  'wardrobe-2p': 'wardrobe',
  'floor-lamp': 'light',
  'tv-console': 'storage',
  'slim-console': 'storage',
  bookshelf: 'storage',
  'dining-table': 'table',
  'round-table': 'table',
  'coffee-table': 'table',
  'side-table': 'table',
  'desk-office': 'table',
  'chair-modern': 'chair',
  'sofa-3s': 'sofa',
  'sofa-2s': 'sofa',
  'sofa-l': 'sofa',
  armchair: 'armchair',
  pouf: 'stool',
  'kitchen-counter-sink': 'kitchen',
  'stove-4b': 'kitchen',
  'fridge-duplex': 'kitchen',
  'bbq-grill': 'kitchen',
  'washing-machine': 'kitchen',
  'laundry-tank': 'kitchen',
  'toilet-modern': 'bathroom',
  'bathroom-vanity': 'bathroom',
  'shower-box': 'bathroom',
  'area-rug': 'decor',
  'plant-pot': 'decor'
}

// openings that have no cover image file
const OWN_OPENINGS: ProceduralOpeningId[] = [
  'wood-interior-door',
  'sliding-glass-door-4p',
  'glass-partition'
]

/** 'bed-queen' -> 'own.bedQueen', the label's place in the message files */
const ownKey = (id: string) => `own.${id.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())}`

const OWN_ITEMS: Item[] = [
  ...(Object.keys(OWN_FURNITURE) as ProceduralFurnitureId[]).map((id) => {
    const def = PROCEDURAL_FURNITURE_CATALOG[id]
    return {
      key: ownKey(id),
      name: def.labelPt,
      image: '',
      model: def.modelUrl,
      type: String(def.itemType),
      category: OWN_FURNITURE[id]
    }
  }),
  ...OWN_OPENINGS.map((id): Item => {
    const def = PROCEDURAL_OPENING_CATALOG[id]
    return {
      key: ownKey(id),
      name: def.labelPt,
      image: '',
      model: def.modelUrl,
      type: String(def.itemType),
      category: def.itemType === 7 ? 'door' : 'window'
    }
  })
]

// Items data: only models the project draws itself. Labels of items that left the
// list stay in messages/, because plans saved in a browser may still name them.
export const ITEMS: Item[] = [
  ...OWN_ITEMS,
  // Openings with a cover image in public/images/openings
  {
    key: 'storefrontEntry',
    name: 'Commercial Storefront Double Glass Entry',
    description: 'Continuous commercial storefront bay with a central double tempered glass swing door and two flanking fixed glass display sidelights in dark graphite aluminum.',
    image: '/images/openings/storefront-entry.jpg',
    model: 'procedural://opening/storefront-entry',
    type: '7',
    category: 'door'
  },
  {
    key: 'glassDoubleDoor',
    name: 'Double Glass Commercial Door',
    description: 'Two symmetric tempered glass swing leaves meeting seamlessly in the center with slim dark aluminum frame and brushed stainless pull bars.',
    image: '/images/openings/glass-double-door.jpg',
    model: 'procedural://opening/glass-double-door',
    type: '7',
    category: 'door'
  },
  {
    key: 'slidingGlassDoor',
    name: 'Sliding Glass Patio Door',
    description: 'Sleek two-panel sliding glass door (esquadria de correr) in dark graphite aluminum, ideal for connecting living rooms to balconies and gourmet areas.',
    image: '/images/openings/sliding-glass-door.jpg',
    model: 'procedural://opening/sliding-glass-door',
    type: '7',
    category: 'door'
  },
  {
    key: 'interiorSlidingDoor',
    name: 'Modern Interior Sliding Door',
    description: 'Space-saving matte off-white sliding door on an exposed matte black steel top rail track.',
    image: '/images/openings/interior-sliding-door.jpg',
    model: 'procedural://opening/interior-sliding-door',
    type: '7',
    category: 'door'
  },
  {
    key: 'woodEntryDoor',
    name: 'Modern Walnut Entry Door',
    description: 'Warm walnut wood entrance door with horizontal shadow grooves and tall brushed stainless pull bar.',
    image: '/images/openings/wood-entry-door.jpg',
    model: 'procedural://opening/wood-entry-door',
    type: '7',
    category: 'door'
  },
  {
    key: 'storefrontVitrine',
    name: 'Commercial Glass Vitrine Window',
    description: 'Wide low-sill commercial storefront display window with slim dark aluminum mullions and clear blue-tinted glass.',
    image: '/images/openings/storefront-vitrine.jpg',
    model: 'procedural://opening/storefront-vitrine',
    type: '3',
    category: 'window'
  },
  {
    key: 'balconyGlazing',
    name: 'Panoramic Balcony Glazing',
    description: 'Continuous multi-panel glass curtain enclosure (envidraçamento de sacada) with ultra-slim track rails for unobstructed balcony views.',
    image: '/images/openings/balcony-glazing.jpg',
    model: 'procedural://opening/balcony-glazing',
    type: '3',
    category: 'window'
  },
  {
    key: 'slidingWindow',
    name: 'Dark Aluminum Sliding Window',
    description: 'Modern two-panel sliding residential window with slim dark graphite frame and projecting sill ledge.',
    image: '/images/openings/sliding-window.jpg',
    model: 'procedural://opening/sliding-window',
    type: '3',
    category: 'window'
  },
  {
    key: 'awningWindow',
    name: 'Frosted Glass Awning Window',
    description: 'Compact maxim-ar privacy window with frosted glass and dark graphite frame for bathrooms and service areas.',
    image: '/images/openings/awning-window.jpg',
    model: 'procedural://opening/awning-window',
    type: '3',
    category: 'window'
  }
]

// Floor textures (local seamless architectural catalog with room recommendations)
export const FLOOR_TEXTURES = ARCHITECTURAL_FLOOR_TEXTURES

// Wall textures
export const WALL_TEXTURES = [
  {
    name: 'Marble Tiles',
    thumbnail: 'https://cdn-images.archybase.com/archybase/blueprint3d/covers/thumbnail_marbletiles.jpg',
    url: 'https://cdn-images.archybase.com/archybase/blueprint3d/covers/marbletiles.jpg',
    stretch: false,
    scale: 300
  },
  {
    name: 'Wallmap Yellow',
    thumbnail: 'https://cdn-images.archybase.com/archybase/blueprint3d/covers/thumbnail_wallmap_yellow.png',
    url: 'https://cdn-images.archybase.com/archybase/blueprint3d/covers/wallmap_yellow.png',
    stretch: true,
    scale: 0
  },
  {
    name: 'Light Brick',
    thumbnail: 'https://cdn-images.archybase.com/archybase/blueprint3d/covers/thumbnail_light_brick.jpg',
    url: 'https://cdn-images.archybase.com/archybase/blueprint3d/covers/light_brick.jpg',
    stretch: false,
    scale: 100
  }
]

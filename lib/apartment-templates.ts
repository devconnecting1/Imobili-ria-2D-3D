import type { Blueprint3DTemplate } from '@blueprint3d/indexdb/blueprint-template'
import { RoomType } from '@blueprint3d/types/room_types'
import {
  APARTMENT_THREE_BEDROOMS,
  APARTMENT_TWO_BEDROOMS,
  STUDIO
} from './templates/apartments'
import {
  HOUSE_GOURMET,
  HOUSE_HOME_OFFICE,
  HOUSE_TWO_BEDROOMS
} from './templates/houses'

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
  /** Short name for narrow controls */
  shortTitle: string
  image: string
  imageAlt: string
  totalArea: string
  specsSummary: string
  bedrooms: number
  bathrooms: number
  hasBalcony: boolean
  roomType: RoomType
  rooms: TemplateRoomSummary[]
  roomLabels: RoomLabelSpec[]
  data: Blueprint3DTemplate
}

export const APARTMENT_TEMPLATES: ApartmentTemplate[] = [
  STUDIO,
  APARTMENT_TWO_BEDROOMS,
  APARTMENT_THREE_BEDROOMS,
  HOUSE_TWO_BEDROOMS,
  HOUSE_GOURMET,
  HOUSE_HOME_OFFICE
]

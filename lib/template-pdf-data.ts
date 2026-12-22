import type { ApartmentTemplate } from './apartment-templates'
import { computeFloorplanBoundsCm } from '../src/three/ar_math'
import {
  PROCEDURAL_OPENING_CATALOG,
  isProceduralOpeningUrl,
  parseProceduralOpeningId,
  type ProceduralOpeningId
} from '../src/loaders/opening_catalog'

export interface OpeningScheduleRow {
  openingId: ProceduralOpeningId | 'custom'
  label: string
  kind: 'door' | 'window'
  widthCm: number
  heightCm: number
  qty: number
  /** Compact dimension label e.g. "0,94 x 2,14 m" */
  dimsLabel: string
}

export interface TemplateTechnicalSummary {
  templateId: string
  realWidthM: number
  realDepthM: number
  dimsLabel: string
  wallCount: number
  roomCount: number
  totalDoors: number
  totalWindows: number
  totalOpenings: number
  /** Linear meters of glazing (windows + glass doors/vitrines) */
  glazingLinearM: number
  /** True if the template includes at least one sliding/pocket door for space savings */
  hasSpaceSavingDoors: boolean
  /** True if the template includes wide glazed frontage / panoramic glazing */
  hasPanoramicGlazing: boolean
  openingsSchedule: OpeningScheduleRow[]
}

function fmtPt(num: number, decimals = 2): string {
  return num.toFixed(decimals).replace('.', ',')
}

const GLAZED_OPENING_IDS = new Set<ProceduralOpeningId>([
  'storefront-entry',
  'glass-double-door',
  'storefront-vitrine',
  'sliding-glass-door',
  'sliding-glass-door-4p',
  'balcony-glazing',
  'glass-partition',
  'sliding-window',
  'awning-window'
])

const SHORT_OPENING_LABELS: Record<ProceduralOpeningId, string> = {
  'storefront-entry': 'Fachada Dupla + Vitrines',
  'glass-double-door': 'Porta Dupla de Vidro',
  'storefront-vitrine': 'Vitrine de Vidro',
  'sliding-glass-door': 'Porta de Correr Vidro 2p',
  'sliding-glass-door-4p': 'Esquadria Panorâmica 4p',
  'balcony-glazing': 'Envidraçamento de Varanda',
  'interior-sliding-door': 'Porta de Correr Interna',
  'glass-partition': 'Divisória de Vidro',
  'wood-entry-door': 'Porta Entrada Madeira',
  'wood-interior-door': 'Porta Interna Madeira',
  'sliding-window': 'Janela de Correr Alumínio',
  'awning-window': 'Janela Maxim-Ar Jateada'
}

/**
 * Summarize real doors, windows, glazing ratio, and exterior dimensions
 * directly from an ApartmentTemplate's serialized 2D/3D layout.
 */
export function summarizeTemplateOpenings(
  template: ApartmentTemplate
): TemplateTechnicalSummary {
  const bounds = computeFloorplanBoundsCm(template.data.floorplan.corners)
  const realWidthM = bounds.widthCm / 100
  const realDepthM = bounds.depthCm / 100
  const items = template.data.items ?? []

  const grouped = new Map<string, OpeningScheduleRow>()
  const openingIdsPresent = new Set<ProceduralOpeningId>()
  let totalDoors = 0
  let totalWindows = 0
  let glazingLinearCm = 0

  for (const item of items) {
    if (item.item_type !== 3 && item.item_type !== 7) continue

    const isDoor = item.item_type === 7
    if (isDoor) totalDoors++
    else totalWindows++

    const openingId = isProceduralOpeningUrl(item.model_url)
      ? parseProceduralOpeningId(item.model_url)
      : null

    let widthCm = 80
    let heightCm = isDoor ? 210 : 120
    let label = isDoor ? 'Porta' : 'Janela'

    if (openingId) {
      openingIdsPresent.add(openingId)
      const def = PROCEDURAL_OPENING_CATALOG[openingId]
      widthCm = Math.round(def.widthCm * (item.scale_x ?? 1))
      heightCm = Math.round(def.heightCm * (item.scale_y ?? 1))
      label = SHORT_OPENING_LABELS[openingId]
      if (GLAZED_OPENING_IDS.has(openingId)) {
        glazingLinearCm += widthCm
      }
    } else if (!isDoor) {
      glazingLinearCm += widthCm
    }

    const key = `${openingId ?? 'custom'}|${widthCm}|${heightCm}|${isDoor ? 'd' : 'w'}`
    const existing = grouped.get(key)
    if (existing) {
      existing.qty += 1
    } else {
      grouped.set(key, {
        openingId: openingId ?? 'custom',
        label,
        kind: isDoor ? 'door' : 'window',
        widthCm,
        heightCm,
        qty: 1,
        dimsLabel: `${fmtPt(widthCm / 100)} x ${fmtPt(heightCm / 100)} m`
      })
    }
  }

  // Sort doors first, then windows, largest width first within each group
  const openingsSchedule = Array.from(grouped.values()).sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'door' ? -1 : 1
    if (b.widthCm !== a.widthCm) return b.widthCm - a.widthCm
    return a.label.localeCompare(b.label, 'pt-BR')
  })

  const hasSpaceSavingDoors =
    openingIdsPresent.has('interior-sliding-door') ||
    openingIdsPresent.has('sliding-glass-door') ||
    openingIdsPresent.has('sliding-glass-door-4p')

  const hasPanoramicGlazing =
    openingIdsPresent.has('storefront-entry') ||
    openingIdsPresent.has('sliding-glass-door-4p') ||
    openingIdsPresent.has('balcony-glazing')

  return {
    templateId: template.id,
    realWidthM,
    realDepthM,
    dimsLabel: `${fmtPt(realWidthM, 1)} x ${fmtPt(realDepthM, 1)} m`,
    wallCount: template.data.floorplan.walls.length,
    roomCount: template.rooms.length,
    totalDoors,
    totalWindows,
    totalOpenings: totalDoors + totalWindows,
    glazingLinearM: Number((glazingLinearCm / 100).toFixed(2)),
    hasSpaceSavingDoors,
    hasPanoramicGlazing,
    openingsSchedule
  }
}

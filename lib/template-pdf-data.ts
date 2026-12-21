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
  openingRationale: string[]
}

export interface OpeningGuideEntry {
  title: string
  dimensions: string
  appliedIn: string
  whyItMakesSense: string
}

export interface ComparativeMatrixRow {
  id: string
  categoryLabel: string
  title: string
  totalArea: string
  dimsLabel: string
  roomsCount: number
  doorsCount: number
  windowsCount: number
  idealFor: string
  highlight: string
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

  const openingRationale = buildTemplateDesignNotes(template, openingIdsPresent, glazingLinearCm / 100)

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
    openingsSchedule,
    openingRationale
  }
}

function buildTemplateDesignNotes(
  template: ApartmentTemplate,
  openingIds: Set<ProceduralOpeningId>,
  glazingLinearM: number
): string[] {
  const notes: string[] = []

  if (openingIds.has('storefront-entry')) {
    notes.push(
      `Fachada comercial com porta dupla central e vitrines laterais (${fmtPt(glazingLinearM, 1)} m lineares envidraçados) para máxima exposição de marca.`
    )
  }
  if (openingIds.has('sliding-glass-door-4p')) {
    notes.push(
      'Esquadria panorâmica de 4 folhas na área gourmet amplia a integração visual e a ventilação cruzada.'
    )
  }
  if (openingIds.has('balcony-glazing')) {
    notes.push(
      'Envidraçamento panorâmico de varanda protege contra vento/chuva mantendo iluminação natural abundante.'
    )
  }
  if (openingIds.has('interior-sliding-door')) {
    notes.push(
      'Portas de correr internas eliminam o arco de giro e liberam área útil em ambientes compactos e de serviço.'
    )
  }
  if (openingIds.has('glass-partition')) {
    notes.push(
      'Divisória interna em vidro preserva privacidade acústica sem bloquear a luz natural da recepção.'
    )
  }
  if (openingIds.has('awning-window')) {
    notes.push(
      'Janelas maxim-ar jateadas garantem ventilação permanente e privacidade em banheiros e áreas úmidas.'
    )
  }
  if (openingIds.has('wood-entry-door')) {
    notes.push(
      'Porta de entrada em madeira maciça reforça conforto acústico, segurança e acabamento acolhedor.'
    )
  }

  // Keep concise top 3 unique notes for crisp PDF typography
  return notes.slice(0, 3)
}

export function buildComparativeMatrix(
  templates: ApartmentTemplate[]
): ComparativeMatrixRow[] {
  const highlights: Record<string, string> = {
    'residencia-suite-78': 'Alas separadas + 2 BWCs alinhados + mobiliário completo'
  }

  return templates.map((tpl) => {
    const summary = summarizeTemplateOpenings(tpl)
    return {
      id: tpl.id,
      categoryLabel: tpl.categoryLabel,
      title: tpl.title,
      totalArea: tpl.totalArea,
      dimsLabel: summary.dimsLabel,
      roomsCount: summary.roomCount,
      doorsCount: summary.totalDoors,
      windowsCount: summary.totalWindows,
      idealFor: tpl.idealFor,
      highlight: highlights[tpl.id] ?? tpl.subtitle
    }
  })
}

export function buildOpeningGuideEntries(): OpeningGuideEntry[] {
  return [
    {
      title: 'Fachada Comercial (Porta Dupla + Vitrines)',
      dimensions: '4,20 x 2,20 m',
      appliedIn: 'Loja / Sala Comercial',
      whyItMakesSense:
        'Concentra entrada acessível de duas folhas e exposição de vitrine em um único módulo estrutural contínuo.'
    },
    {
      title: 'Esquadria Panorâmica de Correr (4 Folhas)',
      dimensions: '4,80 x 2,15 m',
      appliedIn: 'Casa Térrea (Área Gourmet)',
      whyItMakesSense:
        'Substitui portas estreitas por abertura panorâmica que conecta área externa, sala e iluminação cruzada.'
    },
    {
      title: 'Envidraçamento Panorâmico de Varanda',
      dimensions: '4,20 x 1,45 m',
      appliedIn: 'Apartamento 2 Quartos',
      whyItMakesSense:
        'Aumenta conforto térmico e acústico sem perder a vista nem escurecer a sala de estar.'
    },
    {
      title: 'Porta de Correr de Vidro (2 Folhas)',
      dimensions: '1,40 a 2,20 x 2,12 m',
      appliedIn: 'Casa 3Q e Apartamento',
      whyItMakesSense:
        'Integra sala, varanda e área gourmet sem ocupar espaço de giro para sofás ou mesa.'
    },
    {
      title: 'Porta de Correr Interna',
      dimensions: '0,76 a 0,92 x 2,10 m',
      appliedIn: 'Apartamento, Comércio, Kitnet e Casa',
      whyItMakesSense:
        'Libera até 0,6 m² por ambiente em banheiros, lavanderias e copas compactas.'
    },
    {
      title: 'Janela Maxim-Ar Jateada',
      dimensions: '0,65 a 0,85 m',
      appliedIn: 'Todos os templates (BWCs / Serviço)',
      whyItMakesSense:
        'Permite ventilação contínua mesmo sob chuva leve e preserva total privacidade visual.'
    }
  ]
}

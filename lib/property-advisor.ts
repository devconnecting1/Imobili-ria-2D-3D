export type AdvisorActionType =
  | 'open-templates'
  | 'draw-2d'
  | 'add-doors'
  | 'add-windows'
  | 'add-furniture'
  | 'export-pdf'
  | 'open-ar'
  | 'save-plan'

export interface PropertyMetrics {
  roomCount: number
  wallCount: number
  totalAreaM2: number
  widthM: number
  depthM: number
  doorCount: number
  windowCount: number
  furnitureCount: number
  activeTemplateId?: string | null
  activeTemplateTitle?: string | null
  activeTemplateCategory?: 'casa' | 'apartamento' | 'comercio' | 'kitnet' | null
  templateRecommendations?: string[]
}

export interface PropertyStepStatus {
  id: 'structure' | 'openings' | 'furnishing'
  title: string
  detail: string
  done: boolean
}

export interface PropertyRecommendation {
  id: string
  priority: 'essential' | 'tip' | 'ready'
  title: string
  description: string
  actionLabel?: string
  actionType?: AdvisorActionType
}

export interface PropertyHealthReport {
  classification: string
  areaLabel: string
  dimensionsLabel: string
  completedSteps: number
  totalSteps: number
  readyPercent: number
  steps: PropertyStepStatus[]
  recommendations: PropertyRecommendation[]
}

function fmtPt(num: number, decimals = 1): string {
  return num.toFixed(decimals).replace('.', ',')
}

export function polygonAreaM2(pts: Array<{ x: number; y: number }>): number {
  if (pts.length < 3) return 0
  let sum = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    sum += a.x * b.y - b.x * a.y
  }
  return Math.abs(sum) * 0.5 / 10000
}

export function analyzePropertyMetrics(metrics: PropertyMetrics): PropertyHealthReport {
  const roomCount = Math.max(0, Math.round(metrics.roomCount))
  const doorCount = Math.max(0, Math.round(metrics.doorCount))
  const windowCount = Math.max(0, Math.round(metrics.windowCount))
  const furnitureCount = Math.max(0, Math.round(metrics.furnitureCount))
  const totalAreaM2 = Math.max(0, Number(metrics.totalAreaM2.toFixed(1)))
  const widthM = Math.max(0, Number(metrics.widthM.toFixed(1)))
  const depthM = Math.max(0, Number(metrics.depthM.toFixed(1)))

  const structureDone = roomCount >= 1 && totalAreaM2 >= 8
  const openingsDone = doorCount >= 1 && windowCount >= 1
  const furnishingDone = furnitureCount >= 1

  const steps: PropertyStepStatus[] = [
    {
      id: 'structure',
      title: '1. Estrutura e ambientes',
      detail: structureDone
        ? `${roomCount} ${roomCount === 1 ? 'ambiente fechado' : 'ambientes fechados'} (${fmtPt(totalAreaM2, 1)} m²)`
        : 'Escolha um modelo real ou feche as paredes no 2D',
      done: structureDone
    },
    {
      id: 'openings',
      title: '2. Portas e janelas',
      detail: openingsDone
        ? `${doorCount} ${doorCount === 1 ? 'porta' : 'portas'} e ${windowCount} ${windowCount === 1 ? 'janela' : 'janelas'}`
        : `Faltam: ${[doorCount === 0 ? 'porta' : null, windowCount === 0 ? 'janela' : null].filter(Boolean).join(' e ')}`,
      done: openingsDone
    },
    {
      id: 'furnishing',
      title: '3. Mobília e escala',
      detail: furnishingDone
        ? `${furnitureCount} ${furnitureCount === 1 ? 'móvel posicionado' : 'móveis posicionados'}`
        : 'Adicione móveis para o cliente entender o espaço real',
      done: furnishingDone
    }
  ]

  const completedSteps = steps.filter((s) => s.done).length
  const readyPercent = Math.round((completedSteps / steps.length) * 100)

  let classification = 'Ambiente inicial'
  if (metrics.activeTemplateCategory === 'comercio') {
    classification = 'Imóvel comercial'
  } else if (metrics.activeTemplateCategory === 'kitnet') {
    classification = 'Kitnet / Studio compacto'
  } else if (metrics.activeTemplateCategory === 'apartamento') {
    classification = 'Apartamento residencial'
  } else if (metrics.activeTemplateCategory === 'casa') {
    classification = 'Casa residencial'
  } else if (totalAreaM2 > 0 && totalAreaM2 <= 35) {
    classification = 'Imóvel compacto'
  } else if (totalAreaM2 > 35 && totalAreaM2 <= 80) {
    classification = 'Imóvel de médio porte'
  } else if (totalAreaM2 > 80) {
    classification = 'Residência ampla'
  }

  const recommendations: PropertyRecommendation[] = []

  // Essential guided next steps
  if (roomCount === 0) {
    recommendations.push({
      id: 'close-walls',
      priority: 'essential',
      title: 'Feche as paredes para criar os cômodos',
      description: 'Use um modelo pronto ou conecte as paredes no 2D para calcular a área real em m².',
      actionLabel: 'Escolher modelo',
      actionType: 'open-templates'
    })
  } else if (!metrics.activeTemplateId && roomCount === 1 && totalAreaM2 >= 18 && totalAreaM2 <= 23 && doorCount === 0 && windowCount === 0) {
    recommendations.push({
      id: 'pick-real-template',
      priority: 'essential',
      title: 'Comece mais rápido com uma planta real',
      description: 'Carregue Casa, Apartamento, Comércio ou Kitnet já com medidas, portas e janelas corretas.',
      actionLabel: 'Ver modelos',
      actionType: 'open-templates'
    })
  }

  if (doorCount === 0) {
    recommendations.push({
      id: 'add-door',
      priority: 'essential',
      title: 'Adicione pelo menos uma porta',
      description: 'Portas de entrada em madeira ou vidro definem o acesso principal e a circulação.',
      actionLabel: 'Adicionar portas',
      actionType: 'add-doors'
    })
  }

  if (windowCount === 0) {
    recommendations.push({
      id: 'add-window',
      priority: 'essential',
      title: 'Inclua janelas para luz natural',
      description: 'Boa iluminação e ventilação cruzada valorizam muito a apresentação do imóvel.',
      actionLabel: 'Adicionar janelas',
      actionType: 'add-windows'
    })
  }

  if (furnitureCount === 0) {
    recommendations.push({
      id: 'add-furniture',
      priority: 'essential',
      title: 'Mobílie os ambientes principais',
      description: 'Sofás, camas e mesas ajudam o cliente a visualizar a proporção real de cada cômodo.',
      actionLabel: 'Adicionar móveis',
      actionType: 'add-furniture'
    })
  }

  // Contextual real-estate advice by size / category
  if (totalAreaM2 > 0 && totalAreaM2 <= 35 && recommendations.length < 4) {
    recommendations.push({
      id: 'compact-tip',
      priority: 'tip',
      title: 'Dica para imóvel compacto',
      description: 'Prefira portas de correr e mobiliário multifuncional para liberar até 0,6 m² por ambiente.'
    })
  } else if (metrics.activeTemplateCategory === 'comercio' && recommendations.length < 4) {
    recommendations.push({
      id: 'commerce-tip',
      priority: 'tip',
      title: 'Separe atendimento e apoio',
      description: 'Mantenha fachada envidraçada voltada para a rua e estoque/copa isolados da recepção.'
    })
  } else if (totalAreaM2 > 80 && recommendations.length < 4) {
    recommendations.push({
      id: 'large-tip',
      priority: 'tip',
      title: 'Valorize a integração social',
      description: 'Esquadrias amplas entre sala e área gourmet aumentam a sensação de espaço e ventilação.'
    })
  }

  // Surface top recommendation from the loaded real-estate template
  const firstTplRec = metrics.templateRecommendations?.[0]
  if (firstTplRec && recommendations.length < 4) {
    recommendations.push({
      id: 'template-tip',
      priority: 'tip',
      title: 'Recomendação desta planta',
      description: firstTplRec
    })
  }

  // Ready-to-present state
  if (structureDone && openingsDone && furnishingDone) {
    recommendations.unshift({
      id: 'ready-to-share',
      priority: 'ready',
      title: 'Planta pronta para apresentar!',
      description: 'Salve o projeto, gere o catálogo técnico em PDF ou mostre a maquete em Realidade Aumentada.',
      actionLabel: 'Baixar PDF',
      actionType: 'export-pdf'
    })
  }

  return {
    classification,
    areaLabel: `${fmtPt(totalAreaM2, 1)} m²`,
    dimensionsLabel: widthM > 0 && depthM > 0 ? `${fmtPt(widthM, 1)} x ${fmtPt(depthM, 1)} m` : '—',
    completedSteps,
    totalSteps: steps.length,
    readyPercent,
    steps,
    recommendations: recommendations.slice(0, 4)
  }
}

export function extractMetricsFromSerialized(serialized: {
  floorplan?: {
    corners?: Record<string, { x: number; y: number }>
    walls?: Array<{ corner1: string; corner2: string }>
  }
  items?: Array<{ item_type?: number }>
}, roomStats?: { roomCount: number; totalAreaM2: number }): Omit<
  PropertyMetrics,
  'activeTemplateId' | 'activeTemplateTitle' | 'activeTemplateCategory' | 'templateRecommendations'
> {
  const corners = serialized.floorplan?.corners ?? {}
  const walls = serialized.floorplan?.walls ?? []
  const items = serialized.items ?? []

  const xs = Object.values(corners).map((c) => c.x)
  const ys = Object.values(corners).map((c) => c.y)
  const widthM = xs.length >= 2 ? (Math.max(...xs) - Math.min(...xs)) / 100 : 0
  const depthM = ys.length >= 2 ? (Math.max(...ys) - Math.min(...ys)) / 100 : 0

  let doorCount = 0
  let windowCount = 0
  let furnitureCount = 0
  for (const item of items) {
    if (item.item_type === 7) doorCount += 1
    else if (item.item_type === 3) windowCount += 1
    else furnitureCount += 1
  }

  return {
    roomCount: roomStats?.roomCount ?? 0,
    wallCount: walls.length,
    totalAreaM2: roomStats?.totalAreaM2 ?? 0,
    widthM,
    depthM,
    doorCount,
    windowCount,
    furnitureCount
  }
}

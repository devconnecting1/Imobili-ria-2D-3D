import * as THREE from 'three'
import { jsPDF } from 'jspdf'
import {
  APARTMENT_TEMPLATES,
  type ApartmentTemplate
} from '../../lib/apartment-templates'
import {
  buildComparativeMatrix,
  buildOpeningGuideEntries,
  summarizeTemplateOpenings,
  type TemplateTechnicalSummary
} from '../../lib/template-pdf-data'
import { Floorplan } from '../model/floorplan'
import {
  computeWallOpening2D,
  type DoorLeaf2D
} from '../floorplanner/opening_geometry'
import { drawFurnitureSymbol2D } from '../floorplanner/furniture_symbol_2d'
import { getOpeningDefinition } from '../loaders/opening_catalog'
import { computeFloorplanBoundsCm } from './ar_math'
import { buildArGroupFromSerialized, disposeArGroup } from './ar_scene_builder'

const PDF_W = 297
const PDF_H = 210
const MARGIN = 14
const CONTENT_W = PDF_W - MARGIN * 2

// Pure black & white print palette (except embedded 2D/3D images)
const BLACK: [number, number, number] = [0, 0, 0]
const WHITE: [number, number, number] = [255, 255, 255]

function fmtPt(num: number, decimals = 1): string {
  return num.toFixed(decimals).replace('.', ',')
}

function polygonAreaCm2(pts: Array<{ x: number; y: number }>): number {
  let sum = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    sum += a.x * b.y - b.x * a.y
  }
  return Math.abs(sum) * 0.5
}

function polygonCentroid(pts: Array<{ x: number; y: number }>): { x: number; y: number } {
  let cx = 0
  let cy = 0
  let area2 = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const cross = a.x * b.y - b.x * a.y
    area2 += cross
    cx += (a.x + b.x) * cross
    cy += (a.y + b.y) * cross
  }
  if (Math.abs(area2) < 1) {
    const avgX = pts.reduce((s, p) => s + p.x, 0) / Math.max(pts.length, 1)
    const avgY = pts.reduce((s, p) => s + p.y, 0) / Math.max(pts.length, 1)
    return { x: avgX, y: avgY }
  }
  return { x: cx / (3 * area2), y: cy / (3 * area2) }
}

function projectOpeningToWall(
  c1: { x: number; y: number },
  c2: { x: number; y: number },
  p: { x: number; y: number }
): { dist: number; t: number } {
  const dx = c2.x - c1.x
  const dy = c2.y - c1.y
  const lenSq = dx * dx + dy * dy
  if (lenSq < 1e-4) return { dist: Infinity, t: 0 }
  const t = Math.max(0, Math.min(1, ((p.x - c1.x) * dx + (p.y - c1.y) * dy) / lenSq))
  const px = c1.x + dx * t
  const py = c1.y + dy * t
  return { dist: Math.hypot(p.x - px, p.y - py), t }
}

/**
 * Render a crisp HiDPI 2D architectural CAD floorplan canvas for a template,
 * reusing exact room loops and opening geometry symbols.
 */
export function renderTemplate2DCanvas(
  template: ApartmentTemplate,
  width = 1200,
  height = 780
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  // Clean light drafting background
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)

  const bounds = computeFloorplanBoundsCm(template.data.floorplan.corners)
  const padLeft = 108
  const padRight = 56
  const padTop = 86
  const padBottom = 86
  const availW = Math.max(width - padLeft - padRight, 200)
  const availH = Math.max(height - padTop - padBottom, 200)

  const scale = Math.min(availW / Math.max(bounds.widthCm, 100), availH / Math.max(bounds.depthCm, 100))
  const drawW = bounds.widthCm * scale
  const drawH = bounds.depthCm * scale
  const offsetX = padLeft + (availW - drawW) / 2
  const offsetY = padTop + (availH - drawH) / 2

  const toX = (wx: number) => offsetX + (wx - bounds.minX) * scale
  const toY = (wz: number) => offsetY + (wz - bounds.minZ) * scale

  // Subtle architectural drafting grid
  const gridStepCm = 100
  ctx.save()
  ctx.strokeStyle = '#eef2f6'
  ctx.lineWidth = 1
  for (let gx = Math.floor(bounds.minX / gridStepCm) * gridStepCm - 200; gx <= bounds.maxX + 200; gx += gridStepCm) {
    const sx = Math.round(toX(gx)) + 0.5
    ctx.beginPath()
    ctx.moveTo(sx, 20)
    ctx.lineTo(sx, height - 56)
    ctx.stroke()
  }
  for (let gy = Math.floor(bounds.minZ / gridStepCm) * gridStepCm - 200; gy <= bounds.maxZ + 200; gy += gridStepCm) {
    const sy = Math.round(toY(gy)) + 0.5
    ctx.beginPath()
    ctx.moveTo(20, sy)
    ctx.lineTo(width - 20, sy)
    ctx.stroke()
  }
  ctx.restore()

  // 1. Exact room polygons + area labels
  const roomPolys: Array<Array<{ x: number; y: number }>> = []
  try {
    const fp = new Floorplan()
    fp.loadFloorplan(template.data.floorplan)
    for (const room of fp.getRooms()) {
      const pts = room.interiorCorners.map((c) => ({ x: c.x, y: c.y }))
      if (pts.length >= 3) roomPolys.push(pts)
    }
  } catch {
    // Fallback gracefully if room loop extraction ever fails
  }

  for (const pts of roomPolys) {
    ctx.beginPath()
    ctx.moveTo(toX(pts[0].x), toY(pts[0].y))
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(toX(pts[i].x), toY(pts[i].y))
    }
    ctx.closePath()
    ctx.fillStyle = '#fafafa'
    ctx.fill()
    ctx.strokeStyle = '#e4e4e7'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  // 1b. Draw furniture top-down CAD silhouettes (rugs beneath furniture)
  const furnitureItems = (template.data.items ?? []).filter(
    (item) => item.item_type !== 3 && item.item_type !== 7 && item.item_type !== 2
  )
  const sortedFurniture = [...furnitureItems].sort((a, b) => {
    const aRug = a.item_type === 8 ? 0 : 1
    const bRug = b.item_type === 8 ? 0 : 1
    return aRug - bRug
  })
  for (const item of sortedFurniture) {
    drawFurnitureSymbol2D(
      ctx,
      {
        x: item.xpos,
        z: item.zpos,
        rotation: item.rotation || 0,
        scaleX: item.scale_x ?? 1,
        scaleZ: item.scale_z ?? 1,
        modelUrl: item.model_url
      },
      toX,
      toY,
      scale
    )
  }

  // 1c. Draw crisp room labels + area badges inside rooms
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (template.roomLabels && template.roomLabels.length > 0) {
    for (const label of template.roomLabels) {
      const lx = toX(label.x)
      const ly = toY(label.y)
      const text = label.name.toUpperCase()
      ctx.font = '700 18px system-ui, -apple-system, sans-serif'
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)'
      ctx.lineWidth = 6
      ctx.lineJoin = 'round'
      ctx.strokeText(text, lx, ly)
      ctx.fillStyle = '#18181b'
      ctx.fillText(text, lx, ly)
    }
  } else {
    for (const pts of roomPolys) {
      const areaM2 = polygonAreaCm2(pts) / 10000
      if (areaM2 < 1.8) continue
      const xs = pts.map((p) => toX(p.x))
      const ys = pts.map((p) => toY(p.y))
      const boxW = Math.max(...xs) - Math.min(...xs)
      const boxH = Math.max(...ys) - Math.min(...ys)
      if (boxW < 42 || boxH < 32) continue

      const c = polygonCentroid(pts)
      const fontSize = Math.max(15, Math.min(24, Math.round(Math.min(boxW, boxH) * 0.22)))
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`
      ctx.fillStyle = '#3f3f46'
      ctx.fillText(`${fmtPt(areaM2, 1)} m²`, toX(c.x), toY(c.y))
    }
  }

  // 2. Solid architectural walls
  const corners = template.data.floorplan.corners
  const walls = template.data.floorplan.walls
  const wallThickPx = Math.max(8, Math.min(14, 12 * scale))

  ctx.lineCap = 'square'
  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = wallThickPx
  for (const w of walls) {
    const c1 = corners[w.corner1]
    const c2 = corners[w.corner2]
    if (!c1 || !c2) continue
    ctx.beginPath()
    ctx.moveTo(toX(c1.x), toY(c1.y))
    ctx.lineTo(toX(c2.x), toY(c2.y))
    ctx.stroke()
  }

  // Thin crisp inner wall fill so joints look architectural
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = Math.max(4, wallThickPx - 4)
  for (const w of walls) {
    const c1 = corners[w.corner1]
    const c2 = corners[w.corner2]
    if (!c1 || !c2) continue
    ctx.beginPath()
    ctx.moveTo(toX(c1.x), toY(c1.y))
    ctx.lineTo(toX(c2.x), toY(c2.y))
    ctx.stroke()
  }

  // Helpers for CAD openings
  const drawEndCap = (x: number, y: number, nx: number, ny: number, half: number, color = '#0f172a') => {
    ctx.beginPath()
    ctx.moveTo(x - nx * half, y - ny * half)
    ctx.lineTo(x + nx * half, y + ny * half)
    ctx.strokeStyle = color
    ctx.lineWidth = 2.4
    ctx.lineCap = 'butt'
    ctx.stroke()
  }

  const drawGlazedBand = (
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    nx: number,
    ny: number,
    half: number,
    fill = '#e4e4e7',
    stroke = '#3f3f46'
  ) => {
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(ex, ey)
    ctx.strokeStyle = fill
    ctx.lineWidth = Math.max(half * 1.45, 5)
    ctx.lineCap = 'butt'
    ctx.stroke()

    for (const offset of [-half * 0.65, 0, half * 0.65]) {
      ctx.beginPath()
      ctx.moveTo(sx + nx * offset, sy + ny * offset)
      ctx.lineTo(ex + nx * offset, ey + ny * offset)
      ctx.strokeStyle = stroke
      ctx.lineWidth = offset === 0 ? 1.5 : 1.7
      ctx.stroke()
    }
    drawEndCap(sx, sy, nx, ny, half, '#18181b')
    drawEndCap(ex, ey, nx, ny, half, '#18181b')
  }

  const drawSlidingPanels = (
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    nx: number,
    ny: number,
    half: number,
    panels: number,
    stroke: string,
    fill: string
  ) => {
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(ex, ey)
    ctx.strokeStyle = fill
    ctx.lineWidth = Math.max(half * 1.5, 6)
    ctx.lineCap = 'butt'
    ctx.stroke()

    for (let i = 0; i < panels; i++) {
      const t0 = i / panels
      const t1 = (i + 1) / panels
      const track = (i % 2 === 0 ? -1 : 1) * half * 0.42
      ctx.beginPath()
      ctx.moveTo(sx + (ex - sx) * t0 + nx * track, sy + (ey - sy) * t0 + ny * track)
      ctx.lineTo(sx + (ex - sx) * t1 + nx * track, sy + (ey - sy) * t1 + ny * track)
      ctx.strokeStyle = stroke
      ctx.lineWidth = 2.6
      ctx.stroke()
    }
    drawEndCap(sx, sy, nx, ny, half, '#0f172a')
    drawEndCap(ex, ey, nx, ny, half, '#0f172a')
  }

  const drawSwingLeaf = (leaf: DoorLeaf2D, leafColor: string, arcColor: string, leafThick = 3.2) => {
    const hx = toX(leaf.hinge.x)
    const hy = toY(leaf.hinge.y)
    const ox = toX(leaf.openTip.x)
    const oy = toY(leaf.openTip.y)
    const radius = Math.hypot(ox - hx, oy - hy)

    ctx.beginPath()
    ctx.setLineDash([5, 4])
    ctx.arc(hx, hy, radius, leaf.startAngle, leaf.endAngle, leaf.anticlockwise)
    ctx.strokeStyle = arcColor
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.setLineDash([])

    ctx.beginPath()
    ctx.moveTo(hx, hy)
    ctx.lineTo(ox, oy)
    ctx.strokeStyle = leafColor
    ctx.lineWidth = leafThick
    ctx.lineCap = 'round'
    ctx.stroke()
  }

  // 3. Draw every door & window cleanly from real template items
  const halfThick = Math.max(wallThickPx / 2 + 0.5, 4.5)
  for (const item of template.data.items ?? []) {
    if (item.item_type !== 3 && item.item_type !== 7) continue
    const def = getOpeningDefinition(item.model_url)
    const halfWidthCm = ((def?.widthCm ?? 80) * (item.scale_x ?? 1)) / 2

    let bestWall = walls[0]
    let bestDist = Infinity
    for (const w of walls) {
      const c1 = corners[w.corner1]
      const c2 = corners[w.corner2]
      if (!c1 || !c2) continue
      const proj = projectOpeningToWall(c1, c2, { x: item.xpos, y: item.zpos })
      if (proj.dist < bestDist) {
        bestDist = proj.dist
        bestWall = w
      }
    }
    if (!bestWall || bestDist > 40) continue

    const c1 = corners[bestWall.corner1]
    const c2 = corners[bestWall.corner2]
    if (!c1 || !c2) continue

    const opening = computeWallOpening2D(
      c1,
      c2,
      { x: item.xpos, y: item.zpos },
      halfWidthCm,
      item.item_type,
      item.description,
      item.model_url
    )
    if (!opening) continue

    const sx = toX(opening.start.x)
    const sy = toY(opening.start.y)
    const ex = toX(opening.end.x)
    const ey = toY(opening.end.y)
    const nx = opening.normal.x
    const ny = opening.normal.y

    // Clear wall behind opening
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(ex, ey)
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = wallThickPx + 4
    ctx.lineCap = 'butt'
    ctx.stroke()

    switch (opening.symbolKind) {
      case 'storefront-entry': {
        if (opening.storefrontBays && opening.doubleLeaves) {
          const lex = toX(opening.storefrontBays.leftEnd.x)
          const ley = toY(opening.storefrontBays.leftEnd.y)
          const rsx = toX(opening.storefrontBays.rightStart.x)
          const rsy = toY(opening.storefrontBays.rightStart.y)
          drawGlazedBand(sx, sy, lex, ley, nx, ny, halfThick, '#e4e4e7', '#3f3f46')
          drawGlazedBand(rsx, rsy, ex, ey, nx, ny, halfThick, '#e4e4e7', '#3f3f46')
          ctx.beginPath()
          ctx.moveTo(lex, ley)
          ctx.lineTo(rsx, rsy)
          ctx.strokeStyle = '#f4f4f5'
          ctx.lineWidth = wallThickPx * 0.75
          ctx.stroke()
          drawSwingLeaf(opening.doubleLeaves[0], '#27272a', '#71717a', 3)
          drawSwingLeaf(opening.doubleLeaves[1], '#27272a', '#71717a', 3)
          drawEndCap(lex, ley, nx, ny, halfThick)
          drawEndCap(rsx, rsy, nx, ny, halfThick)
        }
        break
      }
      case 'door-double-glass': {
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(ex, ey)
        ctx.strokeStyle = '#f4f4f5'
        ctx.lineWidth = wallThickPx * 0.7
        ctx.stroke()
        drawEndCap(sx, sy, nx, ny, halfThick)
        drawEndCap(ex, ey, nx, ny, halfThick)
        if (opening.doubleLeaves) {
          drawSwingLeaf(opening.doubleLeaves[0], '#27272a', '#71717a', 3)
          drawSwingLeaf(opening.doubleLeaves[1], '#27272a', '#71717a', 3)
        }
        break
      }
      case 'door-sliding-glass':
        drawSlidingPanels(sx, sy, ex, ey, nx, ny, halfThick, 2, '#3f3f46', '#f4f4f5')
        break
      case 'door-sliding-glass-4p':
        drawSlidingPanels(sx, sy, ex, ey, nx, ny, halfThick, 4, '#3f3f46', '#f4f4f5')
        break
      case 'door-sliding-interior': {
        const offset = halfThick + 3.5
        ctx.beginPath()
        ctx.moveTo(sx + nx * offset, sy + ny * offset)
        ctx.lineTo(ex + nx * offset, ey + ny * offset)
        ctx.strokeStyle = '#27272a'
        ctx.lineWidth = 4
        ctx.lineCap = 'round'
        ctx.stroke()
        drawEndCap(sx, sy, nx, ny, halfThick)
        drawEndCap(ex, ey, nx, ny, halfThick)
        break
      }
      case 'door-swing': {
        drawEndCap(sx, sy, nx, ny, halfThick)
        drawEndCap(ex, ey, nx, ny, halfThick)
        if (opening.door) {
          drawSwingLeaf(opening.door, '#27272a', '#71717a', 3.2)
        }
        break
      }
      case 'window-vitrine':
      case 'window-balcony':
      case 'window-partition':
        drawGlazedBand(sx, sy, ex, ey, nx, ny, halfThick, '#e4e4e7', '#3f3f46')
        break
      case 'window-awning':
        drawGlazedBand(sx, sy, ex, ey, nx, ny, halfThick, '#d4d4d8', '#52525b')
        break
      default:
        drawSlidingPanels(sx, sy, ex, ey, nx, ny, halfThick, 2, '#3f3f46', '#f4f4f5')
        break
    }
  }

  // 4. Exterior dimension callouts (Width on top, Depth on left)
  const dimColor = '#475569'
  ctx.strokeStyle = dimColor
  ctx.fillStyle = dimColor
  ctx.lineWidth = 1.6
  ctx.font = '600 18px system-ui, -apple-system, sans-serif'

  const topY = offsetY - 38
  const x0 = toX(bounds.minX)
  const x1 = toX(bounds.maxX)
  ctx.beginPath()
  ctx.moveTo(x0, topY)
  ctx.lineTo(x1, topY)
  ctx.moveTo(x0, topY - 8)
  ctx.lineTo(x0, offsetY - 12)
  ctx.moveTo(x1, topY - 8)
  ctx.lineTo(x1, offsetY - 12)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.fillText(`${fmtPt(bounds.widthCm / 100, 2)} m`, (x0 + x1) / 2, topY - 6)

  const leftX = offsetX - 42
  const y0 = toY(bounds.minZ)
  const y1 = toY(bounds.maxZ)
  ctx.beginPath()
  ctx.moveTo(leftX, y0)
  ctx.lineTo(leftX, y1)
  ctx.moveTo(leftX - 8, y0)
  ctx.lineTo(offsetX - 12, y0)
  ctx.moveTo(leftX - 8, y1)
  ctx.lineTo(offsetX - 12, y1)
  ctx.stroke()

  ctx.save()
  ctx.translate(leftX - 10, (y0 + y1) / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.fillText(`${fmtPt(bounds.depthCm / 100, 2)} m`, 0, 0)
  ctx.restore()

  // 5. Compact architectural CAD legend at bottom
  const legendItems = [
    { color: '#18181b', label: 'Parede', kind: 'line' },
    { color: '#27272a', label: 'Porta / Esquadria', kind: 'line' },
    { color: '#52525b', label: 'Janela / Vidro', kind: 'band' },
    { color: '#a1a1aa', label: 'Maxim-ar (jateado)', kind: 'band' }
  ]
  const legendY = height - 28
  ctx.font = '500 15px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'

  let lx = width / 2 - 420
  for (const item of legendItems) {
    ctx.strokeStyle = item.color
    ctx.lineWidth = item.kind === 'band' ? 7 : 4
    ctx.beginPath()
    ctx.moveTo(lx, legendY)
    ctx.lineTo(lx + 24, legendY)
    ctx.stroke()

    ctx.fillStyle = '#475569'
    ctx.fillText(item.label, lx + 32, legendY)
    lx += ctx.measureText(item.label).width + 66
  }

  return canvas
}

function createOffscreen3DRenderer(width: number, height: number): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  })
  renderer.setSize(width, height, false)
  renderer.setPixelRatio(1)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0xffffff, 1)
  return renderer
}

/**
 * Render a crisp architectural 3D maquete perspective directly from the template's
 * real geometry & procedural doors/windows (watertight, CORS-free).
 */
export function renderTemplate3DDataUrl(
  renderer: THREE.WebGLRenderer,
  template: ApartmentTemplate,
  width = 1200,
  height = 780
): string {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0xffffff)

  const camera = new THREE.PerspectiveCamera(34, width / height, 10, 12000)

  // Balanced neutral studio lighting so colors of the 3D model stay natural on pure white
  const hemi = new THREE.HemisphereLight(0xffffff, 0xe5e5e5, 1.35)
  hemi.position.set(0, 1200, 0)
  scene.add(hemi)

  const key = new THREE.DirectionalLight(0xffffff, 1.1)
  key.position.set(900, 1400, 1050)
  scene.add(key)

  const fill = new THREE.DirectionalLight(0xffffff, 0.45)
  fill.position.set(-1000, 650, -700)
  scene.add(fill)

  const built = buildArGroupFromSerialized(template.data)
  // Soften the radial contact shadow for a clean white/light studio print look
  built.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial && obj.material.transparent) {
      obj.material.opacity = 0.28
    }
  })

  // Center at origin and rotate into flattering 3/4 facade view
  const pivot = new THREE.Group()
  // Comércio & Casa 3Q look best showing front facade openings toward the camera
  const yaw = template.category === 'comercio' ? Math.PI * 0.16 : Math.PI * 0.21
  pivot.rotation.y = yaw
  pivot.add(built.root)
  scene.add(pivot)

  // Fit exact rotated bounding box inside camera FOV
  const box = new THREE.Box3().setFromObject(pivot)
  const size = new THREE.Vector3()
  const center = new THREE.Vector3()
  box.getSize(size)
  box.getCenter(center)

  const vFov = (camera.fov * Math.PI) / 180
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect)
  const diag = Math.hypot(size.x, size.z)
  const distV = (Math.max(diag * 0.56, size.y * 2.15)) / Math.tan(vFov / 2)
  const distH = (size.x * 0.78) / Math.tan(hFov / 2)
  const dist = Math.max(distV, distH) * 0.72

  const pitch = 0.66
  camera.position.set(
    center.x,
    center.y + Math.sin(pitch) * dist + size.y * 0.16,
    center.z + Math.cos(pitch) * dist
  )
  camera.lookAt(center.x, center.y - size.y * 0.06, center.z)

  renderer.render(scene, camera)
  const dataUrl = renderer.domElement.toDataURL('image/jpeg', 0.92)

  disposeArGroup(built.root)
  return dataUrl
}

function ensureWhitePage(doc: jsPDF) {
  doc.setFillColor(...WHITE)
  doc.rect(0, 0, PDF_W, PDF_H, 'F')
}

function drawRule(doc: jsPDF, x1: number, x2: number, y: number, width = 0.25) {
  doc.setDrawColor(...BLACK)
  doc.setLineWidth(width)
  doc.line(x1, y, x2, y)
}

function drawSectionHeading(doc: jsPDF, x: number, y: number, w: number, label: string) {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.4)
  doc.setTextColor(...BLACK)
  doc.text(label.toUpperCase(), x, y)
  drawRule(doc, x, x + w, y + 1.8, 0.25)
}

function drawPageFooter(doc: jsPDF, pageNum: number, totalPages: number, rightLabel?: string) {
  const y = PDF_H - 7
  drawRule(doc, MARGIN, PDF_W - MARGIN, y - 3.6, 0.2)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.2)
  doc.setTextColor(...BLACK)
  doc.text('Imobiliária 3D  |  Catálogo Técnico de Plantas 2D / 3D', MARGIN, y)

  doc.setFont('helvetica', 'bold')
  doc.text(rightLabel ?? `Página ${pageNum} de ${totalPages}`, PDF_W - MARGIN, y, {
    align: 'right'
  })
}

function drawCoverPage(
  doc: jsPDF,
  templates: ApartmentTemplate[],
  previews3D: Map<string, string>,
  summaries: Map<string, TemplateTechnicalSummary>,
  totalPages: number
) {
  ensureWhitePage(doc)

  // Plain editorial header (black text on white background)
  const today = new Date().toLocaleDateString('pt-BR')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(...BLACK)
  doc.text('DOSSIÊ ARQUITETÔNICO  |  2D, 3D E RECOMENDAÇÕES', MARGIN, 14)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.text(`Gerado em ${today}`, PDF_W - MARGIN, 14, { align: 'right' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(21)
  doc.text('Catálogo Técnico de Plantas', MARGIN, 23)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.text(
    'Modelo pronto e mobiliado com esquadrias especificadas, áreas reais e recomendações de layout.',
    MARGIN,
    29
  )

  drawRule(doc, MARGIN, PDF_W - MARGIN, 33, 0.45)

  // 4-column plain image + text strip (no cards, no borders, no fills)
  const gridY = 39
  const gap = 6
  const itemW = (CONTENT_W - gap * 3) / 4
  const imgH = itemW * (780 / 1200)

  templates.slice(0, 4).forEach((tpl, idx) => {
    const x = MARGIN + idx * (itemW + gap)
    const sum = summaries.get(tpl.id)!
    const img3d = previews3D.get(tpl.id)

    if (img3d) {
      doc.addImage(img3d, 'JPEG', x, gridY, itemW, imgH)
    }

    const ty = gridY + imgH + 5.2
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.8)
    doc.setTextColor(...BLACK)
    doc.text(tpl.categoryLabel.toUpperCase(), x, ty)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.2)
    doc.text(tpl.title, x, ty + 4.8, { maxWidth: itemW })

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.text(`${tpl.totalArea}  |  ${sum.dimsLabel}`, x, ty + 9.4)
    doc.text(`${sum.totalDoors} portas  |  ${sum.totalWindows} janelas`, x, ty + 13.4)
  })

  // Plain Comparative Summary Table (zero fills, only horizontal rules)
  const tableY = 112
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(...BLACK)
  doc.text('Quadro Comparativo dos Templates', MARGIN, tableY)

  const matrix = buildComparativeMatrix(templates)
  const cols = [
    { label: 'Template', w: 52, align: 'left' as const },
    { label: 'Área', w: 20, align: 'right' as const },
    { label: 'Dim. Ext.', w: 28, align: 'center' as const },
    { label: 'Amb.', w: 13, align: 'center' as const },
    { label: 'Portas', w: 15, align: 'center' as const },
    { label: 'Janelas', w: 15, align: 'center' as const },
    { label: 'Perfil Ideal / Destaque', w: CONTENT_W - 143, align: 'left' as const }
  ]

  let tx = MARGIN
  const headerY = tableY + 6.5
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(...BLACK)
  for (const col of cols) {
    const px = col.align === 'right' ? tx + col.w - 1.5 : col.align === 'center' ? tx + col.w / 2 : tx
    doc.text(col.label, px, headerY, { align: col.align })
    tx += col.w
  }
  drawRule(doc, MARGIN, PDF_W - MARGIN, headerY + 2, 0.4)

  const rowH = 13.5
  matrix.forEach((row, rIdx) => {
    const ry = headerY + 2 + rIdx * rowH

    let cx = MARGIN
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.1)
    doc.setTextColor(...BLACK)
    doc.text(row.title, cx, ry + 5.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text(row.categoryLabel, cx, ry + 9.5)
    cx += cols[0].w

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.text(row.totalArea, cx + cols[1].w - 1.5, ry + 7.2, { align: 'right' })
    cx += cols[1].w

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.6)
    doc.text(row.dimsLabel, cx + cols[2].w / 2, ry + 7.2, { align: 'center' })
    cx += cols[2].w

    doc.text(String(row.roomsCount), cx + cols[3].w / 2, ry + 7.2, { align: 'center' })
    cx += cols[3].w
    doc.text(String(row.doorsCount), cx + cols[4].w / 2, ry + 7.2, { align: 'center' })
    cx += cols[4].w
    doc.text(String(row.windowsCount), cx + cols[5].w / 2, ry + 7.2, { align: 'center' })
    cx += cols[5].w

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.6)
    doc.text(row.highlight, cx, ry + 5.2, { maxWidth: cols[6].w })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.9)
    doc.text(doc.splitTextToSize(row.idealFor, cols[6].w).slice(0, 2), cx, ry + 9.2)

    drawRule(doc, MARGIN, PDF_W - MARGIN, ry + rowH, 0.15)
  })

  // Plain editorial reading note (no tinted box)
  const noteY = 185
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.8)
  doc.setTextColor(...BLACK)
  doc.text('Como usar este catálogo:', MARGIN, noteY)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.6)
  doc.text(
    doc.splitTextToSize(
      'As páginas 2 a 5 trazem a planta baixa 2D cotada e a maquete 3D de cada template, junto às áreas, esquadrias e recomendações. A página 6 resume a escolha ideal por perfil e a justificativa técnica das aberturas.',
      CONTENT_W - 36
    ),
    MARGIN + 36,
    noteY
  )

  drawPageFooter(doc, 1, totalPages, `Página 1 de ${totalPages}`)
}

function drawTemplateSheetPage(
  doc: jsPDF,
  template: ApartmentTemplate,
  img2D: string,
  img3D: string,
  summary: TemplateTechnicalSummary,
  pageNum: number,
  totalPages: number,
  sheetNumber: number
) {
  ensureWhitePage(doc)

  // Plain editorial header (zero dark bands or badge boxes)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.2)
  doc.setTextColor(...BLACK)
  doc.text(`PRANCHA 0${sheetNumber}  |  ${template.categoryLabel.toUpperCase()}`, MARGIN, 12.5)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.text(template.title, MARGIN, 20)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text(template.subtitle, MARGIN, 25)

  // Right-aligned plain text metrics (no boxes)
  const dimsRight = PDF_W - MARGIN
  const areaRight = dimsRight - 42

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.8)
  doc.text('ÁREA TOTAL', areaRight, 12.5, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(template.totalArea, areaRight, 18.8, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.8)
  doc.text('DIMENSÕES EXTERNAS', dimsRight, 12.5, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.text(summary.dimsLabel, dimsRight, 18.8, { align: 'right' })

  drawRule(doc, MARGIN, PDF_W - MARGIN, 29, 0.45)

  // Main dual-view images placed directly on pure white (no panel frames)
  const gap = 7
  const imgW = (CONTENT_W - gap) / 2
  const imgH = imgW * (780 / 1200)
  const labelY = 34.5
  const imgY = 36.5

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.2)
  doc.setTextColor(...BLACK)
  doc.text('PLANTA BAIXA 2D (COTADA E ESQUADRIAS)', MARGIN, labelY)
  doc.addImage(img2D, 'PNG', MARGIN, imgY, imgW, imgH)

  const rightX = MARGIN + imgW + gap
  doc.text('PERSPECTIVA 3D (MAQUETE REAL)', rightX, labelY)
  doc.addImage(img3D, 'JPEG', rightX, imgY, imgW, imgH)

  // Bottom 3 borderless typographic columns (zero cards, zero fills, zero colored dots)
  const colY = 128.5
  const bottomRuleY = 184.5
  const totalTextY = 189
  const colGap = 7
  const col1W = 68
  const col2W = 94
  const col3W = CONTENT_W - col1W - col2W - colGap * 2

  // Column 1: Room Areas
  drawSectionHeading(doc, MARGIN, colY, col1W, `Áreas dos ambientes (${template.rooms.length})`)
  let ry = colY + 6.5
  const roomLineStep = Math.min(5.0, (bottomRuleY - 2.5 - ry) / Math.max(template.rooms.length, 1))
  doc.setFontSize(7.2)
  doc.setTextColor(...BLACK)
  template.rooms.forEach((room) => {
    doc.setFont('helvetica', 'normal')
    doc.text(room.name, MARGIN, ry)
    doc.setFont('helvetica', 'bold')
    doc.text(room.area, MARGIN + col1W, ry, { align: 'right' })
    ry += roomLineStep
  })
  drawRule(doc, MARGIN, MARGIN + col1W, bottomRuleY, 0.2)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.6)
  doc.text('Total', MARGIN, totalTextY)
  doc.text(template.totalArea, MARGIN + col1W, totalTextY, { align: 'right' })

  // Column 2: Real Openings Schedule
  const col2X = MARGIN + col1W + colGap
  drawSectionHeading(
    doc,
    col2X,
    colY,
    col2W,
    `Esquadrias (${summary.totalDoors} portas | ${summary.totalWindows} janelas)`
  )
  const rows = summary.openingsSchedule.slice(0, 10)
  let oy = colY + 6.5
  const oStep = Math.min(4.9, (bottomRuleY - 2.5 - oy) / Math.max(rows.length, 1))
  doc.setFontSize(6.9)
  doc.setTextColor(...BLACK)
  rows.forEach((row) => {
    doc.setFont('helvetica', 'normal')
    doc.text(`${row.qty}x ${row.label}`, col2X, oy)
    doc.setFont('helvetica', 'bold')
    doc.text(row.dimsLabel, col2X + col2W, oy, { align: 'right' })
    oy += oStep
  })
  drawRule(doc, col2X, col2X + col2W, bottomRuleY, 0.2)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.7)
  if (summary.openingsSchedule.length > 10) {
    doc.text(
      `+ ${summary.openingsSchedule.length - 10} especificação(ões) adicional(is) no modelo`,
      col2X,
      totalTextY
    )
  } else {
    doc.text(`Área envidraçada linear: ${fmtPt(summary.glazingLinearM, 1)} m`, col2X, totalTextY)
  }

  // Column 3: Recommendations & Project Rationale (plain text)
  const col3X = col2X + col2W + colGap
  drawSectionHeading(doc, col3X, colY, col3W, 'Recomendações e projeto')

  let ny = colY + 6.5
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.1)
  doc.setTextColor(...BLACK)
  doc.text('Ideal para:', col3X, ny)
  ny += 3.5
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  const idealLines = doc.splitTextToSize(template.idealFor, col3W)
  doc.text(idealLines, col3X, ny)
  ny += idealLines.length * 3.2 + 3.2

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.1)
  doc.text('Pontos fortes e recomendações:', col3X, ny)
  ny += 3.6

  const combinedNotes = [
    ...template.recommendations,
    ...summary.openingRationale.slice(0, 1)
  ].slice(0, 4)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.8)
  for (const note of combinedNotes) {
    if (ny > 191) break
    const wrapped = doc.splitTextToSize(`- ${note}`, col3W)
    doc.text(wrapped, col3X, ny)
    ny += wrapped.length * 3.05 + 1.8
  }

  drawPageFooter(doc, pageNum, totalPages, `Prancha 0${sheetNumber}  |  Página ${pageNum} de ${totalPages}`)
}

function drawRecommendationsPage(
  doc: jsPDF,
  templates: ApartmentTemplate[],
  pageNum: number,
  totalPages: number
) {
  ensureWhitePage(doc)

  // Plain editorial header (zero dark bands)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.2)
  doc.setTextColor(...BLACK)
  doc.text('GUIA CONSULTIVO  |  JUSTIFICATIVA TÉCNICA', MARGIN, 12.5)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.text('Recomendações de Uso e Escolha das Esquadrias', MARGIN, 20)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text(
    'Como orientar o cliente na escolha da planta ideal e o porquê de cada porta, janela e fachada.',
    MARGIN,
    25
  )

  drawRule(doc, MARGIN, PDF_W - MARGIN, 29, 0.45)

  // Section 1: 4 borderless text columns (no cards, no borders, no fills)
  const sec1Y = 36
  const gap = 6
  const colW = (CONTENT_W - gap * 3) / 4

  templates.slice(0, 4).forEach((tpl, idx) => {
    const x = MARGIN + idx * (colW + gap)
    drawSectionHeading(doc, x, sec1Y, colW, `${tpl.categoryLabel} (${tpl.totalArea})`)

    let ty = sec1Y + 6.5
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.9)
    doc.setTextColor(...BLACK)
    doc.text('Quando recomendar:', x, ty)
    ty += 3.4

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.9)
    const idealLines = doc.splitTextToSize(tpl.idealFor, colW).slice(0, 4)
    doc.text(idealLines, x, ty)
    ty += idealLines.length * 3.15 + 3.0

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.9)
    doc.text('Principal dica:', x, ty)
    ty += 3.4

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.9)
    const recLines = doc.splitTextToSize(tpl.recommendations[0] ?? tpl.subtitle, colW).slice(0, 5)
    doc.text(recLines, x, ty)
  })

  // Section 2: Plain Opening Rationale Table (only horizontal black rules)
  const guideY = 82
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(...BLACK)
  doc.text('Por que estas portas e janelas foram escolhidas', MARGIN, guideY)

  const guide = buildOpeningGuideEntries()
  const gCols = [
    { label: 'Esquadria / Abertura', w: 66 },
    { label: 'Medida Típica', w: 34 },
    { label: 'Aplicada em', w: 50 },
    { label: 'Justificativa Arquitetônica', w: CONTENT_W - 150 }
  ]

  const gHeadY = guideY + 6.2
  let gx = MARGIN
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(...BLACK)
  for (const col of gCols) {
    doc.text(col.label, gx, gHeadY)
    gx += col.w
  }
  drawRule(doc, MARGIN, PDF_W - MARGIN, gHeadY + 2, 0.4)

  const gRowH = 12.6
  guide.forEach((entry, rIdx) => {
    const ry = gHeadY + 2 + rIdx * gRowH

    let cx = MARGIN
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.6)
    doc.setTextColor(...BLACK)
    doc.text(doc.splitTextToSize(entry.title, gCols[0].w - 4), cx, ry + 5.1)
    cx += gCols[0].w

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.3)
    doc.text(entry.dimensions, cx, ry + 5.1)
    cx += gCols[1].w

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.text(doc.splitTextToSize(entry.appliedIn, gCols[2].w - 4), cx, ry + 5.1)
    cx += gCols[2].w

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.text(doc.splitTextToSize(entry.whyItMakesSense, gCols[3].w), cx, ry + 5.1)

    drawRule(doc, MARGIN, PDF_W - MARGIN, ry + gRowH, 0.15)
  })

  // Section 3: Plain 3-column Next Steps text (no dark banner, no circles)
  const nextY = 175
  drawSectionHeading(doc, MARGIN, nextY, CONTENT_W, 'Próximos passos no editor 2D e 3D')

  const steps = [
    {
      num: '1.',
      title: 'Ajuste no 2D',
      body: 'Abra o template e personalize medidas de paredes, portas e janelas.'
    },
    {
      num: '2.',
      title: 'Refine o layout no 3D',
      body: 'Mova ou adicione móveis e acabamentos para apresentar a proposta final.'
    },
    {
      num: '3.',
      title: 'Compartilhe o projeto',
      body: 'Exporte o PDF técnico com planta 2D cotada, vista 3D e recomendações.'
    }
  ]
  const stepGap = 8
  const stepW = (CONTENT_W - stepGap * 2) / 3
  steps.forEach((step, idx) => {
    const sx = MARGIN + idx * (stepW + stepGap)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.8)
    doc.setTextColor(...BLACK)
    doc.text(`${step.num} ${step.title}`, sx, nextY + 6.8)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.0)
    doc.text(doc.splitTextToSize(step.body, stepW), sx, nextY + 10.6)
  })

  drawPageFooter(doc, pageNum, totalPages, `Página ${pageNum} de ${totalPages}`)
}

export interface GenerateTemplatesPdfOptions {
  /** Subset of templates to include; defaults to all 4 APARTMENT_TEMPLATES */
  templates?: ApartmentTemplate[]
  /** Optional progress callback for UI buttons */
  onProgress?: (label: string, percent: number) => void
  /** Automatically trigger browser file download (defaults to true) */
  download?: boolean
}

export interface GeneratedPdfResult {
  blob: Blob
  filename: string
  pageCount: number
}

/**
 * Generate a complete executive Landscape A4 PDF featuring real 2D CAD floorplans,
 * real 3D maquete renders, room areas, exact openings schedules, and tailored
 * architectural recommendations.
 */
export async function generateTemplatesPdf(
  options: GenerateTemplatesPdfOptions = {}
): Promise<GeneratedPdfResult> {
  const templates = options.templates && options.templates.length > 0
    ? options.templates
    : APARTMENT_TEMPLATES
  const isFullCatalog = templates.length > 1
  const totalPages = isFullCatalog ? templates.length + 2 : 1
  const onProgress = options.onProgress

  onProgress?.('Preparando renderizador 3D...', 5)

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true
  })

  const renderW = 1200
  const renderH = 780
  let renderer: THREE.WebGLRenderer | null = null

  const images2D = new Map<string, string>()
  const images3D = new Map<string, string>()
  const summaries = new Map<string, TemplateTechnicalSummary>()

  try {
    renderer = createOffscreen3DRenderer(renderW, renderH)

    for (let i = 0; i < templates.length; i++) {
      const tpl = templates[i]
      const pctBase = 10 + Math.round((i / templates.length) * 72)
      onProgress?.(`Renderizando ${tpl.categoryLabel} (${i + 1}/${templates.length})...`, pctBase)

      // Yield briefly so UI spinner/progress text paints smoothly
      await new Promise((resolve) => setTimeout(resolve, 20))

      const c2d = renderTemplate2DCanvas(tpl, renderW, renderH)
      images2D.set(tpl.id, c2d.toDataURL('image/png'))

      const d3d = renderTemplate3DDataUrl(renderer, tpl, renderW, renderH)
      images3D.set(tpl.id, d3d)

      summaries.set(tpl.id, summarizeTemplateOpenings(tpl))
    }
  } finally {
    if (renderer) {
      renderer.dispose()
      renderer = null
    }
  }

  onProgress?.('Montando páginas do PDF...', 88)

  if (isFullCatalog) {
    drawCoverPage(doc, templates, images3D, summaries, totalPages)

    templates.forEach((tpl, idx) => {
      doc.addPage('a4', 'landscape')
      drawTemplateSheetPage(
        doc,
        tpl,
        images2D.get(tpl.id)!,
        images3D.get(tpl.id)!,
        summaries.get(tpl.id)!,
        idx + 2,
        totalPages,
        idx + 1
      )
    })

    doc.addPage('a4', 'landscape')
    drawRecommendationsPage(doc, templates, totalPages, totalPages)
  } else {
    const tpl = templates[0]
    drawTemplateSheetPage(
      doc,
      tpl,
      images2D.get(tpl.id)!,
      images3D.get(tpl.id)!,
      summaries.get(tpl.id)!,
      1,
      1,
      1
    )
  }

  const filename = isFullCatalog
    ? 'catalogo-templates-2d-3d.pdf'
    : `template-${templates[0].id}-2d-3d.pdf`

  const blob = doc.output('blob')
  if (options.download !== false) {
    doc.save(filename)
  }

  onProgress?.('PDF pronto!', 100)
  return { blob, filename, pageCount: totalPages }
}

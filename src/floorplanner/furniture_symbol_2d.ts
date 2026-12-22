import { getFurnitureDefinition, type FurnitureSymbol2D } from '../loaders/furniture_catalog'

export interface DrawFurniture2DInput {
  x: number
  z: number
  rotation: number
  scaleX?: number
  scaleZ?: number
  modelUrl?: string
  widthCm?: number
  depthCm?: number
}

/**
 * Render a minimalist neutral architectural top-down CAD symbol for a furniture item
 * in local coordinates centered at (0,0), with front facing +Z before rotation.
 * Note: Three.js positive rotation.y maps local (lx, lz) -> (lx*cos + lz*sin, -lx*sin + lz*cos),
 * which corresponds to canvas transform rotate(-rotation).
 */
export function drawFurnitureSymbol2D(
  ctx: CanvasRenderingContext2D,
  item: DrawFurniture2DInput,
  toScreenX: (wx: number) => number,
  toScreenY: (wz: number) => number,
  pxPerCm: number
): void {
  const def = getFurnitureDefinition(item.modelUrl)
  const wCm = (def?.widthCm ?? item.widthCm ?? 60) * (item.scaleX ?? 1)
  const dCm = (def?.depthCm ?? item.depthCm ?? 60) * (item.scaleZ ?? 1)
  const symbol: FurnitureSymbol2D = def?.symbol2D ?? 'table'

  const w = wCm * pxPerCm
  const d = dCm * pxPerCm
  if (w < 3 && d < 3) return

  const cx = toScreenX(item.x)
  const cy = toScreenY(item.z)

  ctx.save()
  ctx.translate(cx, cy)
  // Three.js rotation.y: +theta rotates +Z toward +X (counter-clockwise on X-Z screen where +Z is down)
  ctx.rotate(-item.rotation)

  const hw = w / 2
  const hd = d / 2
  const fillLight = '#ffffff'
  const fillSoft = '#ededed'
  const fillRug = '#f1f1f0'
  const stroke = '#52525b'
  const strokeMuted = '#8a8a8e'
  const lw = Math.max(0.85, Math.min(1.4, pxPerCm * 1.4))

  ctx.lineWidth = lw
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  const drawRect = (rx: number, ry: number, rw: number, rd: number, fill?: string, strokeCol = stroke) => {
    ctx.beginPath()
    ctx.rect(rx, ry, rw, rd)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.strokeStyle = strokeCol
    ctx.stroke()
  }

  switch (symbol) {
    case 'rug':
      drawRect(-hw, -hd, w, d, fillRug, '#d4d4d8')
      ctx.strokeStyle = '#d4d4d8'
      ctx.setLineDash([4, 4])
      ctx.strokeRect(-hw + 3, -hd + 3, Math.max(0, w - 6), Math.max(0, d - 6))
      ctx.setLineDash([])
      break
    case 'bed': {
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      // Headboard bar at back (-hd)
      drawRect(-hw, -hd, w, d * 0.06, '#3f3f46', '#262626')
      // Pillows
      const isDouble = wCm > 130
      if (isDouble) {
        drawRect(-hw * 0.86, -hd + d * 0.09, hw * 0.78, d * 0.19, fillSoft, strokeMuted)
        drawRect(hw * 0.08, -hd + d * 0.09, hw * 0.78, d * 0.19, fillSoft, strokeMuted)
      } else {
        drawRect(-hw * 0.7, -hd + d * 0.09, w * 0.7, d * 0.19, fillSoft, strokeMuted)
      }
      // Folded blanket line
      drawRect(-hw, hd * 0.25, w, hd * 0.75, fillSoft, strokeMuted)
      break
    }
    case 'sofa': {
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      // Backrest (-hd)
      drawRect(-hw, -hd, w, d * 0.24, fillSoft, stroke)
      // Armrests
      drawRect(-hw, -hd, w * 0.08, d, fillSoft, stroke)
      drawRect(hw - w * 0.08, -hd, w * 0.08, d, fillSoft, stroke)
      // Seat cushion divisions
      const innerW = w * 0.84
      for (let i = 1; i < 3; i++) {
        const sx = -innerW / 2 + (innerW / 3) * i
        ctx.beginPath()
        ctx.moveTo(sx, -hd + d * 0.24)
        ctx.lineTo(sx, hd)
        ctx.strokeStyle = strokeMuted
        ctx.stroke()
      }
      break
    }
    case 'armchair':
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      drawRect(-hw, -hd, w, d * 0.24, fillSoft, stroke)
      drawRect(-hw, -hd, w * 0.14, d, fillSoft, stroke)
      drawRect(hw - w * 0.14, -hd, w * 0.14, d, fillSoft, stroke)
      break
    case 'wardrobe':
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      // Diagonal architectural wardrobe cross lines
      ctx.beginPath()
      ctx.moveTo(-hw, -hd)
      ctx.lineTo(hw, hd)
      ctx.moveTo(hw, -hd)
      ctx.lineTo(-hw, hd)
      ctx.strokeStyle = strokeMuted
      ctx.lineWidth = Math.max(0.65, lw * 0.75)
      ctx.stroke()
      break
    case 'kitchen-sink':
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      // Sink basin
      drawRect(-hw * 0.12, -hd * 0.65, w * 0.34, d * 0.68, fillSoft, stroke)
      ctx.beginPath()
      ctx.arc(hw * 0.22, -hd * 0.3, Math.max(1.5, Math.min(w, d) * 0.07), 0, Math.PI * 2)
      ctx.fillStyle = stroke
      ctx.fill()
      break
    case 'stove': {
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      const r = Math.min(w, d) * 0.15
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          ctx.beginPath()
          ctx.arc(sx * hw * 0.45, sz * hd * 0.42, r, 0, Math.PI * 2)
          ctx.strokeStyle = stroke
          ctx.stroke()
        }
      }
      break
    }
    case 'fridge':
      drawRect(-hw, -hd, w, d, fillSoft, stroke)
      ctx.beginPath()
      ctx.moveTo(-hw, hd - 2)
      ctx.lineTo(hw, hd - 2)
      ctx.strokeStyle = '#262626'
      ctx.lineWidth = lw * 1.4
      ctx.stroke()
      break
    case 'shower':
      drawRect(-hw, -hd, w, d, '#f5f5f4', stroke)
      ctx.beginPath()
      ctx.moveTo(-hw, -hd)
      ctx.lineTo(hw, hd)
      ctx.moveTo(hw, -hd)
      ctx.lineTo(-hw, hd)
      ctx.strokeStyle = '#a1a1aa'
      ctx.lineWidth = Math.max(0.65, lw * 0.75)
      ctx.stroke()
      // Glass rail edge on front (+hd)
      ctx.beginPath()
      ctx.moveTo(-hw, hd)
      ctx.lineTo(hw, hd)
      ctx.strokeStyle = '#262626'
      ctx.lineWidth = lw * 1.8
      ctx.stroke()
      break
    case 'toilet':
      // Rear cistern
      drawRect(-hw * 0.9, -hd, w * 0.9, d * 0.3, fillLight, stroke)
      // Oval bowl
      ctx.beginPath()
      ctx.ellipse(0, hd * 0.24, hw * 0.78, hd * 0.66, 0, 0, Math.PI * 2)
      ctx.fillStyle = fillLight
      ctx.fill()
      ctx.strokeStyle = stroke
      ctx.stroke()
      break
    case 'vanity':
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      ctx.beginPath()
      ctx.arc(0, hd * 0.05, Math.min(w, d) * 0.32, 0, Math.PI * 2)
      ctx.fillStyle = fillSoft
      ctx.fill()
      ctx.strokeStyle = strokeMuted
      ctx.stroke()
      break
    case 'washer':
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      ctx.beginPath()
      ctx.arc(0, 0, Math.min(w, d) * 0.32, 0, Math.PI * 2)
      ctx.strokeStyle = strokeMuted
      ctx.stroke()
      // Front door strip (+hd)
      ctx.beginPath()
      ctx.moveTo(-hw * 0.7, hd * 0.85)
      ctx.lineTo(hw * 0.7, hd * 0.85)
      ctx.strokeStyle = stroke
      ctx.stroke()
      break
    case 'tank':
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      drawRect(-hw * 0.76, -hd * 0.62, w * 0.76, d * 0.68, fillSoft, strokeMuted)
      break
    case 'grill':
      drawRect(-hw, -hd, w, d, fillSoft, stroke)
      drawRect(-hw * 0.72, -hd * 0.55, w * 0.72, d * 0.62, fillLight, stroke)
      for (const gx of [-0.42, -0.14, 0.14, 0.42]) {
        ctx.beginPath()
        ctx.moveTo(hw * gx, -hd * 0.55)
        ctx.lineTo(hw * gx, hd * 0.07)
        ctx.strokeStyle = strokeMuted
        ctx.stroke()
      }
      break
    case 'plant':
      ctx.beginPath()
      ctx.arc(0, 0, Math.min(hw, hd) * 0.92, 0, Math.PI * 2)
      ctx.fillStyle = '#e6eae6'
      ctx.fill()
      ctx.strokeStyle = '#52525b'
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(0, 0, Math.min(hw, hd) * 0.42, 0, Math.PI * 2)
      ctx.strokeStyle = '#71717a'
      ctx.stroke()
      break
    case 'desk':
    case 'console':
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      ctx.beginPath()
      ctx.moveTo(-hw, -hd * 0.35)
      ctx.lineTo(hw, -hd * 0.35)
      ctx.strokeStyle = strokeMuted
      ctx.stroke()
      break
    case 'chair':
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      drawRect(-hw, -hd, w, d * 0.22, fillSoft, stroke)
      break
    case 'round':
      ctx.beginPath()
      ctx.arc(0, 0, Math.min(hw, hd), 0, Math.PI * 2)
      ctx.fillStyle = fillLight
      ctx.fill()
      ctx.strokeStyle = stroke
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(0, 0, Math.min(hw, hd) * 0.22, 0, Math.PI * 2)
      ctx.strokeStyle = strokeMuted
      ctx.stroke()
      break
    case 'corner-sofa': {
      // three seats along the back, a chaise coming forward on the right
      const seatDepth = d * 0.53
      const chaise = w * 0.37
      ctx.beginPath()
      ctx.moveTo(-hw, -hd)
      ctx.lineTo(hw, -hd)
      ctx.lineTo(hw, hd)
      ctx.lineTo(hw - chaise, hd)
      ctx.lineTo(hw - chaise, -hd + seatDepth)
      ctx.lineTo(-hw, -hd + seatDepth)
      ctx.closePath()
      ctx.fillStyle = fillLight
      ctx.fill()
      ctx.strokeStyle = stroke
      ctx.stroke()
      drawRect(-hw, -hd, w, d * 0.11, fillSoft, stroke)
      drawRect(-hw, -hd, w * 0.07, seatDepth, fillSoft, stroke)
      drawRect(hw - w * 0.07, -hd, w * 0.07, d, fillSoft, stroke)
      break
    }
    case 'nightstand':
    case 'table':
    default:
      drawRect(-hw, -hd, w, d, fillLight, stroke)
      break
  }

  ctx.restore()
}

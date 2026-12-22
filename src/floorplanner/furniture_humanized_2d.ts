import { getFurnitureDefinition, type FurnitureSymbol2D } from '../loaders/furniture_catalog'
import type { DrawFurniture2DInput } from './furniture_symbol_2d'

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function drawDropShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  offsetX = 2.5,
  offsetY = 3.5,
  alpha = 0.22
) {
  ctx.save()
  ctx.shadowColor = `rgba(26, 24, 22, ${alpha})`
  ctx.shadowBlur = Math.max(4, Math.min(14, Math.max(w, h) * 0.14))
  ctx.shadowOffsetX = offsetX
  ctx.shadowOffsetY = offsetY
  ctx.fillStyle = 'rgba(0,0,0,0.001)'
  roundRectPath(ctx, x, y, w, h, r)
  ctx.fill()
  ctx.restore()
}

function drawWoodTop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  light = '#c8a883',
  dark = '#9d7956'
) {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h)
  grad.addColorStop(0, light)
  grad.addColorStop(0.55, '#b8946d')
  grad.addColorStop(1, dark)
  roundRectPath(ctx, x, y, w, h, r)
  ctx.fillStyle = grad
  ctx.fill()

  ctx.save()
  roundRectPath(ctx, x, y, w, h, r)
  ctx.clip()
  ctx.strokeStyle = 'rgba(72, 48, 28, 0.16)'
  ctx.lineWidth = 0.7
  const lines = Math.max(3, Math.floor(Math.min(h, 60) / 5))
  for (let i = 1; i < lines; i++) {
    const gy = y + (h / lines) * i
    ctx.beginPath()
    ctx.moveTo(x, gy)
    ctx.quadraticCurveTo(x + w * 0.5, gy + (i % 2 === 0 ? 1.5 : -1.5), x + w, gy)
    ctx.stroke()
  }
  ctx.restore()

  roundRectPath(ctx, x, y, w, h, r)
  ctx.strokeStyle = 'rgba(70, 48, 30, 0.42)'
  ctx.lineWidth = 0.9
  ctx.stroke()
}

function drawPillow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  angle: number,
  base = '#f7f5f1',
  shade = '#ddd8d0'
) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(angle)

  ctx.shadowColor = 'rgba(30, 26, 22, 0.18)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetX = 1
  ctx.shadowOffsetY = 1.6

  const grad = ctx.createRadialGradient(-w * 0.15, -h * 0.18, 1, 0, 0, Math.max(w, h) * 0.72)
  grad.addColorStop(0, base)
  grad.addColorStop(1, shade)

  roundRectPath(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.24)
  ctx.fillStyle = grad
  ctx.fill()

  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = 'rgba(92, 86, 78, 0.25)'
  ctx.lineWidth = 0.75
  ctx.stroke()

  // Soft center crease shadow
  ctx.beginPath()
  ctx.moveTo(-w * 0.22, 0)
  ctx.quadraticCurveTo(0, h * 0.08, w * 0.22, 0)
  ctx.strokeStyle = 'rgba(110, 102, 92, 0.18)'
  ctx.lineWidth = 0.9
  ctx.stroke()

  ctx.restore()
}

function drawThrowBlanket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base = '#9d958c',
  dark = '#7b746b'
) {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x, y + h * 0.08)
  ctx.bezierCurveTo(x + w * 0.28, y - h * 0.08, x + w * 0.65, y + h * 0.16, x + w, y + h * 0.04)
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x, y + h)
  ctx.closePath()

  const grad = ctx.createLinearGradient(x, y, x, y + h)
  grad.addColorStop(0, base)
  grad.addColorStop(0.45, dark)
  grad.addColorStop(0.75, base)
  grad.addColorStop(1, dark)
  ctx.fillStyle = grad
  ctx.fill()

  // Soft draped fold highlights
  ctx.strokeStyle = 'rgba(255, 250, 245, 0.22)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(x + w * 0.12, y + h * 0.34)
  ctx.bezierCurveTo(x + w * 0.4, y + h * 0.22, x + w * 0.72, y + h * 0.48, x + w * 0.92, y + h * 0.28)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(42, 38, 34, 0.22)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(x + w * 0.08, y + h * 0.64)
  ctx.bezierCurveTo(x + w * 0.36, y + h * 0.56, x + w * 0.68, y + h * 0.74, x + w * 0.94, y + h * 0.6)
  ctx.stroke()
  ctx.restore()
}

/**
 * Render an editorial, top-down humanized architectural furniture piece
 * matching the look of rendered Brazilian real estate floorplans.
 */
export function drawFurnitureHumanized2D(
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
  ctx.rotate(-item.rotation)

  const hw = w / 2
  const hd = d / 2
  const lw = Math.max(0.65, Math.min(1.15, pxPerCm * 1.1))

  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  switch (symbol) {
    case 'rug': {
      // Soft ambient edge shadow under rug
      drawDropShadow(ctx, -hw, -hd, w, d, 3, 1, 1.5, 0.14)
      const rugGrad = ctx.createLinearGradient(-hw, -hd, hw, hd)
      rugGrad.addColorStop(0, '#eeedea')
      rugGrad.addColorStop(0.5, '#e2e0dc')
      rugGrad.addColorStop(1, '#eae8e4')
      roundRectPath(ctx, -hw, -hd, w, d, 2)
      ctx.fillStyle = rugGrad
      ctx.fill()

      // Subtle woven horizontal texture lines
      ctx.save()
      roundRectPath(ctx, -hw, -hd, w, d, 2)
      ctx.clip()
      ctx.strokeStyle = 'rgba(130, 126, 120, 0.12)'
      ctx.lineWidth = 0.7
      const step = Math.max(3.5, Math.min(6, d * 0.04))
      for (let ry = -hd + step; ry < hd; ry += step) {
        ctx.beginPath()
        ctx.moveTo(-hw, ry)
        ctx.lineTo(hw, ry)
        ctx.stroke()
      }
      // Subtle geometric diamond border inset
      ctx.strokeStyle = 'rgba(140, 134, 126, 0.28)'
      ctx.lineWidth = 1
      ctx.strokeRect(-hw + 4, -hd + 4, Math.max(0, w - 8), Math.max(0, d - 8))
      ctx.restore()

      roundRectPath(ctx, -hw, -hd, w, d, 2)
      ctx.strokeStyle = 'rgba(120, 115, 108, 0.34)'
      ctx.lineWidth = 0.85
      ctx.stroke()
      break
    }

    case 'bed': {
      // Contact shadow
      drawDropShadow(ctx, -hw, -hd, w, d, 4, 3, 4.5, 0.26)

      // Bed frame & headboard
      roundRectPath(ctx, -hw, -hd, w, d, 4)
      ctx.fillStyle = '#ece9e4'
      ctx.fill()
      ctx.strokeStyle = 'rgba(65, 58, 52, 0.42)'
      ctx.lineWidth = lw
      ctx.stroke()

      // Upholstered warm taupe headboard
      roundRectPath(ctx, -hw - 1, -hd, w + 2, d * 0.085, 3)
      const hbGrad = ctx.createLinearGradient(-hw, -hd, -hw, -hd + d * 0.085)
      hbGrad.addColorStop(0, '#6e655c')
      hbGrad.addColorStop(1, '#4c453f')
      ctx.fillStyle = hbGrad
      ctx.fill()

      // Crisp sheet top area
      const sheetTop = -hd + d * 0.09
      roundRectPath(ctx, -hw + 1.5, sheetTop, w - 3, d * 0.89, 3)
      ctx.fillStyle = '#f8f6f3'
      ctx.fill()

      // Main taupe/linen duvet covering lower 72% of bed
      const duvetY = -hd + d * 0.29
      const duvetH = d * 0.7
      const duvetGrad = ctx.createLinearGradient(-hw, duvetY, hw, hd)
      duvetGrad.addColorStop(0, '#d8d2c8')
      duvetGrad.addColorStop(0.45, '#e8e4dc')
      duvetGrad.addColorStop(1, '#c8c0b4')
      roundRectPath(ctx, -hw + 1, duvetY, w - 2, duvetH, 4)
      ctx.fillStyle = duvetGrad
      ctx.fill()

      // Folded white top sheet lip over duvet
      ctx.beginPath()
      ctx.moveTo(-hw + 1.5, duvetY + d * 0.035)
      ctx.quadraticCurveTo(0, duvetY + d * 0.08, hw - 1.5, duvetY + d * 0.025)
      ctx.lineTo(hw - 1.5, duvetY - d * 0.015)
      ctx.quadraticCurveTo(0, duvetY + d * 0.02, -hw + 1.5, duvetY - d * 0.01)
      ctx.closePath()
      ctx.fillStyle = '#fbfaf8'
      ctx.fill()
      ctx.strokeStyle = 'rgba(110, 102, 92, 0.25)'
      ctx.lineWidth = 0.75
      ctx.stroke()

      // Soft quilted seam lines on duvet
      ctx.strokeStyle = 'rgba(105, 96, 86, 0.16)'
      ctx.lineWidth = 0.7
      ctx.beginPath()
      ctx.moveTo(-hw * 0.55, duvetY + d * 0.14)
      ctx.quadraticCurveTo(-hw * 0.15, duvetY + d * 0.28, hw * 0.2, duvetY + d * 0.19)
      ctx.stroke()

      // Draped cozy throw blanket at foot of bed
      drawThrowBlanket(ctx, -hw + 1.5, hd - d * 0.27, w - 3, d * 0.25, '#a29688', '#7d7164')

      // Layered pillows
      const isDouble = wCm > 130
      if (isDouble) {
        drawPillow(ctx, -hw * 0.44, -hd + d * 0.19, w * 0.41, d * 0.17, -0.04, '#fdfcfa', '#e2ddd5')
        drawPillow(ctx, hw * 0.44, -hd + d * 0.19, w * 0.41, d * 0.17, 0.04, '#fdfcfa', '#e2ddd5')
        drawPillow(ctx, -hw * 0.4, -hd + d * 0.275, w * 0.28, d * 0.12, 0.08, '#c5bbb0', '#9f9488')
        drawPillow(ctx, hw * 0.4, -hd + d * 0.275, w * 0.28, d * 0.12, -0.09, '#ebe7e0', '#cec7bc')
      } else {
        drawPillow(ctx, 0, -hd + d * 0.19, w * 0.68, d * 0.16, -0.02, '#fdfcfa', '#e2ddd5')
        drawPillow(ctx, w * 0.06, -hd + d * 0.28, w * 0.42, d * 0.11, 0.09, '#a99e90', '#877c6f')
      }
      break
    }

    case 'sofa': {
      // Soft ambient drop shadow
      drawDropShadow(ctx, -hw, -hd, w, d, 6, 3, 4.5, 0.28)

      const baseTone = '#7c8f8a' // Soft sage-slate like reference image 2!
      const darkTone = '#5b6c67'
      const lightTone = '#95a8a3'

      // Outer body
      roundRectPath(ctx, -hw, -hd, w, d, 6)
      ctx.fillStyle = darkTone
      ctx.fill()
      ctx.strokeStyle = 'rgba(42, 48, 46, 0.45)'
      ctx.lineWidth = lw
      ctx.stroke()

      const armW = w * 0.085
      const backH = d * 0.25
      const innerW = w - armW * 2
      const seatY = -hd + backH
      const seatH = d - backH - 1.5

      // 3 plush seat cushions with top radial highlight
      const cushions = 3
      const cw = innerW / cushions
      for (let i = 0; i < cushions; i++) {
        const cx0 = -innerW / 2 + cw * i + 0.8
        const cGrad = ctx.createLinearGradient(cx0, seatY, cx0, seatY + seatH)
        cGrad.addColorStop(0, lightTone)
        cGrad.addColorStop(0.75, baseTone)
        cGrad.addColorStop(1, darkTone)
        roundRectPath(ctx, cx0, seatY + 1, cw - 1.6, seatH - 1.5, 4)
        ctx.fillStyle = cGrad
        ctx.fill()
        ctx.strokeStyle = 'rgba(40, 48, 45, 0.28)'
        ctx.lineWidth = 0.75
        ctx.stroke()
      }

      // Backrest bolster
      roundRectPath(ctx, -hw + 1, -hd + 1, w - 2, backH, 5)
      const bkGrad = ctx.createLinearGradient(0, -hd, 0, seatY)
      bkGrad.addColorStop(0, '#62736e')
      bkGrad.addColorStop(0.55, baseTone)
      bkGrad.addColorStop(1, '#556560')
      ctx.fillStyle = bkGrad
      ctx.fill()
      ctx.strokeStyle = 'rgba(38, 44, 42, 0.32)'
      ctx.lineWidth = 0.75
      ctx.stroke()

      // Armrests
      for (const side of [-1, 1]) {
        const ax = side === -1 ? -hw + 0.8 : hw - armW - 0.8
        roundRectPath(ctx, ax, -hd + 1, armW, d - 2, 4)
        const armGrad = ctx.createLinearGradient(ax, 0, ax + armW, 0)
        armGrad.addColorStop(0, lightTone)
        armGrad.addColorStop(1, darkTone)
        ctx.fillStyle = armGrad
        ctx.fill()
        ctx.strokeStyle = 'rgba(38, 44, 42, 0.35)'
        ctx.lineWidth = 0.75
        ctx.stroke()
      }

      // Accent throw pillows matching reference images
      drawPillow(ctx, -innerW * 0.36, -hd + backH * 1.15, w * 0.14, d * 0.28, -0.35, '#d6c6b2', '#b09d86')
      drawPillow(ctx, -innerW * 0.24, -hd + backH * 1.25, w * 0.12, d * 0.24, 0.2, '#4d4f53', '#34363a')
      drawPillow(ctx, innerW * 0.34, -hd + backH * 1.18, w * 0.14, d * 0.28, 0.32, '#e8e2d8', '#c8bfb2')

      // Cozy cream knit throw draped across right-front seat edge
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(-innerW * 0.12, hd - seatH * 0.26, cw * 0.52, seatH * 0.3, -0.18, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(244, 240, 234, 0.9)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(130, 122, 112, 0.25)'
      ctx.lineWidth = 0.7
      ctx.stroke()
      ctx.restore()
      break
    }

    case 'armchair': {
      drawDropShadow(ctx, -hw, -hd, w, d, 8, 2.5, 3.5, 0.24)
      roundRectPath(ctx, -hw, -hd, w, d, Math.min(w, d) * 0.22)
      const grad = ctx.createRadialGradient(0, -hd * 0.2, 2, 0, 0, Math.max(w, d) * 0.65)
      grad.addColorStop(0, '#dad5cd')
      grad.addColorStop(0.7, '#bdb6ab')
      grad.addColorStop(1, '#9c958b')
      ctx.fillStyle = grad
      ctx.fill()
      ctx.strokeStyle = 'rgba(62, 56, 50, 0.42)'
      ctx.lineWidth = lw
      ctx.stroke()

      // Curved backrest highlight
      roundRectPath(ctx, -hw + 2, -hd + 2, w - 4, d * 0.26, 6)
      ctx.fillStyle = '#aba397'
      ctx.fill()

      // Seat cushion
      roundRectPath(ctx, -hw * 0.7, -hd + d * 0.24, w * 0.7, d * 0.68, 5)
      ctx.fillStyle = '#d3cdc4'
      ctx.fill()
      ctx.strokeStyle = 'rgba(72, 66, 58, 0.28)'
      ctx.lineWidth = 0.75
      ctx.stroke()
      break
    }

    case 'wardrobe': {
      drawDropShadow(ctx, -hw, -hd, w, d, 2, 2, 2.5, 0.22)
      roundRectPath(ctx, -hw, -hd, w, d, 2)
      ctx.fillStyle = '#f2f0ec'
      ctx.fill()
      ctx.strokeStyle = 'rgba(64, 58, 52, 0.48)'
      ctx.lineWidth = lw
      ctx.stroke()

      // Recessed closet shelf depth + hanging garments like images 2 & 3!
      roundRectPath(ctx, -hw + 2, -hd + 2, w - 4, d - 4, 1)
      ctx.fillStyle = '#e5e1da'
      ctx.fill()

      // Metal hanging rod
      ctx.beginPath()
      ctx.moveTo(-hw + 3, 0)
      ctx.lineTo(hw - 3, 0)
      ctx.strokeStyle = '#9ca3af'
      ctx.lineWidth = Math.max(1, lw * 1.1)
      ctx.stroke()

      // Stylized hanger/garment lines
      const count = Math.max(4, Math.floor(w / 6.5))
      const colors = ['#cbd2d9', '#f5f3ef', '#9aa5b1', '#d6cdc0', '#64748b', '#e2dcd3']
      for (let i = 0; i < count; i++) {
        const gx = -hw + 5 + ((w - 10) / Math.max(1, count - 1)) * i
        const tilt = (i % 3 - 1) * 1.6
        ctx.beginPath()
        ctx.moveTo(gx - tilt, -hd + 4.5)
        ctx.lineTo(gx + tilt, hd - 4.5)
        ctx.strokeStyle = colors[i % colors.length]
        ctx.lineWidth = Math.max(1.5, Math.min(3.5, (w / count) * 0.48))
        ctx.stroke()
      }

      // Crisp cabinet frame rim
      roundRectPath(ctx, -hw, -hd, w, d, 2)
      ctx.strokeStyle = 'rgba(54, 50, 46, 0.5)'
      ctx.lineWidth = lw
      ctx.stroke()
      break
    }

    case 'kitchen-sink': {
      drawDropShadow(ctx, -hw, -hd, w, d, 2, 2, 3, 0.22)
      // Veined white Carrara marble counter
      const mGrad = ctx.createLinearGradient(-hw, -hd, hw, hd)
      mGrad.addColorStop(0, '#f3f4f6')
      mGrad.addColorStop(0.5, '#e5e7eb')
      mGrad.addColorStop(1, '#f0f1f3')
      roundRectPath(ctx, -hw, -hd, w, d, 2)
      ctx.fillStyle = mGrad
      ctx.fill()

      // Subtle marble vein across countertop
      ctx.save()
      roundRectPath(ctx, -hw, -hd, w, d, 2)
      ctx.clip()
      ctx.beginPath()
      ctx.moveTo(-hw * 0.9, -hd * 0.2)
      ctx.bezierCurveTo(-hw * 0.2, hd * 0.4, hw * 0.3, -hd * 0.5, hw * 0.95, hd * 0.2)
      ctx.strokeStyle = 'rgba(130, 138, 148, 0.24)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.restore()

      roundRectPath(ctx, -hw, -hd, w, d, 2)
      ctx.strokeStyle = 'rgba(72, 74, 78, 0.48)'
      ctx.lineWidth = lw
      ctx.stroke()

      // Recessed stainless steel sink basin
      const bx = -hw * 0.14
      const by = -hd * 0.62
      const bw = w * 0.34
      const bh = d * 0.66
      const sGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh)
      sGrad.addColorStop(0, '#cfd4da')
      sGrad.addColorStop(0.5, '#b4bcc4')
      sGrad.addColorStop(1, '#dce0e5')
      roundRectPath(ctx, bx, by, bw, bh, 3)
      ctx.fillStyle = sGrad
      ctx.fill()
      ctx.strokeStyle = '#6b7280'
      ctx.lineWidth = 1
      ctx.stroke()

      // Drain dot & chrome faucet
      ctx.beginPath()
      ctx.arc(bx + bw * 0.5, by + bh * 0.52, Math.max(1.4, Math.min(bw, bh) * 0.08), 0, Math.PI * 2)
      ctx.fillStyle = '#4b5563'
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(bx + bw * 0.5, by - 1)
      ctx.lineTo(bx + bw * 0.5, by + bh * 0.26)
      ctx.strokeStyle = '#475569'
      ctx.lineWidth = Math.max(1.4, lw * 1.4)
      ctx.stroke()

      // Tiny wooden cutting board accent on counter side
      drawWoodTop(ctx, -hw * 0.84, -hd * 0.48, w * 0.24, d * 0.5, 2, '#d5b28b', '#aa845b')
      break
    }

    case 'stove': {
      drawDropShadow(ctx, -hw, -hd, w, d, 2, 2, 3, 0.22)
      // White/stainless surround
      roundRectPath(ctx, -hw, -hd, w, d, 2)
      ctx.fillStyle = '#dcdfe3'
      ctx.fill()
      ctx.strokeStyle = 'rgba(55, 58, 62, 0.5)'
      ctx.lineWidth = lw
      ctx.stroke()

      // Dark tempered glass cooktop surface
      roundRectPath(ctx, -hw + 3, -hd + 3, w - 6, d - 6, 2)
      ctx.fillStyle = '#2d3136'
      ctx.fill()

      const r = Math.min(w, d) * 0.145
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const bx = sx * hw * 0.42
          const by = sz * hd * 0.38
          // Cast iron cross grate
          ctx.strokeStyle = '#4b5058'
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(bx - r * 1.25, by)
          ctx.lineTo(bx + r * 1.25, by)
          ctx.moveTo(bx, by - r * 1.25)
          ctx.lineTo(bx, by + r * 1.25)
          ctx.stroke()

          // Metallic burner ring
          ctx.beginPath()
          ctx.arc(bx, by, r * 0.72, 0, Math.PI * 2)
          ctx.fillStyle = '#1f2328'
          ctx.fill()
          ctx.strokeStyle = '#9ca3af'
          ctx.lineWidth = 1.1
          ctx.stroke()
        }
      }
      break
    }

    case 'fridge': {
      drawDropShadow(ctx, -hw, -hd, w, d, 3, 2.5, 3.5, 0.24)
      const fGrad = ctx.createLinearGradient(-hw, -hd, hw, hd)
      fGrad.addColorStop(0, '#cfd4da')
      fGrad.addColorStop(0.55, '#b8bec6')
      fGrad.addColorStop(1, '#d7dce1')
      roundRectPath(ctx, -hw, -hd, w, d, 3)
      ctx.fillStyle = fGrad
      ctx.fill()
      ctx.strokeStyle = 'rgba(58, 62, 68, 0.48)'
      ctx.lineWidth = lw
      ctx.stroke()

      // Top highlight seam & front handle bar
      ctx.beginPath()
      ctx.moveTo(-hw + 2, hd - 3)
      ctx.lineTo(hw - 2, hd - 3)
      ctx.strokeStyle = '#4b5563'
      ctx.lineWidth = lw * 1.6
      ctx.stroke()
      break
    }

    case 'shower': {
      roundRectPath(ctx, -hw, -hd, w, d, 2)
      const shGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(w, d) * 0.72)
      shGrad.addColorStop(0, '#f4f6f7')
      shGrad.addColorStop(1, '#dde2e6')
      ctx.fillStyle = shGrad
      ctx.fill()
      ctx.strokeStyle = 'rgba(100, 110, 120, 0.35)'
      ctx.lineWidth = 0.85
      ctx.stroke()

      // Slope cross hairlines
      ctx.beginPath()
      ctx.moveTo(-hw + 2, -hd + 2)
      ctx.lineTo(hw - 2, hd - 2)
      ctx.moveTo(hw - 2, -hd + 2)
      ctx.lineTo(-hw + 2, hd - 2)
      ctx.strokeStyle = 'rgba(130, 140, 150, 0.28)'
      ctx.lineWidth = 0.7
      ctx.stroke()

      // Overhead chrome rain shower circle
      ctx.beginPath()
      ctx.arc(0, -hd * 0.32, Math.max(2.5, Math.min(w, d) * 0.14), 0, Math.PI * 2)
      ctx.fillStyle = '#c9d2da'
      ctx.fill()
      ctx.strokeStyle = '#64748b'
      ctx.lineWidth = 0.9
      ctx.stroke()

      // Linear stainless drain strip
      ctx.fillStyle = '#94a3b8'
      ctx.fillRect(-hw * 0.5, hd - 5, w * 0.5, 2.2)

      // Tempered glass box enclosure line on front (+hd)
      ctx.beginPath()
      ctx.moveTo(-hw, hd)
      ctx.lineTo(hw, hd)
      ctx.strokeStyle = '#6b95a3'
      ctx.lineWidth = Math.max(2.2, lw * 2.4)
      ctx.stroke()
      break
    }

    case 'toilet': {
      drawDropShadow(ctx, -hw * 0.82, -hd, w * 0.82, d, 6, 1.5, 2.5, 0.22)
      // Rear glossy porcelain cistern
      roundRectPath(ctx, -hw * 0.9, -hd, w * 0.9, d * 0.3, 3)
      ctx.fillStyle = '#f8f9fa'
      ctx.fill()
      ctx.strokeStyle = 'rgba(85, 92, 100, 0.45)'
      ctx.lineWidth = lw
      ctx.stroke()

      // Flush button
      ctx.beginPath()
      ctx.arc(0, -hd + d * 0.15, Math.max(1.2, Math.min(w, d) * 0.055), 0, Math.PI * 2)
      ctx.fillStyle = '#cbd5e1'
      ctx.fill()

      // Oval porcelain bowl
      ctx.beginPath()
      ctx.ellipse(0, hd * 0.24, hw * 0.78, hd * 0.66, 0, 0, Math.PI * 2)
      const bowlGrad = ctx.createRadialGradient(-hw * 0.1, hd * 0.1, 1, 0, hd * 0.24, Math.max(hw, hd) * 0.78)
      bowlGrad.addColorStop(0, '#ffffff')
      bowlGrad.addColorStop(1, '#e6e9ec')
      ctx.fillStyle = bowlGrad
      ctx.fill()
      ctx.strokeStyle = 'rgba(85, 92, 100, 0.45)'
      ctx.lineWidth = lw
      ctx.stroke()

      // Inner lid contour
      ctx.beginPath()
      ctx.ellipse(0, hd * 0.28, hw * 0.56, hd * 0.45, 0, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(130, 138, 148, 0.35)'
      ctx.lineWidth = 0.75
      ctx.stroke()
      break
    }

    case 'vanity': {
      drawDropShadow(ctx, -hw, -hd, w, d, 2, 1.5, 2.5, 0.22)
      // Dark stone vanity counter matching reference image 2!
      roundRectPath(ctx, -hw, -hd, w, d, 2)
      const vGrad = ctx.createLinearGradient(-hw, -hd, hw, hd)
      vGrad.addColorStop(0, '#4f5359')
      vGrad.addColorStop(1, '#3b3e44')
      ctx.fillStyle = vGrad
      ctx.fill()
      ctx.strokeStyle = 'rgba(30, 32, 36, 0.55)'
      ctx.lineWidth = lw
      ctx.stroke()

      // Crisp recessed white porcelain basin
      const rw = w * 0.54
      const rh = d * 0.56
      roundRectPath(ctx, -rw / 2, -rh / 2 + d * 0.05, rw, rh, 4)
      ctx.fillStyle = '#f8f9fb'
      ctx.fill()
      ctx.strokeStyle = '#9ca3af'
      ctx.lineWidth = 0.85
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(0, d * 0.05, Math.max(1.2, Math.min(w, d) * 0.06), 0, Math.PI * 2)
      ctx.fillStyle = '#64748b'
      ctx.fill()
      break
    }

    case 'washer': {
      drawDropShadow(ctx, -hw, -hd, w, d, 2, 1.5, 2.5, 0.2)
      roundRectPath(ctx, -hw, -hd, w, d, 3)
      ctx.fillStyle = '#f5f6f7'
      ctx.fill()
      ctx.strokeStyle = 'rgba(72, 76, 82, 0.45)'
      ctx.lineWidth = lw
      ctx.stroke()

      // Top lid/drum silhouette
      ctx.beginPath()
      ctx.arc(0, d * 0.05, Math.min(w, d) * 0.3, 0, Math.PI * 2)
      ctx.fillStyle = '#e5e7eb'
      ctx.fill()
      ctx.strokeStyle = '#9ca3af'
      ctx.lineWidth = 0.9
      ctx.stroke()

      // Rear control panel strip
      ctx.fillStyle = '#d1d5db'
      ctx.fillRect(-hw + 2, -hd + 2, w - 4, d * 0.14)
      break
    }

    case 'tank': {
      drawDropShadow(ctx, -hw, -hd, w, d, 2, 1.5, 2.5, 0.2)
      roundRectPath(ctx, -hw, -hd, w, d, 2)
      ctx.fillStyle = '#eceef0'
      ctx.fill()
      ctx.strokeStyle = 'rgba(75, 80, 86, 0.45)'
      ctx.lineWidth = lw
      ctx.stroke()

      roundRectPath(ctx, -hw * 0.74, -hd * 0.56, w * 0.74, d * 0.64, 3)
      ctx.fillStyle = '#d5dbe0'
      ctx.fill()
      ctx.strokeStyle = '#94a3b8'
      ctx.lineWidth = 0.8
      ctx.stroke()
      break
    }

    case 'grill': {
      ctx.fillStyle = '#9c5540'
      ctx.fillRect(-hw, -hd, w, d)
      ctx.fillStyle = '#1f1f22'
      ctx.fillRect(-hw * 0.72, -hd * 0.55, w * 0.72, d * 0.62)
      ctx.strokeStyle = '#c8ccd0'
      ctx.lineWidth = 1
      for (const gx of [-0.42, -0.14, 0.14, 0.42]) {
        ctx.beginPath()
        ctx.moveTo(hw * gx, -hd * 0.55)
        ctx.lineTo(hw * gx, hd * 0.07)
        ctx.stroke()
      }
      break
    }

    case 'plant': {
      // Soft botanical shadow
      ctx.save()
      ctx.shadowColor = 'rgba(26, 32, 22, 0.25)'
      ctx.shadowBlur = 7
      ctx.shadowOffsetX = 2.5
      ctx.shadowOffsetY = 3.5
      ctx.beginPath()
      ctx.arc(0, 0, Math.min(hw, hd) * 0.68, 0, Math.PI * 2)
      ctx.fillStyle = '#d4d0c8'
      ctx.fill()
      ctx.restore()

      // Layered lush green leaves radiating organically
      const radius = Math.min(hw, hd) * 1.05
      const leafColors = ['#4d6b47', '#618259', '#3f593a', '#75966a', '#55734e']
      const leaves = 11
      for (let i = 0; i < leaves; i++) {
        const angle = (i / leaves) * Math.PI * 2 + (i % 2) * 0.18
        const len = radius * (i % 2 === 0 ? 0.96 : 0.76)
        ctx.save()
        ctx.rotate(angle)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(len * 0.42, -len * 0.34, len, 0)
        ctx.quadraticCurveTo(len * 0.42, len * 0.34, 0, 0)
        ctx.closePath()
        ctx.fillStyle = leafColors[i % leafColors.length]
        ctx.fill()
        ctx.strokeStyle = 'rgba(30, 44, 28, 0.25)'
        ctx.lineWidth = 0.5
        ctx.stroke()
        ctx.restore()
      }

      // Inner center foliage rosette
      ctx.beginPath()
      ctx.arc(0, 0, radius * 0.2, 0, Math.PI * 2)
      ctx.fillStyle = '#87a67b'
      ctx.fill()
      break
    }

    case 'desk': {
      drawDropShadow(ctx, -hw, -hd, w, d, 2, 2, 3, 0.24)
      drawWoodTop(ctx, -hw, -hd, w, d, 2, '#caa57c', '#9c754d')
      // Tiny silver laptop detail on desk (just like image 2!)
      const lwLap = Math.min(w * 0.34, 18)
      const lhLap = Math.min(d * 0.44, 12)
      roundRectPath(ctx, -lwLap * 0.4, -lhLap * 0.42, lwLap, lhLap, 1.5)
      ctx.fillStyle = '#d1d5db'
      ctx.fill()
      ctx.strokeStyle = '#6b7280'
      ctx.lineWidth = 0.7
      ctx.stroke()
      ctx.fillStyle = '#374151'
      ctx.fillRect(-lwLap * 0.32, -lhLap * 0.34, lwLap * 0.64, lhLap * 0.36)
      break
    }

    case 'console': {
      drawDropShadow(ctx, -hw, -hd, w, d, 2, 2, 2.8, 0.22)
      drawWoodTop(ctx, -hw, -hd, w, d, 2, '#dfd8ce', '#c3b8a8')
      // If it's wide enough (TV console), add sleek dark flatscreen TV bar
      if (wCm >= 120) {
        roundRectPath(ctx, -hw * 0.65, -2, w * 0.65, Math.max(2.6, d * 0.14), 1.5)
        ctx.fillStyle = '#25282c'
        ctx.fill()
        // Tiny green accent pot on corner
        ctx.beginPath()
        ctx.arc(hw * 0.8, 0, Math.max(2.5, Math.min(w, d) * 0.18), 0, Math.PI * 2)
        ctx.fillStyle = '#5c7d55'
        ctx.fill()
      }
      break
    }

    case 'chair': {
      drawDropShadow(ctx, -hw, -hd, w, d, 5, 1.5, 2, 0.22)
      // Upholstered rounded dining/office chair
      roundRectPath(ctx, -hw * 0.9, -hd * 0.82, w * 0.9, d * 0.86, Math.min(w, d) * 0.28)
      ctx.fillStyle = '#9aa0a6'
      ctx.fill()
      ctx.strokeStyle = 'rgba(55, 58, 64, 0.4)'
      ctx.lineWidth = 0.75
      ctx.stroke()

      // Curved backrest rim
      roundRectPath(ctx, -hw * 0.92, -hd * 0.9, w * 0.92, d * 0.28, 4)
      ctx.fillStyle = '#737980'
      ctx.fill()
      break
    }

    case 'nightstand': {
      drawDropShadow(ctx, -hw, -hd, w, d, 2, 1.5, 2.5, 0.22)
      drawWoodTop(ctx, -hw, -hd, w, d, 2, '#d1b596', '#a88968')
      // Warm bedside lamp shade circle (like image 1!)
      const lampR = Math.min(w, d) * 0.28
      const lGrad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, lampR)
      lGrad.addColorStop(0, '#fff7dc')
      lGrad.addColorStop(0.65, '#f1e4c4')
      lGrad.addColorStop(1, '#d8c7a3')
      ctx.beginPath()
      ctx.arc(0, 0, lampR, 0, Math.PI * 2)
      ctx.fillStyle = lGrad
      ctx.fill()
      ctx.strokeStyle = 'rgba(120, 100, 72, 0.4)'
      ctx.lineWidth = 0.7
      ctx.stroke()
      break
    }

    case 'table':
    default: {
      drawDropShadow(ctx, -hw, -hd, w, d, 4, 2.5, 3.8, 0.24)
      const isDining = wCm >= 115 && dCm >= 70
      if (isDining) {
        drawWoodTop(ctx, -hw, -hd, w, d, 4, '#cfa97f', '#a67f55')
        // Editorial place settings (4 plates + linen napkins) like images 2 & 3!
        const plateR = Math.max(2.6, Math.min(w, d) * 0.13)
        for (const px of [-hw * 0.46, hw * 0.46]) {
          for (const py of [-hd * 0.45, hd * 0.45]) {
            ctx.beginPath()
            ctx.arc(px, py, plateR, 0, Math.PI * 2)
            ctx.fillStyle = '#f9fafb'
            ctx.fill()
            ctx.strokeStyle = 'rgba(120, 114, 106, 0.35)'
            ctx.lineWidth = 0.65
            ctx.stroke()

            ctx.beginPath()
            ctx.arc(px, py, plateR * 0.58, 0, Math.PI * 2)
            ctx.strokeStyle = 'rgba(160, 152, 142, 0.3)'
            ctx.lineWidth = 0.5
            ctx.stroke()
          }
        }
        // Subtle centerpiece sprig
        ctx.beginPath()
        ctx.arc(0, 0, plateR * 0.62, 0, Math.PI * 2)
        ctx.fillStyle = '#608057'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(plateR * 0.3, -plateR * 0.2, plateR * 0.32, 0, Math.PI * 2)
        ctx.fillStyle = '#e7e1d6'
        ctx.fill()
      } else {
        // Coffee table with subtle light marble/wood top & tiny decor tray
        const ctGrad = ctx.createLinearGradient(-hw, -hd, hw, hd)
        ctGrad.addColorStop(0, '#494c52')
        ctGrad.addColorStop(1, '#313338')
        roundRectPath(ctx, -hw, -hd, w, d, 4)
        ctx.fillStyle = ctGrad
        ctx.fill()
        ctx.strokeStyle = 'rgba(28, 30, 34, 0.5)'
        ctx.lineWidth = lw
        ctx.stroke()

        // Ceramic vase + coaster detail
        const trayR = Math.max(2.5, Math.min(w, d) * 0.24)
        ctx.beginPath()
        ctx.arc(-hw * 0.14, 0, trayR, 0, Math.PI * 2)
        ctx.fillStyle = '#ece9e3'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(trayR * 0.6, -trayR * 0.2, trayR * 0.48, 0, Math.PI * 2)
        ctx.fillStyle = '#6b8562'
        ctx.fill()
      }
      break
    }
  }

  ctx.restore()
}

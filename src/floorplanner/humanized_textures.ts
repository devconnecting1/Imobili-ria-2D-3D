import type { HumanizedFloorMaterial } from './humanized_style'

/** Deterministic pseudo-random helper so wood grains and marble veins never flicker */
function seededRandom(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export class HumanizedTextureCache {
  private canvases = new Map<HumanizedFloorMaterial, HTMLCanvasElement>()

  private createOakWoodCanvas(): HTMLCanvasElement {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return canvas

    const rand = seededRandom(4207)
    const plankCount = 8
    const plankH = size / plankCount
    const palette = [
      '#cbb295',
      '#c3a787',
      '#d2bba0',
      '#ba9d7d',
      '#ccb598',
      '#c0a484',
      '#d5c1a8',
      '#bfa282'
    ]

    for (let row = 0; row < plankCount; row++) {
      const y = row * plankH
      const splitOffset = (row * 97 + 41) % size
      const segments: Array<{ x: number; w: number }> =
        splitOffset > 20 && splitOffset < size - 20
          ? [
              { x: 0, w: splitOffset },
              { x: splitOffset, w: size - splitOffset }
            ]
          : [{ x: 0, w: size }]

      for (let segIdx = 0; segIdx < segments.length; segIdx++) {
        const seg = segments[segIdx]
        const baseColor = palette[(row * 3 + segIdx * 5) % palette.length]
        ctx.fillStyle = baseColor
        ctx.fillRect(seg.x, y, seg.w, plankH)

        const grad = ctx.createLinearGradient(seg.x, y, seg.x, y + plankH)
        grad.addColorStop(0, 'rgba(255, 248, 236, 0.14)')
        grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.0)')
        grad.addColorStop(1, 'rgba(72, 50, 30, 0.11)')
        ctx.fillStyle = grad
        ctx.fillRect(seg.x, y, seg.w, plankH)

        const grainCount = 6 + Math.floor(rand() * 4)
        for (let g = 0; g < grainCount; g++) {
          const gy = y + 2 + rand() * (plankH - 4)
          const alpha = 0.045 + rand() * 0.06
          ctx.beginPath()
          ctx.moveTo(seg.x, gy)
          const wave = (rand() - 0.5) * 3.2
          ctx.bezierCurveTo(
            seg.x + seg.w * 0.33,
            gy + wave,
            seg.x + seg.w * 0.66,
            gy - wave * 0.8,
            seg.x + seg.w,
            gy + wave * 0.25
          )
          ctx.strokeStyle =
            rand() > 0.35
              ? `rgba(82, 56, 33, ${alpha.toFixed(3)})`
              : `rgba(255, 244, 224, ${(alpha * 0.8).toFixed(3)})`
          ctx.lineWidth = 0.6 + rand() * 0.9
          ctx.stroke()
        }

        if (rand() > 0.78 && seg.w > 48) {
          const kx = seg.x + 18 + rand() * (seg.w - 36)
          const ky = y + 6 + rand() * (plankH - 12)
          ctx.beginPath()
          ctx.ellipse(
            kx,
            ky,
            4.5 + rand() * 4,
            1.4 + rand() * 1.1,
            (rand() - 0.5) * 0.15,
            0,
            Math.PI * 2
          )
          ctx.fillStyle = 'rgba(76, 52, 30, 0.16)'
          ctx.fill()
        }

        if (seg.x > 0) {
          ctx.fillStyle = 'rgba(70, 50, 32, 0.24)'
          ctx.fillRect(seg.x, y, 1, plankH)
          ctx.fillStyle = 'rgba(255, 248, 236, 0.18)'
          ctx.fillRect(seg.x + 1, y, 0.8, plankH)
        }
      }

      ctx.fillStyle = 'rgba(72, 50, 30, 0.24)'
      ctx.fillRect(0, y, size, 1)
    }

    return canvas
  }

  private createMarbleTileCanvas(): HTMLCanvasElement {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return canvas

    const rand = seededRandom(8191)
    const cells = 2
    const tileSize = size / cells
    const tones = ['#ebedf0', '#e6e8eb', '#eff1f3', '#e8eaed']

    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const tx = c * tileSize
        const ty = r * tileSize
        ctx.fillStyle = tones[(r * 2 + c) % tones.length]
        ctx.fillRect(tx, ty, tileSize, tileSize)

        const sheen = ctx.createLinearGradient(tx, ty, tx + tileSize, ty + tileSize)
        sheen.addColorStop(0, 'rgba(255, 255, 255, 0.28)')
        sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.0)')
        sheen.addColorStop(1, 'rgba(130, 138, 148, 0.08)')
        ctx.fillStyle = sheen
        ctx.fillRect(tx, ty, tileSize, tileSize)

        ctx.save()
        ctx.beginPath()
        ctx.rect(tx + 1, ty + 1, tileSize - 2, tileSize - 2)
        ctx.clip()

        const veinCount = 2 + Math.floor(rand() * 3)
        for (let v = 0; v < veinCount; v++) {
          const sx = tx + rand() * tileSize * 0.4 - tileSize * 0.1
          const sy = ty + rand() * tileSize
          const ex = tx + tileSize * 0.65 + rand() * tileSize * 0.45
          const ey = sy + (rand() - 0.5) * tileSize * 0.9
          ctx.beginPath()
          ctx.moveTo(sx, sy)
          ctx.bezierCurveTo(
            sx + (ex - sx) * 0.35,
            sy + (rand() - 0.5) * 34,
            sx + (ex - sx) * 0.68,
            ey + (rand() - 0.5) * 28,
            ex,
            ey
          )
          ctx.strokeStyle = `rgba(128, 136, 146, ${(0.06 + rand() * 0.075).toFixed(3)})`
          ctx.lineWidth = 0.8 + rand() * 1.9
          ctx.stroke()

          ctx.beginPath()
          ctx.moveTo(sx + 2, sy + 2)
          ctx.bezierCurveTo(
            sx + (ex - sx) * 0.35 + 2,
            sy + (rand() - 0.5) * 30,
            sx + (ex - sx) * 0.68,
            ey + (rand() - 0.5) * 24,
            ex,
            ey + 2
          )
          ctx.strokeStyle = `rgba(155, 162, 170, ${(0.04 + rand() * 0.04).toFixed(3)})`
          ctx.lineWidth = 0.7
          ctx.stroke()
        }
        ctx.restore()

        ctx.strokeStyle = 'rgba(154, 159, 166, 0.38)'
        ctx.lineWidth = 1.2
        ctx.strokeRect(tx + 0.5, ty + 0.5, tileSize - 1, tileSize - 1)
      }
    }

    return canvas
  }

  private createOutdoorStoneCanvas(): HTMLCanvasElement {
    const size = 256
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return canvas

    const rand = seededRandom(5531)
    const cells = 2
    const tileSize = size / cells
    const tones = ['#d7d9dc', '#d2d4d8', '#dcdee1', '#d4d6da']

    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const tx = c * tileSize
        const ty = r * tileSize
        ctx.fillStyle = tones[(r * 2 + c) % tones.length]
        ctx.fillRect(tx, ty, tileSize, tileSize)

        for (let i = 0; i < 65; i++) {
          const px = tx + rand() * tileSize
          const py = ty + rand() * tileSize
          ctx.fillStyle =
            rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(90,94,102,0.08)'
          ctx.fillRect(px, py, 1.5, 1.5)
        }

        ctx.strokeStyle = 'rgba(115, 118, 126, 0.34)'
        ctx.lineWidth = 1.4
        ctx.strokeRect(tx + 0.5, ty + 0.5, tileSize - 1, tileSize - 1)
      }
    }

    return canvas
  }

  private customImages = new Map<string, HTMLImageElement | 'loading' | 'error'>()

  public getCustomImagePattern(
    ctx: CanvasRenderingContext2D,
    url: string,
    worldSpanCm: number,
    pxPerCm: number,
    onLoaded?: () => void
  ): CanvasPattern | null {
    const cached = this.customImages.get(url)
    if (cached === 'loading' || cached === 'error') return null
    if (!cached) {
      this.customImages.set(url, 'loading')
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        this.customImages.set(url, img)
        onLoaded?.()
      }
      img.onerror = () => {
        this.customImages.set(url, 'error')
      }
      img.src = url
      return null
    }
    const pattern = ctx.createPattern(cached, 'repeat')
    if (!pattern) return null
    const scale = Math.max(0.18, Math.min(2.4, (worldSpanCm * pxPerCm) / (cached.naturalWidth || 512)))
    if (typeof DOMMatrix !== 'undefined' && pattern.setTransform) {
      pattern.setTransform(new DOMMatrix().scale(scale, scale))
    }
    return pattern
  }

  public getPattern(
    ctx: CanvasRenderingContext2D,
    material: HumanizedFloorMaterial,
    pxPerCm: number
  ): CanvasPattern | null {
    let source = this.canvases.get(material)
    if (!source) {
      if (material === 'oak-wood') source = this.createOakWoodCanvas()
      else if (material === 'marble-tile') source = this.createMarbleTileCanvas()
      else source = this.createOutdoorStoneCanvas()
      this.canvases.set(material, source)
    }

    const pattern = ctx.createPattern(source, 'repeat')
    if (!pattern) return null

    const worldSpanCm = material === 'oak-wood' ? 190 : material === 'marble-tile' ? 160 : 150
    const scale = Math.max(0.25, Math.min(2.2, (worldSpanCm * pxPerCm) / source.width))
    if (typeof DOMMatrix !== 'undefined' && pattern.setTransform) {
      const m = new DOMMatrix().scale(scale, scale)
      pattern.setTransform(m)
    }
    return pattern
  }
}


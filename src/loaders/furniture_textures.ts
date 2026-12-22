/**
 * Surface textures for the built-in furniture, drawn in code so the project ships
 * no third-party images. Without a document (tests, server) there is no texture
 * and the material keeps its plain colour.
 */
import * as THREE from 'three'

export type FurnitureTextureKind =
  | 'oak'
  | 'walnut'
  | 'weave'
  | 'speckle'
  | 'brick'
  | 'rug'
  | 'screen'

const SIZE = 256
const cache = new Map<FurnitureTextureKind, THREE.CanvasTexture>()

/** Small repeatable random numbers, so a texture looks the same on every visit */
export function seeded(seed: number): () => number {
  let state = seed % 2147483647 || 1
  return () => {
    state = (state * 48271) % 2147483647
    return state / 2147483647
  }
}

function wood(ctx: CanvasRenderingContext2D, base: string, grain: string, seed: number) {
  const random = seeded(seed)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.strokeStyle = grain
  for (let i = 0; i < 90; i++) {
    const y = random() * SIZE
    const bend = (random() - 0.5) * 9
    ctx.globalAlpha = 0.12 + random() * 0.3
    ctx.lineWidth = 0.5 + random() * 2
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(SIZE * 0.33, y + bend, SIZE * 0.66, y - bend, SIZE, y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

const DRAW: Record<FurnitureTextureKind, (ctx: CanvasRenderingContext2D) => void> = {
  oak: (ctx) => wood(ctx, '#cdb08c', '#8a6a48', 11),
  walnut: (ctx) => wood(ctx, '#7b573c', '#432c1c', 23),
  // light greys, multiplied by the fabric colour of each material
  weave: (ctx) => {
    const random = seeded(5)
    ctx.fillStyle = '#f2f2f2'
    ctx.fillRect(0, 0, SIZE, SIZE)
    for (let y = 0; y < SIZE; y += 3) {
      for (let x = 0; x < SIZE; x += 3) {
        const v = Math.round(214 + random() * 41)
        ctx.fillStyle = `rgb(${v},${v},${v})`
        ctx.fillRect(x + (y % 6 === 0 ? 1 : 0), y, 2, 2)
      }
    }
  },
  speckle: (ctx) => {
    const random = seeded(7)
    ctx.fillStyle = '#f4f4f4'
    ctx.fillRect(0, 0, SIZE, SIZE)
    for (let i = 0; i < 2600; i++) {
      const v = Math.round(150 + random() * 90)
      ctx.fillStyle = `rgb(${v},${v},${v})`
      ctx.fillRect(random() * SIZE, random() * SIZE, 1 + random() * 2, 1 + random() * 2)
    }
  },
  brick: (ctx) => {
    const random = seeded(19)
    ctx.fillStyle = '#c9bfb2'
    ctx.fillRect(0, 0, SIZE, SIZE)
    const rows = 8
    const height = SIZE / rows
    const width = SIZE / 3
    for (let r = 0; r < rows; r++) {
      for (let c = -1; c < 4; c++) {
        const shade = Math.round(random() * 24)
        ctx.fillStyle = `rgb(${150 + shade},${78 + shade},${58 + shade})`
        ctx.fillRect(c * width + (r % 2 ? width / 2 : 0) + 2, r * height + 2, width - 4, height - 4)
      }
    }
  },
  rug: (ctx) => {
    const random = seeded(31)
    ctx.fillStyle = '#e4ded3'
    ctx.fillRect(0, 0, SIZE, SIZE)
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = random() > 0.5 ? 'rgba(120,108,92,0.14)' : 'rgba(255,255,255,0.35)'
      ctx.fillRect(random() * SIZE, random() * SIZE, 2, 2)
    }
    ctx.strokeStyle = '#8f8576'
    ctx.lineWidth = 5
    ctx.strokeRect(14, 14, SIZE - 28, SIZE - 28)
    ctx.lineWidth = 2
    ctx.strokeRect(24, 24, SIZE - 48, SIZE - 48)
  },
  screen: (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, SIZE)
    sky.addColorStop(0, '#22324f')
    sky.addColorStop(0.55, '#c77b5a')
    sky.addColorStop(0.62, '#2f4858')
    sky.addColorStop(1, '#101c26')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.fillStyle = '#17242f'
    ctx.beginPath()
    ctx.moveTo(0, SIZE * 0.66)
    ctx.lineTo(SIZE * 0.3, SIZE * 0.42)
    ctx.lineTo(SIZE * 0.52, SIZE * 0.62)
    ctx.lineTo(SIZE * 0.72, SIZE * 0.36)
    ctx.lineTo(SIZE, SIZE * 0.66)
    ctx.fill()
  }
}

export function furnitureTexture(kind: FurnitureTextureKind): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const cached = cache.get(kind)
  if (cached) return cached

  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  DRAW[kind](ctx)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  cache.set(kind, texture)
  return texture
}

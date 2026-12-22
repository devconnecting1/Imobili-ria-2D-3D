/** Procedural surfaces drawn once on a canvas, so the render needs no image downloads. */

import * as THREE from 'three'
import { seeded } from './random'

/** Size of one repeating floor tile, metres */
export const PLANK_TILE = { width: 2.4, depth: 2.22 }
const PLANKS = 12
const SIZE = 1024

function drawPlank(
  color: CanvasRenderingContext2D,
  rough: CanvasRenderingContext2D,
  random: () => number,
  x: number,
  y: number,
  length: number,
  height: number
): void {
  const tone = random()
  const lightness = 63 + tone * 9
  const hue = 31 + random() * 4
  const saturation = 34 + random() * 8
  color.save()
  color.beginPath()
  color.rect(x, y, length, height)
  color.clip()
  color.fillStyle = `hsl(${hue} ${saturation}% ${lightness}%)`
  color.fillRect(x, y, length, height)
  // grain: long, faint, slightly wavy strokes
  for (let i = 0; i < 46; i++) {
    const gy = y + random() * height
    const gx = x + random() * length - length * 0.2
    const run = length * (0.2 + random() * 0.8)
    color.strokeStyle = `hsla(${hue - 4} ${saturation + 6}% ${lightness - 20 - random() * 12}% / ${0.06 + random() * 0.16})`
    color.lineWidth = 0.6 + random() * 1.8
    color.beginPath()
    color.moveTo(gx, gy)
    color.bezierCurveTo(
      gx + run * 0.33,
      gy + (random() - 0.5) * 7,
      gx + run * 0.66,
      gy + (random() - 0.5) * 7,
      gx + run,
      gy + (random() - 0.5) * 4
    )
    color.stroke()
  }
  color.restore()
  color.fillStyle = 'rgba(70, 48, 28, 0.55)'
  color.fillRect(x, y, length, 1.4)
  color.fillRect(x, y, 1.4, height)

  const gloss = Math.round(255 * (0.4 + random() * 0.12))
  rough.fillStyle = `rgb(${gloss},${gloss},${gloss})`
  rough.fillRect(x, y, length, height)
  rough.fillStyle = 'rgb(235,235,235)'
  rough.fillRect(x, y, length, 1.6)
}

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement('canvas')
  element.width = SIZE
  element.height = SIZE
  const context = element.getContext('2d')
  if (!context) throw new Error('Canvas 2D indisponível')
  return [element, context]
}

/** Light oak planks running across the plan, seamless in both directions. */
export function woodFloorMaterial(seed = 4): THREE.MeshStandardMaterial {
  const random = seeded(seed)
  const [colorCanvas, color] = canvas()
  const [roughCanvas, rough] = canvas()
  const height = SIZE / PLANKS
  const pxPerMetre = SIZE / PLANK_TILE.width
  for (let row = 0; row < PLANKS; row++) {
    const offset = random() * SIZE
    let used = 0
    while (used < SIZE) {
      let length = (0.95 + random() * 0.85) * pxPerMetre
      if (SIZE - used - length < 0.6 * pxPerMetre) length = SIZE - used
      const x = (offset + used) % SIZE
      const plankSeed = Math.floor(random() * 1e9)
      // draw twice so a plank crossing the right edge continues on the left
      for (const left of [x, x - SIZE]) {
        drawPlank(color, rough, seeded(plankSeed), left, row * height, length, height)
      }
      used += length
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  const roughnessMap = new THREE.CanvasTexture(roughCanvas)
  for (const texture of [map, roughnessMap]) {
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
  }
  return new THREE.MeshStandardMaterial({ map, roughnessMap, roughness: 1, metalness: 0 })
}

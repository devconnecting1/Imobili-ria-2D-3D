/** Beds, wardrobes and the rest of the bedroom and study */
import { ball, box, cyl, lathe, soft, tube, type Part } from './parts'
import type { FinishName } from './materials'

function legs(parts: Part[], finish: FinishName, x: number, z: number, height: number, radius = 2.6) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(cyl(finish, radius, radius * 0.65, height, sx * x, height / 2, sz * z, undefined, 12))
    }
  }
}

/** A few books lying on a surface at height `y` */
export function bookStack(x: number, y: number, z: number): Part[] {
  return [
    box('navy', 18, 2.6, 13, x, y + 1.3, z),
    box('linen', 17, 0.5, 12.4, x + 0.4, y + 2.85, z),
    box('mustard', 15, 2.2, 11, x - 0.6, y + 4.2, z, { y: 0.18 })
  ]
}

export function bed(W: number, H: number, D: number, pillows: 1 | 2): Part[] {
  const hw = W / 2
  const hd = D / 2
  const parts: Part[] = []
  legs(parts, 'charcoal', hw - 9, hd - 9, 8, 3)
  parts.push(soft('oak', W - 6, 17, D - 12, 0, 16.5, 2, 2.4))

  // channel-tufted headboard
  const channels = 4
  const channel = W / channels
  for (let i = 0; i < channels; i++) {
    parts.push(soft('fabric', channel - 0.2, H - 12, 9, -hw + channel * (i + 0.5), 12 + (H - 12) / 2, -hd + 4.5, 3.5))
  }

  parts.push(soft('linen', W - 12, 20, D - 18, 0, 34, 3, 5))
  // duvet draped over the lower two thirds, with its turned-down edge and a throw
  const duvet = D * 0.66
  const duvetStart = hd - 1 - duvet
  parts.push(soft('white', W - 6, 15, duvet, 0, 40.5, hd - 1 - duvet / 2, 6))
  parts.push(soft('linen', W - 4.6, 6, 20, 0, 47.4, duvetStart + 10, 2.8))
  parts.push(soft('terracotta', W - 3.6, 3, 44, 0, 48.6, hd - 34, 1.4))

  const pillowWidth = pillows === 2 ? (W - 22) / 2 : W - 36
  const offsets = pillows === 2 ? [-(pillowWidth / 2 + 3), pillowWidth / 2 + 3] : [0]
  for (const x of offsets) {
    parts.push(soft('white', pillowWidth, 13, 36, x, 51.5, -hd + 30, 6, { x: -0.22 }))
  }
  parts.push(soft('sage', Math.min(56, W * 0.42), 22, 10, pillows === 2 ? -8 : -4, 55, -hd + 50, 5, { x: -0.3 }))
  parts.push(soft('mustard', 30, 18, 9, pillows === 2 ? 30 : 20, 53, -hd + 55, 4.5, { x: -0.3, y: -0.15 }))
  return parts
}

export function nightstand(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const parts: Part[] = []
  legs(parts, 'charcoal', hw - 3, hd - 3, 12, 1.8)
  parts.push(soft('oak', W, 29, D - 1.6, 0, 26.5, -0.8, 1.6))
  for (const y of [19.5, 33.5]) {
    parts.push(soft('white', W - 5, 12, 1.6, 0, y, hd - 1.4, 0.6))
    parts.push(ball('charcoal', 0.9, 0, y, hd - 0.9))
  }
  parts.push(...bookStack(-9, 41, -2))
  // bedside lamp
  parts.push(cyl('charcoal', 4, 4.4, 1.4, 10, 41.7, -4))
  parts.push(cyl('charcoal', 0.7, 0.7, 5, 10, 44.6, -4))
  parts.push(cyl('linen', 5, 6.8, H - 45, 10, 45 + (H - 45) / 2, -4, undefined, 24, true))
  return parts
}

export function wardrobe(W: number, H: number, D: number, doors: 2 | 3): Part[] {
  const hd = D / 2
  const parts: Part[] = [
    box('charcoal', W - 6, 8, D - 8, 0, 4, -2.6),
    soft('white', W - 0.4, H - 10, D - 4.6, 0, 8 + (H - 10) / 2, -2.3, 0.8),
    soft('oak', W, 2, D - 3.6, 0, H - 1, -1.8, 0.6)
  ]
  const bay = (W - 2) / doors
  const width = bay - 0.8
  for (let i = 0; i < doors; i++) {
    const x = -W / 2 + 1 + bay * (i + 0.5)
    const mirrored = doors === 3 && i === 1
    parts.push(soft('white', width, H - 14, 2, x, 10 + (H - 14) / 2, hd - 3.4, 0.6))
    if (mirrored) parts.push(box('mirror', width - 8, H - 34, 0.4, x, 10 + (H - 14) / 2, hd - 2.2))
    const handle = i % 2 === 0 ? x + width / 2 - 3.5 : x - width / 2 + 3.5
    parts.push(soft('charcoal', 1.4, 64, 1.8, handle, 112, hd - 1.5, 0.6))
  }
  return parts
}

export function dresser(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const parts: Part[] = []
  legs(parts, 'walnut', hw - 7, hd - 7, 15, 2.8)
  const top = H - 6
  parts.push(soft('oak', W - 1, top - 17, D - 2.4, 0, 14 + (top - 17) / 2, -1.2, 1.2))
  parts.push(soft('oak', W, 3, D, 0, top - 1.5, 0, 1))
  const rows = 3
  const height = (top - 22) / rows
  for (let r = 0; r < rows; r++) {
    for (const side of [-1, 1]) {
      const y = 16 + height * (r + 0.5)
      parts.push(soft('white', hw - 4, height - 1.6, 1.6, side * (hw / 2 - 0.5), y, hd - 1.3, 0.6))
      parts.push(soft('charcoal', 11, 1.3, 1, side * (hw / 2 - 0.5), y + 2, hd - 0.5, 0.4))
    }
  }
  parts.push(...bookStack(-hw * 0.55, top, -2))
  parts.push(lathe('ceramic', [[3.4, 0], [6, 3], [3, 6], [2.4, 6]], hw * 0.5, top, -4))
  return parts
}

export function desk(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const top = 75
  const parts: Part[] = [soft('oak', W, 3.4, D, 0, top - 1.7, 0, 1)]
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(box('charcoal', 3, top - 3.4, 3, sx * (hw - 4), (top - 3.4) / 2, sz * (hd - 4)))
    }
    parts.push(box('charcoal', 2.4, 2.4, D - 11, sx * (hw - 4), 12, 0))
  }
  // drawer box hung under the right side
  parts.push(soft('white', 32, 20, D - 9, hw - 22.5, top - 13.6, 0, 1))
  for (const y of [top - 8.8, top - 18.4]) {
    parts.push(soft('charcoal', 10, 1.2, 1, hw - 22.5, y, hd - 4, 0.4))
  }
  // laptop, mouse, mug and lamp
  parts.push(soft('steel', 33, 1.3, 23, -10, top + 0.65, 3, 0.4))
  parts.push(soft('charcoal', 32, 17, 1, -10, top + 9.4, -8.6, 0.4))
  parts.push(box('screen', 30, 15, 0.3, -10, top + 9.6, -8))
  parts.push(ball('charcoal', 2.6, 14, top + 1, 8, [1, 0.45, 1.5]))
  parts.push(cyl('terracotta', 3.4, 3.2, 8.4, 17, top + 4.2, -8))
  const lampX = hw - 10
  const lampZ = -hd + 9
  parts.push(cyl('charcoal', 5.5, 6, 1.4, lampX, top + 0.7, lampZ))
  parts.push(
    tube('charcoal', 0.8, [
      [lampX, top + 1, lampZ],
      [lampX - 2, top + 13, lampZ],
      [lampX - 9, H - 4.5, lampZ + 3],
      [lampX - 15, H - 6, lampZ + 6]
    ])
  )
  parts.push(cyl('mustard', 2.6, 6, 7, lampX - 16, H - 3.5, lampZ + 6.5))
  return parts
}

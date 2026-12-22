/** Sofas, tables, the TV wall and the decoration that goes with them */
import { ball, box, cyl, fitInto, lathe, leaf, ring, soft, tube, type Part } from './parts'
import type { FinishName } from './materials'
import { seeded } from '../furniture_textures'
import { bookStack } from './bedroom'

function feet(parts: Part[], finish: FinishName, x: number, z: number, height: number, z0 = 0) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(cyl(finish, 2.4, 1.5, height, sx * x, height / 2, z0 + sz * z, undefined, 12))
    }
  }
}

function throwPillow(finish: FinishName, x: number, z: number, lean: number): Part {
  return soft(finish, 38, 34, 11, x, 58, z, 5.4, { x: -0.22, z: lean })
}

/** A sofa `W` wide and `D` deep, its middle at (cx, cz) */
function sofaBody(W: number, H: number, D: number, seats: number, cx: number, cz: number, arms: [boolean, boolean]): Part[] {
  const hw = W / 2
  const hd = D / 2
  const arm = 17
  const parts: Part[] = []
  feet(parts, 'walnut', hw - 8, hd - 8, 9, cz)
  for (const part of parts) part.geometry.translate(cx, 0, 0)

  const inner = W - arm * 2
  parts.push(soft('fabric', inner + 2, 20, D - 4, cx, 18, cz, 3))
  parts.push(soft('fabric', inner + 2, 50, 18, cx, 45, cz - hd + 9, 6))
  if (arms[0]) parts.push(soft('fabric', arm + 1, 52, D, cx - hw + (arm + 1) / 2, 34, cz, 7))
  if (arms[1]) parts.push(soft('fabric', arm + 1, 52, D, cx + hw - (arm + 1) / 2, 34, cz, 7))

  const seat = inner / seats
  for (let i = 0; i < seats; i++) {
    const x = cx - inner / 2 + seat * (i + 0.5)
    parts.push(soft('cushion', seat - 0.6, 15, D - 27, x, 35.4, cz + 11, 5.5))
    // the back cushions are the highest point of the sofa
    parts.push(soft('cushion', seat - 1.2, H - 44, 16, x, 43 + (H - 44) / 2, cz - hd + 23, 7, { x: -0.13 }))
  }
  return parts
}

export function sofa(W: number, H: number, D: number, seats: 2 | 3): Part[] {
  const hw = W / 2
  const hd = D / 2
  return [
    ...sofaBody(W, H, D, seats, 0, 0, [true, true]),
    throwPillow('terracotta', -hw + 36, -hd + 36, 0.2),
    throwPillow('sage', hw - 36, -hd + 36, -0.2),
    // a folded throw resting on the right arm
    soft('mustard', 18, 3, 30, hw - 9, 61, 6, 1.4),
    soft('mustard', 2.4, 19, 30, hw - 18.4, 52, 6, 1.1)
  ]
}

/** An L-shaped sofa: a three-seater along the back and a chaise on the right */
export function cornerSofa(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const depth = 90
  const chaise = 92
  const cz = -hd + depth / 2
  const rest = D - depth
  return [
    ...sofaBody(W, H, depth, 3, 0, cz, [true, false]),
    soft('fabric', 18, 52, D, hw - 9, 34, 0, 7),
    soft('fabric', chaise - 18, 20, rest + 4, hw - 18 - (chaise - 18) / 2, 18, hd - (rest + 4) / 2, 3),
    soft('cushion', chaise - 19, 15, rest + 2, hw - 18 - (chaise - 18) / 2, 35.4, hd - (rest + 2) / 2 - 1, 5.5),
    cyl('walnut', 2.4, 1.5, 9, hw - chaise + 8, 4.5, hd - 8, undefined, 12),
    cyl('walnut', 2.4, 1.5, 9, hw - 8, 4.5, hd - 8, undefined, 12),
    throwPillow('terracotta', -hw + 36, cz - depth / 2 + 36, 0.2),
    throwPillow('sage', hw - 40, cz - depth / 2 + 36, -0.2),
    soft('mustard', 18, 3, 30, hw - 9, 61, hd - 34, 1.4),
    soft('mustard', 2.4, 19, 30, hw - 18.4, 52, hd - 34, 1.1)
  ]
}

export function armchair(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const parts: Part[] = []
  parts.push(soft('oak', W - 12, 8, D - 10, 0, 21, 0, 2))
  for (const sx of [-1, 1]) {
    parts.push(soft('walnut', 9, 4, D, sx * (hw - 4.5), 56, 0, 1.8))
    for (const sz of [-1, 1]) {
      parts.push(soft('walnut', 4.6, 54, 4.6, sx * (hw - 4.5), 27, sz * (hd - 7), 1.4))
    }
  }
  parts.push(soft('cushion', W - 17, 14, D - 18, 0, 32, 6, 5.5))
  parts.push(soft('cushion', W - 17, H - 35, 14, 0, 34 + (H - 35) / 2, -hd + 13, 6, { x: -0.12 }))
  parts.push(soft('terracotta', 32, 28, 9, 0, 52, -hd + 23, 4.4, { x: -0.2 }))
  return parts
}

export function chair(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const parts: Part[] = []
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(cyl('walnut', 2, 1.3, 43, sx * (hw - 4.5), 21.5, sz * (hd - 4.5), { x: -sz * 0.05, z: sx * 0.05 }, 12))
    }
    parts.push(cyl('walnut', 1.5, 1.6, 26, sx * (hw - 6), 58, -hd + 4, { x: -0.07 }, 10))
  }
  parts.push(soft('oak', W - 0.6, 4.4, D - 1, 0, 44, 0.5, 2))
  parts.push(soft('cushion', W - 8, 4, D - 9, 0, 47.6, 2, 1.9))
  parts.push(soft('oak', W - 0.6, 15, 3.4, 0, H - 7.7, -hd + 1.9, 1.6, { x: -0.04 }))
  return parts
}

export function pouf(W: number, H: number): Part[] {
  const r = W / 2
  return [
    cyl('walnut', r - 5, r - 6, 5, 0, 2.5, 0, undefined, 32),
    lathe(
      'mustard',
      [[0, 4.5], [r - 4, 4.5], [r, 10], [r, H - 7], [r - 3, H - 1.6], [r - 9, H], [0, H]],
      0,
      0,
      0,
      1,
      32
    ),
    ring('linen', r - 3.4, 0.7, 0, H - 2, 0, { x: Math.PI / 2 }),
    ball('linen', 1.6, 0, H - 0.6, 0, [1, 0.35, 1])
  ]
}

export function coffeeTable(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const top = H - 5.4
  const parts: Part[] = [soft('oak', W, 3.6, D, 0, top - 1.8, 0, 1.6)]
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(box('charcoal', 2.6, top - 3.6, 2.6, sx * (hw - 6), (top - 3.6) / 2, sz * (hd - 6)))
    }
  }
  parts.push(soft('walnut', W - 13, 2, D - 13, 0, 11, 0, 0.8))
  parts.push(...bookStack(-hw * 0.45, top, 2))
  parts.push(lathe('ceramic', [[4, 0], [9, 2], [12, 5.4], [11, 5.4], [8, 2.6], [0, 1.4]], hw * 0.4, top, -3))
  parts.push(...bookStack(-8, 12, -4))
  return parts
}

export function diningTable(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const top = H - 2.2
  const parts: Part[] = [soft('oak', W, 3.6, D, 0, top - 1.8, 0, 1.2)]
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(cyl('walnut', 3.4, 2.2, top - 3.6, sx * (hw - 9), (top - 3.6) / 2, sz * (hd - 9), undefined, 14))
    }
    parts.push(box('walnut', 3, 5, D - 24, sx * (hw - 9), top - 6.1, 0))
  }
  parts.push(box('linen', W * 0.72, 0.3, 24, 0, top + 0.2, 0))
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (hw - 34)
      const z = sz * (hd - 16)
      parts.push(cyl('ceramic', 11, 8, 1.1, x, top + 0.6, z, undefined, 28))
      parts.push(cyl('sage', 6.6, 6, 0.4, x, top + 1.35, z, undefined, 28))
      parts.push(cyl('steel', 0.5, 0.5, 15, x + sx * 14, top + 0.5, z, { x: Math.PI / 2 }, 8))
    }
  }
  parts.push(lathe('ceramic', [[5, 0], [10, 1], [12, 2.2], [11, 2.2], [0, 0.6]], 0, top, 0))
  return parts
}

export function roundTable(W: number, H: number): Part[] {
  const r = W / 2
  const top = H - 4
  return [
    cyl('oak', r, r - 1.5, 3.6, 0, top - 1.8, 0, undefined, 48),
    cyl('walnut', 4, 6, top - 6.6, 0, 3 + (top - 6.6) / 2, 0),
    cyl('charcoal', 26, 30, 3, 0, 1.5, 0, undefined, 40),
    lathe('ceramic', [[4, 0], [7.5, 2.4], [4, 4], [3, 4]], 0, top, 0),
    ball('leaf', 1.8, 1.4, H - 0.9, 0, [1.4, 0.5, 1]),
    ball('leafLight', 1.6, -1.6, H - 0.8, 0.8, [1.2, 0.5, 1])
  ]
}

export function sideTable(W: number, H: number): Part[] {
  const r = W / 2
  const top = H - 7
  const parts: Part[] = [
    cyl('oak', r, r - 1, 3, 0, top - 1.5, 0, undefined, 36),
    cyl('walnut', r - 7, r - 7, 2, 0, 18, 0, undefined, 36)
  ]
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 2
    parts.push(cyl('charcoal', 1.6, 1.2, top - 3, Math.cos(angle) * (r - 6), (top - 3) / 2, Math.sin(angle) * (r - 6), undefined, 10))
  }
  parts.push(...bookStack(-5, top, 3))
  parts.push(cyl('terracotta', 3.4, 3.2, 7, 9, top + 3.5, -6))
  return parts
}

export function floorLamp(W: number, H: number): Part[] {
  const r = W / 2
  return [
    cyl('charcoal', r - 5, r - 4, 2.4, 0, 1.2, 0, undefined, 32),
    cyl('charcoal', 1.2, 1.2, H - 20, 0, 2.4 + (H - 20) / 2, 0, undefined, 10),
    ball('ceramic', 4.6, 0, H - 18, 0),
    cyl('linen', r - 6, r, 27, 0, H - 13.5, 0, undefined, 36, true),
    ring('charcoal', r - 6, 0.4, 0, H - 0.4, 0, { x: Math.PI / 2 })
  ]
}

export function tvConsole(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const top = 45
  const parts: Part[] = []
  feet(parts, 'charcoal', hw - 12, hd - 7, 10)
  parts.push(soft('oak', W - 2, top - 13, D - 3, 0, 10 + (top - 13) / 2, -0.6, 1.2))
  parts.push(soft('walnut', W, 3, D, 0, top - 1.5, 0, 1))
  // slatted middle doors between two plain drawers
  for (let i = -13; i <= 13; i++) {
    parts.push(box('oak', 2.6, top - 17, 1.6, i * 3.9, 10 + (top - 13) / 2, hd - 1.9))
  }
  for (const side of [-1, 1]) {
    parts.push(soft('white', 32, top - 17, 1.6, side * (hw - 19), 10 + (top - 13) / 2, hd - 1.9, 0.6))
    parts.push(soft('charcoal', 12, 1.3, 1, side * (hw - 19), top - 10, hd - 0.9, 0.4))
  }
  // 55" TV on its stand, with a soundbar in front
  const tvHeight = 73
  const tvY = H - tvHeight / 2
  parts.push(soft('charcoal', 128, tvHeight, 3, 0, tvY, -hd + 5, 1))
  parts.push(box('screen', 125, tvHeight - 3.4, 0.4, 0, tvY, -hd + 6.7))
  parts.push(soft('charcoal', 46, 1.6, 17, 0, top + 0.8, -hd + 10, 0.6))
  parts.push(box('charcoal', 8, H - tvHeight - top - 1, 3, 0, top + 1 + (H - tvHeight - top - 1) / 2, -hd + 5))
  parts.push(soft('charcoal', 84, 6, 9, 0, top + 3, 6, 2.8))
  // books on one end, a plant on the other
  const books: [FinishName, number, number][] = [['navy', 4, 24], ['linen', 3, 21], ['terracotta', 3.4, 23], ['mustard', 2.6, 19]]
  let x = -hw + 8
  for (const [finish, width, height] of books) {
    parts.push(box(finish, width, height, 16, x + width / 2, top + height / 2, -6))
    x += width + 0.3
  }
  parts.push(lathe('ceramic', [[4.5, 0], [6.5, 3], [6.5, 9], [5.5, 9]], hw - 13, top, -5))
  const random = seeded(41)
  for (let i = 0; i < 14; i++) {
    parts.push(
      leaf(i % 2 ? 'leaf' : 'leafLight', 9 + random() * 4, 4.6, hw - 13, top + 9 + random() * 4, -5, (i / 14) * Math.PI * 2, 0.4 + random() * 0.7)
    )
  }
  return parts
}

export function rug(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const parts: Part[] = [box('rug', W - 7, H, D, 0, H / 2, 0)]
  const strands = Math.floor(D / 4)
  for (let i = 0; i < strands; i++) {
    const z = -D / 2 + (D / strands) * (i + 0.5)
    for (const side of [-1, 1]) {
      parts.push(box('linen', 3.5, H * 0.4, 1.3, side * (hw - 1.75), H * 0.2, z))
    }
  }
  return parts
}

export function slimConsole(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const top = H - 10
  const parts: Part[] = [soft('oak', W, 3, D, 0, top - 1.5, 0, 1)]
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(box('charcoal', 2, top - 3, 2, sx * (hw - 2), (top - 3) / 2, sz * (hd - 2)))
    }
  }
  parts.push(soft('white', W - 9, 9, D - 4, 0, top - 7.6, 0, 0.8))
  parts.push(soft('charcoal', 14, 1.2, 1, 0, top - 7.6, hd - 1.6, 0.4))
  parts.push(soft('walnut', W - 8, 2, D - 6, 0, 17, 0, 0.8))
  parts.push(lathe('ceramic', [[3, 0], [5.4, 3], [2.6, 7], [2.2, 10], [2.8, 10]], -hw * 0.45, top, 0))
  parts.push(...bookStack(hw * 0.4, top, 0))
  parts.push(cyl('steel', 6, 6.4, 0.8, -3, top + 0.4, 0, undefined, 24))
  return parts
}

export function bookshelf(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const parts: Part[] = [box('oak', W - 5, H - 4, 0.8, 0, 2 + (H - 4) / 2, -hd + 0.4)]
  for (const side of [-1, 1]) parts.push(soft('oak', 2.5, H, D, side * (hw - 1.25), H / 2, 0, 0.6))
  const shelves = 6
  const gap = (H - 2.2) / (shelves - 1)
  const random = seeded(97)
  const colours: FinishName[] = ['navy', 'terracotta', 'linen', 'mustard', 'sage', 'white', 'charcoal']
  for (let s = 0; s < shelves; s++) {
    const y = 1.1 + gap * s
    parts.push(box('oak', W - 5, 2.2, D - 1, 0, y, 0.4))
    if (s === shelves - 1) continue
    let x = -hw + 4 + random() * 4
    const end = s % 2 ? hw - 26 : hw - 6
    while (x < end) {
      const width = 2.2 + random() * 3
      const height = gap * (0.45 + random() * 0.32)
      parts.push(box(colours[Math.floor(random() * colours.length)], width, height, D * 0.62, x + width / 2, y + 1.1 + height / 2, -hd + 2 + D * 0.31))
      x += width + 0.25
    }
    if (s % 2) {
      parts.push(lathe('ceramic', [[3.6, 0], [6.4, 4], [3.4, 9], [3, 12], [3.6, 12]], hw - 14, y + 1.1, -1))
    }
  }
  return parts
}

export function plantPot(W: number, H: number, D: number): Part[] {
  const parts: Part[] = [
    lathe('terracotta', [[0, 0], [12, 0], [13, 1.5], [17.5, 33], [18.5, 36], [16.5, 36], [15.5, 33]], 0, 0, 0),
    cyl('soil', 15.8, 15.6, 1, 0, 32.6, 0, undefined, 28),
    tube('walnut', 1.7, [[0, 32, 0], [1.6, 52, -0.6], [-0.6, 70, 0.6], [0.6, 88, 0]]),
    tube('walnut', 0.9, [[1.2, 54, -0.4], [8, 66, 3], [11, 76, 4]]),
    tube('walnut', 0.9, [[-0.2, 66, 0.4], [-8, 77, -3], [-10, 86, -5]])
  ]
  const random = seeded(73)
  const foliage: Part[] = []
  for (let i = 0; i < 110; i++) {
    const yaw = random() * Math.PI * 2
    const lift = random() * 2 - 1
    const spread = Math.sqrt(1 - lift * lift) * (0.35 + random() * 0.65)
    foliage.push(
      leaf(i % 3 ? 'leaf' : 'leafLight', 11 + random() * 5, 6 + random() * 2, Math.cos(yaw) * spread * 14, 86 + lift * 20, -Math.sin(yaw) * spread * 13, yaw, random() * 1.1 - 0.45)
    )
  }
  return [...parts, ...fitInto(foliage, [-W / 2, 58, -D / 2], [W / 2, H, D / 2])]
}

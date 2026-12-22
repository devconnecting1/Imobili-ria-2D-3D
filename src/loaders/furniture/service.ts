/** Kitchen, bathroom, laundry and barbecue */
import { ball, box, cyl, lathe, ring, soft, tube, type Part } from './parts'

export function kitchenCounter(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const top = 88
  const parts: Part[] = [
    box('charcoal', W - 4, 9, D - 8, 0, 4.5, -3),
    soft('white', W - 1.2, top - 13.5, D - 3.4, 0, 9 + (top - 13.5) / 2, -1.4, 0.6)
  ]
  const doors = 4
  const door = (W - 6) / doors
  for (let i = 0; i < doors; i++) {
    const x = -hw + 3 + door * (i + 0.5)
    parts.push(soft('white', door - 0.9, top - 17, 1.6, x, 9 + (top - 14) / 2, hd - 2.3, 0.5))
    parts.push(soft('steel', 16, 1.4, 1.8, x, top - 11, hd - 0.9, 0.6))
  }
  // granite counter, cut around the sink
  const sink = { x: hw * 0.28, z: 1, w: 54, d: 36 }
  const left = sink.x - sink.w / 2
  const right = sink.x + sink.w / 2
  const back = sink.z - sink.d / 2
  const front = sink.z + sink.d / 2
  const slab = (x0: number, x1: number, z0: number, z1: number) =>
    box('granite', x1 - x0, 4.5, z1 - z0, (x0 + x1) / 2, top - 2.25, (z0 + z1) / 2)
  parts.push(slab(-hw, left, -hd, hd - 0.4), slab(right, hw, -hd, hd - 0.4))
  parts.push(slab(left, right, -hd, back), slab(left, right, front, hd - 0.4))
  parts.push(box('steel', sink.w, 0.6, sink.d, sink.x, top - 4.2, sink.z))
  for (const side of [-1, 1]) {
    parts.push(box('steel', 1, 4.6, sink.d + 1, sink.x + side * (sink.w / 2 - 0.1), top - 1.9, sink.z))
    parts.push(box('steel', sink.w - 1.2, 4.6, 1, sink.x, top - 1.9, sink.z + side * (sink.d / 2 - 0.1)))
  }
  parts.push(cyl('charcoal', 3, 3, 0.3, sink.x, top - 3.7, sink.z, undefined, 16))
  // gooseneck tap
  parts.push(cyl('steel', 2.6, 2.8, 3, sink.x, top + 1.5, back - 4.5))
  parts.push(
    tube('steel', 1.4, [
      [sink.x, top + 2, back - 4.5],
      [sink.x, top + 19, back - 4.5],
      [sink.x, top + 22, back + 1],
      [sink.x, top + 20, back + 8],
      [sink.x, top + 16, back + 9]
    ])
  )
  parts.push(box('steel', 8, 1.5, 1.5, sink.x + 5, top + 8, back - 4.5))
  // tiled backsplash, then the things that live on a counter
  parts.push(box('ceramic', W, H - top, 1.2, 0, top + (H - top) / 2, -hd + 0.6))
  parts.push(soft('oak', 30, 1.8, 22, -hw + 46, top + 0.9, 4, 0.8))
  parts.push(ball('ember', 3.2, -hw + 40, top + 4.6, 2), ball('leafLight', 3, -hw + 47, top + 4.4, 7))
  parts.push(cyl('ceramic', 5, 5, 14, -hw + 13, top + 7, -hd + 10))
  parts.push(cyl('walnut', 5.3, 5.3, 2, -hw + 13, top + 15, -hd + 10))
  parts.push(cyl('ceramic', 4, 4, 10, -hw + 25, top + 5, -hd + 9))
  parts.push(cyl('walnut', 4.3, 4.3, 2, -hw + 25, top + 11, -hd + 9))
  return parts
}

export function stove(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const top = H - 2.6
  const parts: Part[] = []
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(cyl('charcoal', 2, 2.2, 3, sx * (hw - 5), 1.5, sz * (hd - 8) - 2, undefined, 10))
    }
  }
  parts.push(soft('steel', W - 1, top - 5.4, D - 5, 0, 3 + (top - 5.4) / 2, -2.2, 1))
  parts.push(soft('blackGlass', W, 2.4, D - 3.2, 0, top - 1.2, -1.6, 0.6))
  for (const x of [-14, 14]) {
    for (const z of [-13.75, 10.25]) {
      parts.push(ring('steel', 8, 0.8, x, top + 0.5, z, { x: Math.PI / 2 }))
      parts.push(cyl('charcoal', 4.6, 5.4, 1.4, x, top + 0.7, z))
      parts.push(box('charcoal', 22, 1.1, 1.2, x, H - 0.55, z))
    }
    for (const dx of [-9, 0, 9]) parts.push(box('charcoal', 1.2, 1.1, 46, x + dx, H - 1, -1.75))
  }
  parts.push(box('steel', W - 2, 2.4, 1.2, 0, H - 1.4, -hd + 0.65))
  parts.push(soft('charcoal', W - 4, 9, 2, 0, top - 8, hd - 3.6, 0.5))
  for (let i = -2; i <= 2; i++) {
    parts.push(cyl('steel', 2, 2.1, 2.4, i * 10, top - 8, hd - 1.4, { x: Math.PI / 2 }, 16))
  }
  parts.push(soft('steel', W - 8, 50, 2.2, 0, 41, hd - 3.6, 0.6))
  parts.push(box('blackGlass', W - 20, 28, 0.4, 0, 38, hd - 2.35))
  parts.push(cyl('steel', 1.2, 1.2, W - 14, 0, 62, hd - 1.25, { z: Math.PI / 2 }, 12))
  for (const x of [-21, 21]) parts.push(box('steel', 2, 2, 2.6, x, 62, hd - 2))
  return parts
}

export function fridge(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const parts: Part[] = []
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(cyl('charcoal', 3, 2.8, 4, sx * (hw - 8), 2, sz * (hd - 12) - 3, undefined, 10))
    }
  }
  parts.push(soft('steel', W, H - 4, D - 6.4, 0, 4 + (H - 4) / 2, -3.2, 2.4))
  const freezer = 52
  parts.push(soft('steel', W - 1, freezer, 4.4, 0, H - 2 - freezer / 2, hd - 4.2, 1.8))
  parts.push(soft('steel', W - 1, H - freezer - 10, 4.4, 0, 7 + (H - freezer - 10) / 2, hd - 4.2, 1.8))
  parts.push(soft('charcoal', 2.6, 34, 2.4, -hw + 7, H - 2 - freezer / 2, hd - 1.2, 1))
  parts.push(soft('charcoal', 2.6, 56, 2.4, -hw + 7, H - freezer - 38, hd - 1.2, 1))
  parts.push(box('blackGlass', 17, 24, 0.5, 12, H - freezer - 22, hd - 1.8))
  parts.push(box('charcoal', 9, 3, 0.7, 12, H - freezer - 29, hd - 1.5))
  return parts
}

export function shower(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const front = hd - 2.6
  const parts: Part[] = [
    soft('ceramic', W, 6, D, 0, 3, 0, 1.6),
    cyl('steel', 4.4, 4.4, 0.3, -hw * 0.25, 6.1, -4, undefined, 24),
    box('glass', hw - 0.6, 188, 0.9, -hw / 2 + 0.3, 101, front - 1),
    box('glass', hw + 3.4, 188, 0.9, hw / 2 - 2.3, 101, front + 1),
    box('charcoal', W, 3, 4.4, 0, 196.5, front),
    box('charcoal', W, 2, 4.4, 0, 7, front),
    box('charcoal', 1.8, 188, 2.6, -hw + 1, 101.4, front),
    box('charcoal', 1.8, 188, 2.6, hw - 1, 101.4, front),
    soft('charcoal', 1.6, 36, 3.4, 2, 108, front + 0.8, 0.7)
  ]
  // shower column, rain head, mixer and hand shower on the left wall
  const wall = -hw + 3
  parts.push(tube('charcoal', 1.2, [[wall, 86, -8], [wall, 150, -8], [wall, 194, -8], [wall + 6, H - 1.4, -8], [wall + 22, H - 1.6, -8]]))
  parts.push(cyl('charcoal', 11, 11, 1.6, wall + 25, H - 3.6, -8, undefined, 28))
  parts.push(cyl('steel', 3.6, 3.6, 2.6, -hw + 2.4, 104, -8, { z: Math.PI / 2 }))
  parts.push(cyl('charcoal', 2.2, 1.4, 12, wall + 2, 132, 4, { z: -0.35 }, 12))
  parts.push(tube('charcoal', 0.6, [[wall, 101, -8], [wall + 3, 84, -2], [wall + 2, 104, 4], [wall + 1, 127, 4]]))
  // corner shelf with bottles
  parts.push(soft('stone', 11, 1.8, 30, -hw + 5.5, 118, -hd + 17, 0.6))
  parts.push(cyl('terracotta', 3, 3, 15, -hw + 5.5, 126.4, -hd + 9))
  parts.push(cyl('sage', 2.8, 2.8, 12, -hw + 5.5, 124.9, -hd + 17))
  parts.push(cyl('ceramic', 3, 3, 9, -hw + 5.5, 123.4, -hd + 25))
  return parts
}

export function toilet(W: number, H: number, D: number): Part[] {
  const hd = D / 2
  return [
    soft('ceramic', W, 36, 18, 0, 56, -hd + 9, 3.6),
    soft('ceramic', W - 0.2, 4, 19, 0, H - 3, -hd + 9.6, 1.5),
    cyl('steel', 3.4, 3.4, 1, 0, H - 0.6, -hd + 9.6, undefined, 24),
    soft('ceramic', 30, 36, 18, 0, 20, -13, 4),
    lathe('ceramic', [[0, 0], [12, 0], [12.4, 6], [11.6, 16], [13, 26], [16.4, 36], [17.5, 42], [0, 42]], 0, 0, 9.6, 1.33),
    ring('white', 14.6, 1.9, 0, 43.2, 9.6, { x: Math.PI / 2 }, [1, 1, 1.33]),
    lathe('white', [[0, 0], [16.4, 0], [16, 1.6], [12, 2.6], [0, 2.8]], 0, 44.2, 9.6, 1.32)
  ]
}

export function vanity(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const parts: Part[] = []
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(cyl('charcoal', 1.8, 1.4, 14, sx * (hw - 5), 7, sz * (hd - 6) - 1, undefined, 10))
    }
  }
  parts.push(soft('oak', W - 2, 50, D - 3, 0, 39, -1.1, 1))
  for (const y of [26.5, 51]) {
    parts.push(soft('white', W - 6, 21, 1.6, 0, y, hd - 1.7, 0.6))
    parts.push(soft('charcoal', 20, 1.4, 1.2, 0, y + 6, hd - 0.6, 0.5))
  }
  const counter = 68
  parts.push(soft('stone', W, 4, D, 0, counter - 2, 0, 0.7))
  parts.push(lathe('ceramic', [[0, 0], [7, 0], [14, 1.6], [17.4, 9], [18, 11], [16.6, 11], [13, 3.4], [0, 2]], 0, counter, 1))
  parts.push(cyl('charcoal', 2.2, 2.4, 2, 0, counter + 1, -hd + 6))
  parts.push(
    tube('charcoal', 1.3, [
      [0, counter, -hd + 6],
      [0, H - 4, -hd + 6],
      [0, H - 1.4, -hd + 10],
      [0, H - 4, -hd + 15]
    ])
  )
  parts.push(cyl('terracotta', 2.8, 3, 11, hw - 8, counter + 5.5, -hd + 10))
  parts.push(cyl('charcoal', 0.7, 0.7, 3.4, hw - 8, counter + 12.6, -hd + 10))
  parts.push(soft('linen', 11, 2.4, 26, -hw + 7, counter + 1.2, 4, 1))
  parts.push(soft('sage', 10, 2, 24, -hw + 7, counter + 3.4, 4, 0.8))
  return parts
}

export function washingMachine(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const front = hd - 4.3
  const parts: Part[] = []
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(cyl('charcoal', 3, 3.2, 3, sx * (hw - 7), 1.5, sz * (hd - 9) - 2, undefined, 10))
    }
  }
  parts.push(soft('white', W, H - 2, D - 4.3, 0, 2 + (H - 2) / 2, -2.15, 2.6))
  parts.push(soft('charcoal', W - 4, 12, 1.4, 0, H - 10, front + 0.5, 0.5))
  parts.push(box('screen', 13, 5, 0.4, 4, H - 10, front + 1.35))
  parts.push(cyl('steel', 3.4, 3.6, 2.8, 21, H - 10, front + 2.4, { x: Math.PI / 2 }, 24))
  parts.push(soft('white', 18, 8, 1, -17, H - 10, front + 1.6, 0.4))
  parts.push(ring('steel', 17, 3, 0, 40, hd - 3.6))
  parts.push(cyl('blackGlass', 15, 15, 1.6, 0, 40, front + 0.6, { x: Math.PI / 2 }, 32))
  parts.push(soft('steel', 3, 12, 2.4, 18, 40, hd - 1.2, 1))
  return parts
}

export function laundryTank(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const rim = 84
  const parts: Part[] = [
    soft('ceramic', 22, 52, 20, 0, 26, -6, 3),
    soft('ceramic', W, 30, 4.4, 0, rim - 15, hd - 2.2, 1.6),
    soft('ceramic', W, 30, 4.4, 0, rim - 15, -hd + 2.2, 1.6),
    soft('ceramic', W - 8, 4, D - 8, 0, rim - 28, 0, 1)
  ]
  for (const side of [-1, 1]) parts.push(soft('ceramic', 4.4, 30, D - 8.6, side * (hw - 2.2), rim - 15, 0, 1.6))
  for (let i = 0; i < 5; i++) {
    parts.push(box('ceramic', W - 16, 1.4, 2.2, 0, rim - 25.4, -8 + i * 5))
  }
  parts.push(cyl('steel', 3, 3, 0.4, 0, rim - 25.7, -hd + 9, undefined, 16))
  parts.push(
    tube('steel', 1.2, [
      [0, rim, -hd + 2.4],
      [0, H - 3, -hd + 2.4],
      [0, H - 1.2, -hd + 7],
      [0, H - 5, -hd + 12]
    ])
  )
  parts.push(cyl('steel', 2.4, 2.4, 3, 8, rim + 2, -hd + 3))
  return parts
}

export function barbecue(W: number, H: number, D: number): Part[] {
  const hw = W / 2
  const hd = D / 2
  const parts: Part[] = [
    box('brick', W, 84, D - 4, 0, 42, -2),
    box('charcoal', 46, 42, 1.4, 0, 33, hd - 3.3),
    soft('granite', W, 6, D, 0, 87, 0, 1)
  ]
  // firewood in the niche under the counter
  for (const [x, y] of [[-14, 17], [-4, 17], [6, 17], [15, 17], [-9, 25], [1, 25], [10, 25]]) {
    parts.push(cyl('walnut', 4.6, 4.6, 2.4, x, y, hd - 1.7, { x: Math.PI / 2 }, 10))
  }
  for (const side of [-1, 1]) parts.push(box('brick', 10, 56, D - 10, side * (hw - 5), 118, -3))
  parts.push(box('charcoal', W - 20, 56, 6, 0, 118, -hd + 5))
  parts.push(box('charcoal', W - 22, 3, D - 20, 0, 91.8, -5))
  for (let i = 0; i < 9; i++) {
    parts.push(ball('ember', 2.4, -22 + i * 5.5, 94, -6 + (i % 3) * 6, [1, 0.6, 1]))
  }
  // grill rods and two skewers over the fire
  for (let i = 0; i < 8; i++) parts.push(cyl('steel', 0.5, 0.5, D - 16, -24.5 + i * 7, 104, -3, { x: Math.PI / 2 }, 8))
  for (const x of [-14, 12]) {
    parts.push(cyl('steel', 0.45, 0.45, D - 8, x, 112, 0, { x: Math.PI / 2 }, 8))
    for (let i = 0; i < 4; i++) parts.push(soft('meat', 6, 5, 7, x, 112, -14 + i * 9, 1.8))
  }
  parts.push(box('brick', W, 22, D - 4, 0, 157, -2))
  parts.push(soft('white', W - 14, 16, D - 16, 0, 176, -7, 1.6))
  parts.push(box('white', 34, H - 188, 28, 0, 184 + (H - 188) / 2, -hd + 16))
  parts.push(box('granite', 40, 4, 34, 0, H - 2, -hd + 19))
  return parts
}

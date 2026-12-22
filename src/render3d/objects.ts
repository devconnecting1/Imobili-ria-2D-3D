/** Staging pieces built from geometry: the TV, stacks of books and potted plants. */

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { seeded } from './random'

function standard(color: string, roughness: number, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

function rounded(
  group: THREE.Group,
  material: THREE.Material,
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  radius = 0.004
): THREE.Mesh {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 2, radius), material)
  mesh.position.set(x, y, z)
  group.add(mesh)
  return mesh
}

/** A 55" television on two feet, screen towards +z. */
export function makeTv(): THREE.Group {
  const tv = new THREE.Group()
  const screen = standard('#0d0e11', 0.08, 0.2)
  const body = standard('#1c1d20', 0.35, 0.3)
  rounded(tv, body, 1.3, 0.74, 0.024, 0, 0.43, -0.006)
  rounded(tv, screen, 1.27, 0.71, 0.012, 0, 0.43, 0.012)
  for (const x of [-0.45, 0.45]) {
    rounded(tv, body, 0.03, 0.02, 0.22, x, 0.01, 0)
    rounded(tv, body, 0.03, 0.06, 0.02, x, 0.04, -0.006)
  }
  return tv
}

export function makeBooks(seed: number): THREE.Group {
  const random = seeded(seed)
  const books = new THREE.Group()
  const pages = standard('#eee8da', 0.85)
  let height = 0
  const sizes: [string, number, number][] = [
    ['#3f4a52', 0.27, 0.2],
    ['#d8cfbd', 0.24, 0.18],
    ['#8a5a3e', 0.2, 0.15]
  ]
  for (const [color, width, depth] of sizes) {
    const book = new THREE.Group()
    const cover = standard(color, 0.6)
    rounded(book, cover, width, 0.004, depth, 0, 0.002, 0, 0.0015)
    rounded(book, pages, width - 0.01, 0.02, depth - 0.01, 0, 0.014, 0, 0.0015)
    rounded(book, cover, width, 0.004, depth, 0, 0.026, 0, 0.0015)
    book.position.y = height
    book.rotation.y = THREE.MathUtils.degToRad((random() - 0.5) * 18)
    books.add(book)
    height += 0.028
  }
  return books
}

/** A broad leaf with a folded midrib, wavy edge and drooping tip, growing along +x. */
function leafGeometry(length: number, width: number, curl: number, wave: number): THREE.BufferGeometry {
  const along = 14
  const across = 8
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  for (let i = 0; i <= along; i++) {
    const t = i / along
    const half = (width / 2) * Math.max(0.02, Math.sin(Math.PI * (0.04 + 0.93 * t ** 0.85))) ** 0.75
    const droop = -curl * length * t ** 2.2
    for (let j = 0; j <= across; j++) {
      const s = (j / across) * 2 - 1
      const fold = 0.16 * half * Math.abs(s) ** 1.3
      const ripple = 0.05 * half * Math.sin(t * 17 + wave) * Math.abs(s)
      positions.push(t * length, droop + fold + ripple, -s * half)
      // lighter midrib and veins
      const vein = Math.abs(s) < 0.13 ? 1.55 : 1 + 0.16 * Math.max(0, Math.sin(t * 40 - Math.abs(s) * 9))
      colors.push(vein, vein, vein)
    }
  }
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j
      indices.push(a, a + across + 1, a + across + 2, a, a + across + 2, a + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function stem(from: THREE.Vector3, to: THREE.Vector3, radius: number, material: THREE.Material): THREE.Mesh {
  const axis = to.clone().sub(from)
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.7, radius, axis.length(), 8), material)
  mesh.position.copy(from).addScaledVector(axis, 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize())
  return mesh
}

/** A potted plant `height` tall in a ceramic pot `pot` wide (metres). */
export function makePlant(height: number, pot: number, seed: number): THREE.Group {
  const random = seeded(seed)
  const uniform = (low: number, high: number) => low + random() * (high - low)
  const plant = new THREE.Group()
  const potHeight = pot * 0.85

  const ceramic = standard('#d8d1c3', 0.55)
  ceramic.side = THREE.DoubleSide
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(pot / 2, pot * 0.38, potHeight, 48, 1, true), ceramic)
  wall.position.y = potHeight / 2
  plant.add(wall)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(pot / 2, pot * 0.018, 8, 48), ceramic)
  rim.rotation.x = Math.PI / 2
  rim.position.y = potHeight
  plant.add(rim)
  const soil = standard('#3b2d22', 1)
  const earth = new THREE.Mesh(new THREE.CylinderGeometry(pot * 0.46, pot * 0.4, pot * 0.76, 32), soil)
  earth.position.y = pot * 0.38
  plant.add(earth)
  const grain = new THREE.IcosahedronGeometry(pot * 0.028, 0)
  for (let i = 0; i < Math.floor(140 * pot); i++) {
    const angle = uniform(0, Math.PI * 2)
    const reach = Math.sqrt(random()) * pot * 0.4
    const crumb = new THREE.Mesh(grain, soil)
    crumb.position.set(Math.cos(angle) * reach, pot * 0.765, Math.sin(angle) * reach)
    plant.add(crumb)
  }

  const bark = standard('#5a4a32', 0.8)
  const greens = ['#2f4a27', '#3f5d30', '#54703a'].map(
    (color) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.4, vertexColors: true, side: THREE.DoubleSide })
  )
  const big = height > 0.6
  const count = big ? 46 : 34
  for (let i = 0; i < count; i++) {
    const t = i / count
    const yaw = i * 2.39996 + uniform(-0.25, 0.25)
    const y = pot * 0.8 + t * (height - pot) * 0.9
    const reach = (0.05 + 0.12 * (1 - t)) * (big ? height / 1.5 : 0.25)
    const origin = new THREE.Vector3(Math.cos(yaw) * reach, y + uniform(-0.03, 0.03), -Math.sin(yaw) * reach)
    const base = new THREE.Vector3(0, pot * 0.75, 0).lerp(origin, 0.25)
    plant.add(stem(base, origin, big ? 0.006 : 0.002, bark))
    const length = (big ? 0.3 : height * 0.45) * uniform(0.75, 1.1) * (1.05 - 0.3 * t)
    const leaf = new THREE.Mesh(
      leafGeometry(length, length * uniform(0.55, 0.68), uniform(0.12, 0.34), uniform(0, Math.PI * 2)),
      greens[i % 3]
    )
    leaf.position.copy(origin)
    leaf.rotation.set(uniform(-0.35, 0.35), yaw, 0.2 + 0.9 * t + uniform(-0.2, 0.2), 'YZX')
    plant.add(leaf)
  }
  return plant
}

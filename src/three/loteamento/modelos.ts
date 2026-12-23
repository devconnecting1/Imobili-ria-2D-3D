/**
 * Outdoor models of a land development, modelled in code like the app's
 * furniture: nothing downloaded and nothing under somebody else's licence.
 * Units are metres, the ground is y = 0 and the front of a piece faces +Z.
 */
import * as THREE from 'three'
import { hangDoorLeaves } from '../../loaders/door_leaves'
import type { ProceduralOpeningId } from '../../loaders/opening_catalog'
import { buildProceduralFurniture } from '../../loaders/procedural_furniture'
import type { ProceduralFurnitureId } from '../../loaders/furniture_catalog'
import { buildProceduralOpening } from '../../loaders/procedural_openings'
import { cor, lugar, Montagem, sorteio, type Parte } from './pecas'

export const VERDE_MARCA = 0x24493c
const REBOCO = 0xf3f1ec
const METAL = 0x4a4f55
const MADEIRA = 0x9a7653

/** A piece of the app's furniture standing outdoors */
export function movel(m: Montagem, id: ProceduralFurnitureId, x: number, y: number, z: number, giro = 0) {
  const { geometry, materials } = buildProceduralFurniture(id)
  const mesh = new THREE.Mesh(geometry, materials)
  mesh.position.set(x, y, z)
  mesh.rotation.y = giro
  mesh.scale.setScalar(0.01)
  m.objeto(mesh)
  geometry.dispose()
}

/** A door or window of the app, its middle at (x, y, z) */
export function abertura(
  m: Montagem,
  id: ProceduralOpeningId,
  x: number,
  y: number,
  z: number,
  giro = 0,
  escala = 1
) {
  const { geometry, materials, leaves } = buildProceduralOpening(id)
  geometry.computeBoundingBox()
  const meio = geometry.boundingBox!.getCenter(new THREE.Vector3())
  geometry.translate(-meio.x, -meio.y, -meio.z)
  const mesh = new THREE.Mesh(geometry, materials)
  hangDoorLeaves(mesh, leaves, { hinge: -1, side: 1, slideTo: -1, slideRoom: 0 })
  mesh.position.set(x, y, z)
  mesh.rotation.y = giro
  mesh.scale.setScalar(0.01 * escala)
  m.objeto(mesh)
  geometry.dispose()
}

export function arvore(semente: number): Parte[] {
  const m = new Montagem()
  const r = sorteio(semente)
  const tronco = cor(0x7d6248, { roughness: 1 })
  const folhas = [cor(0x55764a), cor(0x66884f), cor(0x47683f)]
  m.cilindro(tronco, 0.11, 0.17, 2.2, 0, 1.1, 0, 7)
  m.tufo(folhas[semente % 3], 1.45, 0, 3.1, 0, semente, 0.82)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r()
    m.tufo(
      folhas[(semente + i) % 3],
      0.75 + r() * 0.35,
      Math.cos(a) * 1.05,
      2.7 + r() * 0.9,
      Math.sin(a) * 1.05,
      semente + i * 7
    )
  }
  return m.partes()
}

export function arbusto(semente: number): Parte[] {
  const m = new Montagem()
  const r = sorteio(semente)
  const folhas = [cor(0x6d8556), cor(0x7d9160), cor(0x5d764b)]
  for (let i = 0; i < 3; i++) {
    m.tufo(folhas[i], 0.32 + r() * 0.28, (r() - 0.5) * 0.8, 0.25, (r() - 0.5) * 0.8, semente + i, 0.75, 0)
  }
  return m.partes()
}

/** Coconut palm: a leaning trunk and arched fronds. `inclinacao` sets how far the crown leans */
export function coqueiro(semente: number, inclinacao?: number): Parte[] {
  const m = new Montagem()
  const r = sorteio(semente)
  const casca = cor(0x8b7357, { roughness: 1 })
  const folha = new THREE.MeshStandardMaterial({ color: 0x5c7f45, roughness: 0.8, side: THREE.DoubleSide })
  const altura = 5.2 + r() * 1.6
  const sorteada = 0.5 + r() * 0.7
  const inclina = inclinacao ?? sorteada
  const curva = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(inclina * 0.15, altura * 0.55, 0),
    new THREE.Vector3(inclina, altura, 0)
  )
  m.juntar(casca, new THREE.TubeGeometry(curva, 10, 0.15, 7, false))
  const topo = curva.getPoint(1)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.4
    const comprimento = 2.4 + r() * 0.6
    const trechos = 8
    const pontos: number[] = []
    const lado = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a))
    const eixo = (t: number) =>
      new THREE.Vector3(
        topo.x + Math.cos(a) * comprimento * t,
        topo.y + Math.sin(t * Math.PI * 0.75) * 0.75 - t * t * 1.1,
        topo.z + Math.sin(a) * comprimento * t
      )
    for (let s = 0; s < trechos; s++) {
      const t0 = s / trechos
      const t1 = (s + 1) / trechos
      // jagged edges, wide in the middle and pointed at the end
      const w0 = Math.sin(Math.min(1, t0 + 0.12) * Math.PI) * 0.42
      const w1 = Math.sin(t1 * Math.PI) * 0.2
      const p0 = eixo(t0)
      const p1 = eixo(t1)
      for (const sinal of [-1, 1]) {
        const borda = p0.clone().addScaledVector(lado, sinal * w0)
        borda.y -= w0 * 0.45
        const perto = p1.clone().addScaledVector(lado, sinal * w1 * 0.3)
        pontos.push(...p0.toArray(), ...borda.toArray(), ...perto.toArray())
        pontos.push(...p0.toArray(), ...perto.toArray(), ...p1.toArray())
      }
    }
    const geometria = new THREE.BufferGeometry()
    geometria.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3))
    geometria.computeVertexNormals()
    m.juntar(folha, geometria)
  }
  const coco = cor(0x8a7a3a, { roughness: 0.6 })
  for (let i = 0; i < 3; i++) {
    m.tufo(coco, 0.17, topo.x + Math.cos(i * 2.1) * 0.2, topo.y - 0.2, topo.z + Math.sin(i * 2.1) * 0.2, i, 1, 1)
  }
  return m.partes()
}

export function carro(pintura: number): Parte[] {
  const m = new Montagem()
  const lataria = cor(pintura, { roughness: 0.25, metalness: 0.35 })
  const vidro = cor(0x1c2631, { roughness: 0.1, metalness: 0.5 })
  const pneu = cor(0x17181a, { roughness: 0.9 })
  const aro = cor(0xc7ccd2, { roughness: 0.3, metalness: 0.8 })
  // length along Z
  const perfil = (pontos: [number, number][], largura: number, material: THREE.Material) => {
    const forma = new THREE.Shape(pontos.map(([z, y]) => new THREE.Vector2(z, y)))
    const geometria = new THREE.ExtrudeGeometry(forma, {
      depth: largura - 0.16,
      bevelEnabled: true,
      bevelSize: 0.08,
      bevelThickness: 0.08,
      bevelSegments: 2
    })
    geometria.translate(0, 0, -(largura - 0.16) / 2)
    geometria.rotateY(-Math.PI / 2)
    m.juntar(material, geometria)
  }
  perfil([[-2.05, 0.38], [2.05, 0.38], [2.1, 0.68], [1.7, 0.82], [0.95, 0.92], [-1.55, 0.96], [-2.08, 0.82]], 1.82, lataria)
  perfil([[0.92, 0.93], [0.25, 1.42], [-1.0, 1.45], [-1.6, 0.97]], 1.66, vidro)
  perfil([[0.3, 1.4], [0.15, 1.48], [-0.95, 1.5], [-1.1, 1.42]], 1.6, lataria)
  for (const x of [-0.84, 0.84]) {
    for (const z of [-1.3, 1.32]) {
      m.cilindro(pneu, 0.34, 0.34, 0.24, x, 0.34, z, 18, { z: Math.PI / 2 })
      m.cilindro(aro, 0.2, 0.2, 0.26, x, 0.34, z, 12, { z: Math.PI / 2 })
    }
  }
  const farol = cor(0xf6f4e8, { roughness: 0.15 })
  const lanterna = cor(0x9b2f2a, { roughness: 0.3 })
  for (const x of [-0.62, 0.62]) {
    m.caixa(farol, 0.34, 0.12, 0.06, x, 0.66, 2.16)
    m.caixa(lanterna, 0.34, 0.12, 0.06, x, 0.78, -2.15)
  }
  return m.partes()
}

export function poste(): Parte[] {
  const m = new Montagem()
  const metal = cor(METAL, { roughness: 0.4, metalness: 0.6 })
  m.cilindro(metal, 0.07, 0.11, 6, 0, 3, 0, 8)
  m.caixa(metal, 1.1, 0.08, 0.08, 0.5, 5.95, 0)
  m.caixa(metal, 0.5, 0.12, 0.26, 1.1, 5.9, 0)
  m.caixa(cor(0xfff6d8, { roughness: 0.3 }), 0.38, 0.03, 0.18, 1.1, 5.83, 0)
  return m.partes()
}

export function guardaSol(): Parte[] {
  const m = new Montagem()
  const lona = new THREE.MeshStandardMaterial({ color: VERDE_MARCA, roughness: 0.9, side: THREE.DoubleSide })
  m.cilindro(cor(METAL, { metalness: 0.6, roughness: 0.4 }), 0.04, 0.04, 2.4, 0, 1.2, 0, 8)
  const copa = new THREE.ConeGeometry(1.7, 0.55, 10, 1, true)
  copa.translate(0, 2.5, 0)
  m.juntar(lona, copa)
  return m.partes()
}

export function banco(): Parte[] {
  const m = new Montagem()
  const madeira = cor(MADEIRA, { roughness: 0.7 })
  const ferro = cor(METAL, { metalness: 0.6, roughness: 0.4 })
  for (const x of [-0.7, 0.7]) {
    m.caixa(ferro, 0.08, 0.45, 0.45, x, 0.22, 0)
    m.caixa(ferro, 0.08, 0.5, 0.06, x, 0.68, -0.22)
  }
  for (const z of [-0.15, 0, 0.15]) m.caixa(madeira, 1.7, 0.05, 0.13, 0, 0.47, z)
  for (const y of [0.68, 0.84]) m.caixa(madeira, 1.7, 0.12, 0.05, 0, y, -0.22)
  return m.partes()
}

/** Swings, a slide and a little roofed tower */
export function playground(m: Montagem, x: number, z: number) {
  const ferro = cor(METAL, { metalness: 0.5, roughness: 0.4 })
  const madeira = cor(MADEIRA, { roughness: 0.8 })
  const verde = cor(VERDE_MARCA, { roughness: 0.6 })
  const metalClaro = cor(0xc7ccd2, { metalness: 0.7, roughness: 0.25 })
  // swings
  for (const dx of [-1.8, 1.8]) {
    for (const s of [-1, 1]) {
      m.cilindro(ferro, 0.06, 0.06, 2.8, x + dx, 1.33, z + s * 0.45, 8, { x: -s * 0.33 })
    }
  }
  m.cilindro(ferro, 0.06, 0.06, 3.7, x, 2.62, z, 8, { z: Math.PI / 2 })
  for (const dx of [-0.8, 0.8]) {
    for (const lado of [-0.22, 0.22]) m.cilindro(ferro, 0.012, 0.012, 1.95, x + dx + lado, 1.62, z, 5)
    m.caixa(verde, 0.55, 0.05, 0.24, x + dx, 0.66, z)
  }
  // tower with a slide
  const tx = x
  const tz = z + 4.2
  for (const dx of [-0.8, 0.8]) {
    for (const dz of [-0.8, 0.8]) m.caixa(madeira, 0.14, 2.6, 0.14, tx + dx, 1.3, tz + dz)
  }
  m.caixa(madeira, 1.9, 0.12, 1.9, tx, 1.25, tz)
  const cone = new THREE.ConeGeometry(1.55, 0.9, 4)
  cone.rotateY(Math.PI / 4)
  cone.translate(tx, 3.05, tz)
  m.juntar(verde, cone)
  m.caixa(metalClaro, 0.7, 0.07, 2.6, tx + 1.95, 0.68, tz, { y: Math.PI / 2, x: 0.5 })
  for (let i = 0; i < 4; i++) m.caixa(madeira, 0.3, 0.06, 0.8, tx - 1.05 - i * 0.22, 1.05 - i * 0.28, tz)
}

export function pergolado(m: Montagem, x: number, z: number, largura: number, fundo: number) {
  const madeira = cor(MADEIRA, { roughness: 0.75 })
  for (const dx of [-largura / 2, largura / 2]) {
    for (const dz of [-fundo / 2, fundo / 2]) m.caixa(madeira, 0.18, 2.7, 0.18, x + dx, 1.35, z + dz)
    m.caixa(madeira, 0.14, 0.2, fundo + 0.5, x + dx, 2.75, z)
  }
  const ripas = Math.floor(largura / 0.45)
  for (let i = 0; i <= ripas; i++) {
    m.caixa(madeira, 0.09, 0.14, fundo + 0.6, x - largura / 2 + (i * largura) / ripas, 2.92, z)
  }
}

/** Beach volleyball court, long side along Z, centred on (x, z) */
export function quadra(m: Montagem, areia: THREE.Material, x: number, z: number, w: number, d: number) {
  m.chao(areia, x - w / 2 - 1.2, z - d / 2 - 1.6, x + w / 2 + 1.2, z + d / 2 + 1.6, 0.06)
  const fita = cor(0x2e5f8a, { roughness: 0.7 })
  for (const dx of [-w / 2, w / 2]) m.caixa(fita, 0.1, 0.03, d, x + dx, 0.08, z)
  for (const dz of [-d / 2, d / 2]) m.caixa(fita, w + 0.1, 0.03, 0.1, x, 0.08, z + dz)
  const poste = cor(METAL, { metalness: 0.6, roughness: 0.4 })
  for (const dx of [-w / 2 - 0.5, w / 2 + 0.5]) m.cilindro(poste, 0.06, 0.06, 2.6, x + dx, 1.3, z, 8)
  const fio = cor(0x33383d, { roughness: 0.8 })
  const branco = cor(0xfafafa, { roughness: 0.8 })
  for (const y of [1.5, 1.72, 1.94, 2.16]) m.caixa(fio, w + 1, 0.025, 0.025, x, y, z)
  m.caixa(branco, w + 1, 0.09, 0.04, x, 2.38, z)
  for (let dx = -w / 2 - 0.4; dx <= w / 2 + 0.4; dx += 0.35) m.caixa(fio, 0.02, 0.9, 0.02, x + dx, 1.9, z)
  m.tufo(branco, 0.14, x + w / 4, 0.2, z + d / 4, 3, 1, 1)
}

/** Swimming pool with its stone edge, centred on (x, z) */
export function piscina(m: Montagem, x: number, z: number, w: number, d: number) {
  const borda = cor(0xe9e5da, { roughness: 0.6 })
  const agua = cor(0x3fb3cc, { roughness: 0.08, metalness: 0.25 })
  m.caixa(borda, w + 0.7, 0.2, 0.35, x, 0.1, z - d / 2 - 0.175)
  m.caixa(borda, w + 0.7, 0.2, 0.35, x, 0.1, z + d / 2 + 0.175)
  m.caixa(borda, 0.35, 0.2, d, x - w / 2 - 0.175, 0.1, z)
  m.caixa(borda, 0.35, 0.2, d, x + w / 2 + 0.175, 0.1, z)
  m.chao(agua, x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.09)
}

/**
 * What only shows from above once the roofs come off is kept apart from the
 * walls, so the page can switch it like it does on the houses.
 */
export interface Partes {
  telhado: Montagem
  moveis: Montagem
}

/** Thin walls around a box, with a coloured edge that draws them on the plan */
function paredes(m: Montagem, x0: number, x1: number, z0: number, z1: number, altura: number) {
  const parede = cor(REBOCO, { roughness: 0.9 })
  const borda = cor(VERDE_MARCA, { roughness: 0.6 })
  const lados = [
    [0.18, z1 - z0, x0 + 0.09, (z0 + z1) / 2],
    [0.18, z1 - z0, x1 - 0.09, (z0 + z1) / 2],
    [x1 - x0 - 0.36, 0.18, (x0 + x1) / 2, z0 + 0.09],
    [x1 - x0 - 0.36, 0.18, (x0 + x1) / 2, z1 - 0.09]
  ]
  for (const [w, d, x, z] of lados) {
    m.caixa(parede, w, altura, d, x, altura / 2, z)
    m.caixa(borda, w + 0.04, 0.06, d + 0.04, x, altura + 0.03, z)
  }
}

/** What each shop holds, so that each unit reads as a business of its own */
export function interiorDaLoja(m: Montagem, tipo: number, x0: number, x1: number, z0: number, z1: number) {
  const meio = (z0 + z1) / 2
  const paraFrente = -Math.PI / 2
  const paraFundo = Math.PI / 2
  const y = 0.13
  if (tipo === 0) {
    // a shop: shelves along the walls, a display and the till
    for (const x of [x0 + 2.6, x0 + 4.6, x0 + 6.6]) {
      movel(m, 'bookshelf', x, y, z0 + 0.45)
      movel(m, 'bookshelf', x, y, z1 - 0.45, Math.PI)
    }
    // two aisles of shelves, back to back, in the middle
    for (const x of [x0 + 3.2, x0 + 4.4, x0 + 5.6]) {
      movel(m, 'bookshelf', x, y, meio - 0.2, Math.PI)
      movel(m, 'bookshelf', x, y, meio + 0.2)
    }
    movel(m, 'round-table', x0 + 1.6, y, meio - 1.6)
    movel(m, 'dresser', x1 - 2, y, meio, paraFrente)
    movel(m, 'chair-modern', x1 - 1, y, meio, paraFrente)
  } else if (tipo === 1) {
    // a snack bar: counter at the back and tables
    movel(m, 'kitchen-counter-sink', x1 - 0.6, y, meio - 1.2, paraFrente)
    movel(m, 'fridge-duplex', x1 - 0.7, y, meio + 1.9, paraFrente)
    for (const x of [x0 + 1.9, x0 + 4.4, x0 + 6.9]) {
      for (const z of [meio - 1.7, meio + 1.7]) {
        movel(m, 'round-table', x, y, z)
        movel(m, 'chair-modern', x - 0.85, y, z, paraFundo)
        movel(m, 'chair-modern', x + 0.85, y, z, paraFrente)
      }
    }
  } else {
    // an office: two desks and a place to wait
    movel(m, 'sofa-2s', x0 + 2.4, y, z0 + 0.8)
    movel(m, 'coffee-table', x0 + 2.4, y, z0 + 2)
    for (const z of [meio - 1.5, meio + 1.7]) {
      movel(m, 'desk-office', x1 - 3, y, z, paraFundo)
      movel(m, 'chair-modern', x1 - 2.1, y, z, paraFrente)
      movel(m, 'chair-modern', x1 - 4, y, z, paraFundo)
    }
    movel(m, 'bookshelf', x1 - 0.5, y, meio, paraFrente)
  }
  movel(m, 'plant-pot', x0 + 0.6, y, z1 - 0.6)
}

/** A row of shops with a curved metal roof, its front towards -X */
export function comercio(
  m: Montagem,
  partes: Partes,
  pisos: THREE.Material[],
  x0: number,
  x1: number,
  z0: number,
  z1: number
) {
  const parede = cor(REBOCO, { roughness: 0.9 })
  const faixa = cor(VERDE_MARCA, { roughness: 0.6 })
  const creme = cor(0xe8e2d2, { roughness: 0.8 })
  const borda = cor(VERDE_MARCA, { roughness: 0.6 })
  const telha = cor(0xc3c8cc, { roughness: 0.45, metalness: 0.25 })
  const altura = 3.6
  const frente = x0 + 2
  const meio = (z0 + z1) / 2
  const d = z1 - z0
  m.caixa(parede, 0.2, altura, d, x1, altura / 2, meio)
  for (const z of [z0, z1]) m.caixa(parede, x1 - frente, altura, 0.2, (frente + x1) / 2, altura / 2, z)
  m.chao(cor(0xcfccc4, { roughness: 0.8 }), x0, z0, x1, z1, 0.11)
  const lojas = Math.max(1, Math.round(d / 7.2))
  const passo = d / lojas
  for (let i = 0; i < lojas; i++) {
    const z = z0 + passo * (i + 0.5)
    m.caixa(parede, 0.25, altura, 0.35, frente, altura / 2, z0 + passo * i)
    // each unit has its own floor, walls and furniture
    m.chao(pisos[i % pisos.length], frente, z0 + passo * i, x1, z0 + passo * (i + 1), 0.12)
    if (i) {
      m.caixa(parede, x1 - frente, 2.6, 0.2, (frente + x1) / 2, 1.3, z0 + passo * i)
      m.caixa(borda, x1 - frente, 0.06, 0.24, (frente + x1) / 2, 2.63, z0 + passo * i)
    }
    interiorDaLoja(partes.moveis, i % 3, frente, x1, z0 + passo * i, z0 + passo * (i + 1))
    // the app's own shopfront: a double door between two windows
    abertura(m, 'storefront-entry', frente, 1.2, z, -Math.PI / 2, Math.min(1, (passo - 1.6) / 4.2))
    for (const dz of [-1, 1]) {
      abertura(m, 'storefront-vitrine', frente, 1.2, z + dz * (passo / 2 - 0.75), -Math.PI / 2, 0.55)
    }
    m.caixa(parede, 0.16, altura - 2.3, passo, frente, 2.3 + (altura - 2.3) / 2, z)
    m.caixa(faixa, 0.1, 0.55, passo - 1.2, frente - 0.12, 2.85, z)
    // its own awning over the walk, green and cream in turns
    m.caixa(i % 2 ? creme : faixa, 2.1, 0.1, passo - 0.9, x0 + 1, 2.62, z, { z: 0.08 })
    movel(m, 'plant-pot', x0 + 0.5, 0.12, z0 + passo * i + 0.05)
  }
  m.caixa(parede, 0.25, altura, 0.35, frente, altura / 2, z1)
  for (let z = z0 + 0.1; z <= z1; z += passo) m.cilindro(telha, 0.05, 0.05, 2.6, x0 + 0.15, 1.3, z, 8)

  // the arched roof
  const { telhado } = partes
  const vao = x1 - frente + 1
  const flecha = 1.5
  const raio = (vao * vao) / (8 * flecha) + flecha / 2
  const abre = Math.asin(vao / 2 / raio)
  const arco = new THREE.CylinderGeometry(raio, raio, d + 0.6, 24, 1, true, -abre, abre * 2)
  arco.rotateX(-Math.PI / 2)
  arco.translate((frente + x1) / 2, altura + flecha - raio, meio)
  const duplo = new THREE.MeshStandardMaterial({ color: 0xc3c8cc, roughness: 0.45, metalness: 0.25, side: THREE.DoubleSide })
  const oitoes = new THREE.MeshStandardMaterial({ color: REBOCO, roughness: 0.9, side: THREE.DoubleSide })
  telhado.juntar(duplo, arco)
  // ribs of the metal sheets
  const nervura = new THREE.MeshStandardMaterial({ color: 0x9aa1a7, roughness: 0.5, side: THREE.DoubleSide })
  for (let z = z0 + passo / 4; z < z1; z += passo / 2) {
    const risco = new THREE.CylinderGeometry(raio + 0.02, raio + 0.02, 0.12, 24, 1, true, -abre, abre * 2)
    risco.rotateX(-Math.PI / 2)
    risco.translate((frente + x1) / 2, altura + flecha - raio, z)
    telhado.juntar(nervura, risco)
  }
  // gables under the arch
  for (const z of [z0, z1]) {
    const forma = new THREE.Shape()
    forma.moveTo(-vao / 2 + 0.5, 0)
    forma.quadraticCurveTo(0, flecha * 2 - 0.15, vao / 2 - 0.5, 0)
    const oitao = new THREE.ShapeGeometry(forma, 16)
    oitao.translate((frente + x1) / 2, altura, z)
    telhado.juntar(oitoes, oitao)
  }
}

/** Gatehouse next to the street, its window towards -X */
export function guarita(m: Montagem, partes: Partes, piso: THREE.Material, x: number, z: number) {
  const faixa = cor(VERDE_MARCA, { roughness: 0.6 })
  const laje = cor(0x8d9095, { roughness: 0.9 })
  const w = 4
  const d = 4.4
  paredes(m, x, x + w, z - d / 2, z + d / 2, 3)
  m.chao(piso, x + 0.18, z - d / 2 + 0.18, x + w - 0.18, z + d / 2 - 0.18, 0.12)
  // the doorkeeper's desk facing the street
  movel(partes.moveis, 'desk-office', x + 0.9, 0.13, z - 0.6, Math.PI / 2)
  movel(partes.moveis, 'chair-modern', x + 1.8, 0.13, z - 0.6, -Math.PI / 2)
  movel(partes.moveis, 'bookshelf', x + w - 0.5, 0.13, z - 0.8, -Math.PI / 2)
  movel(partes.moveis, 'plant-pot', x + w - 0.7, 0.13, z + 1.4)
  partes.telhado.caixa(faixa, w + 1.6, 0.22, d + 1.6, x + w / 2, 3.12, z)
  partes.telhado.caixa(laje, w + 1.3, 0.1, d + 1.3, x + w / 2, 3.28, z)
  abertura(m, 'sliding-window', x - 0.04, 1.7, z - 0.7, -Math.PI / 2)
  abertura(m, 'wood-entry-door', x - 0.04, 1.08, z + 1.35, -Math.PI / 2)
  abertura(m, 'sliding-window', x + w / 2, 1.7, z + d / 2 + 0.04)
  abertura(m, 'sliding-window', x + w / 2, 1.7, z - d / 2 - 0.04, Math.PI)
}

/** Barrier arm from a post at x0 to x1, striped */
export function cancela(m: Montagem, x0: number, x1: number, z: number) {
  const branco = cor(0xfafafa, { roughness: 0.6 })
  const verde = cor(VERDE_MARCA, { roughness: 0.6 })
  m.caixa(verde, 0.35, 1.1, 0.35, x0, 0.55, z)
  const comprimento = Math.abs(x1 - x0)
  const passos = Math.max(2, Math.round(comprimento / 0.6))
  const trecho = (x1 - x0) / passos
  for (let i = 0; i < passos; i++) {
    m.caixa(i % 2 ? verde : branco, Math.abs(trecho), 0.12, 0.09, x0 + trecho * (i + 0.5), 1.02, z)
  }
}

/** Where to put each copy: a list of (x, z, turn, size) */
export function lugares(lista: [number, number, number?, number?][], y = 0): THREE.Matrix4[] {
  return lista.map(([x, z, giro = 0, escala = 1]) => lugar(x, y, z, giro, escala))
}

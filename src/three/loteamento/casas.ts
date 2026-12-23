/**
 * The ready-made houses of the app, standing on the lots: the same walls, doors,
 * windows, furniture and floors the editor draws, plus a roof that can come off.
 */
import * as THREE from 'three'
import type { ApartmentTemplate } from '../../../lib/apartment-templates'
import { HOUSE_GOURMET, HOUSE_HOME_OFFICE, HOUSE_TWO_BEDROOMS } from '../../../lib/templates/houses'
import { Floorplan } from '../../model/floorplan'
import { buildArGroupFromSerialized } from '../ar_scene_builder'
import { cor, lugar, Montagem, type Parte } from './pecas'

/** Loads one of the app's floor pictures (public/images/floors) */
export type CarregarTextura = (url: string) => THREE.Texture

export interface ModeloDeCasa {
  /** walls, doors, windows and floors, in metres */
  casa: Parte[]
  /** the furniture, only worth drawing with the roof off */
  moveis: Parte[]
  /** what covers it */
  telhado: Parte[]
  /** size across the lot (from the street to the back) */
  fundo: number
  /** size along the street */
  frente: number
}

interface Planta {
  modelo: ApartmentTemplate
  /** size of the house in cm, east-west and north-south */
  largura: number
  altura: number
  /** turn that puts the entrance towards the street (world -x) */
  giro: number
  telhado: 'platibanda' | 'quatro-aguas'
  placas: boolean
}

const PLANTAS: Planta[] = [
  // entered from the veranda, on its south side
  { modelo: HOUSE_TWO_BEDROOMS, largura: 900, altura: 800, giro: -Math.PI / 2, telhado: 'quatro-aguas', placas: false },
  // entered from the west
  { modelo: HOUSE_GOURMET, largura: 1200, altura: 960, giro: 0, telhado: 'platibanda', placas: true },
  { modelo: HOUSE_HOME_OFFICE, largura: 1100, altura: 900, giro: 0, telhado: 'platibanda', placas: false }
]

const PAREDE = 2.5

/** Floors room by room, with the same picture and size the editor uses */
function pisos(
  modelo: ApartmentTemplate,
  centro: { x: number; z: number },
  carregar: CarregarTextura,
  montagem: Montagem
) {
  const planta = new Floorplan()
  planta.loadFloorplan(modelo.data.floorplan)
  const materiais = new Map<string, THREE.Material>()
  for (const comodo of planta.getRooms()) {
    const piso = modelo.data.floorplan.newFloorTextures?.[comodo.getUuid()]
    if (!piso) continue
    let material = materiais.get(piso.url)
    if (!material) {
      const textura = carregar(piso.url)
      textura.wrapS = textura.wrapT = THREE.RepeatWrapping
      textura.colorSpace = THREE.SRGBColorSpace
      material = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.7, side: THREE.DoubleSide })
      materiais.set(piso.url, material)
    }
    const forma = new THREE.Shape(comodo.interiorCorners.map((c) => new THREE.Vector2(c.x, c.y)))
    const geometria = new THREE.ShapeGeometry(forma)
    const uv = geometria.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / piso.scale, uv.getY(i) / piso.scale)
    geometria.rotateX(Math.PI / 2)
    geometria.translate(-centro.x, 0.3, -centro.z)
    geometria.scale(0.01, 0.01, 0.01)
    montagem.juntar(material, geometria)
  }
}

/** Flat slab hidden behind a parapet, or a four-sided tiled roof */
function telhado(planta: Planta): Parte[] {
  const m = new Montagem()
  const w = planta.largura / 100 + 0.1
  const d = planta.altura / 100 + 0.1
  if (planta.telhado === 'platibanda') {
    const reboco = cor(0xf3f1ec, { roughness: 0.9 })
    const laje = cor(0x8d9095, { roughness: 0.95 })
    const filete = cor(0x24493c, { roughness: 0.7 })
    m.caixa(laje, w, 0.12, d, 0, PAREDE + 0.06, 0)
    for (const lado of [-1, 1]) {
      m.caixa(reboco, w + 0.2, 0.7, 0.18, 0, PAREDE + 0.35, (lado * d) / 2)
      m.caixa(reboco, 0.18, 0.7, d - 0.18, (lado * w) / 2, PAREDE + 0.35, 0)
      m.caixa(filete, w + 0.24, 0.07, 0.22, 0, PAREDE + 0.74, (lado * d) / 2)
      m.caixa(filete, 0.22, 0.07, d - 0.22, (lado * w) / 2, PAREDE + 0.74, 0)
    }
    if (planta.placas) {
      const placa = cor(0x1d2b45, { roughness: 0.25, metalness: 0.4 })
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 2; j++) {
          m.caixa(placa, 1, 0.05, 1.7, -2.2 + i * 1.08, PAREDE + 0.36, -1 + j * 1.9, { x: -0.18 })
        }
      }
    } else {
      // water tank
      m.cilindro(cor(0x3f6f8f, { roughness: 0.6 }), 0.65, 0.55, 0.75, w / 4, PAREDE + 0.5, -d / 4, 18)
    }
    return m.partes()
  }

  // ridge along the longer side
  const beiral = 0.5
  const a = w / 2 + beiral
  const b = d / 2 + beiral
  const altura = 1.5
  const aoLongoDeX = a >= b
  const meia = Math.abs(a - b)
  const y = PAREDE
  const cantos = [
    [-a, y, -b],
    [a, y, -b],
    [a, y, b],
    [-a, y, b]
  ]
  const cume = aoLongoDeX
    ? [
        [-meia, y + altura, 0],
        [meia, y + altura, 0]
      ]
    : [
        [0, y + altura, -meia],
        [0, y + altura, meia]
      ]
  const [p0, p1, p2, p3] = cantos
  const [r0, r1] = cume
  const faces = aoLongoDeX
    ? [[p0, r0, r1], [p0, r1, p1], [p1, r1, p2], [p2, r1, r0], [p2, r0, p3], [p3, r0, p0]]
    : [[p0, r0, p1], [p1, r0, r1], [p1, r1, p2], [p2, r1, p3], [p3, r1, r0], [p3, r0, p0]]
  const geometria = new THREE.BufferGeometry()
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(faces.flat(2), 3))
  geometria.computeVertexNormals()
  m.juntar(cor(0x55575c, { roughness: 0.75 }), geometria)
  m.caixa(cor(0xf3f1ec), a * 2, 0.08, b * 2, 0, PAREDE - 0.02, 0)
  return m.partes()
}

export function casasDoApp(carregar: CarregarTextura): ModeloDeCasa[] {
  return PLANTAS.map((planta) => {
    const centro = { x: planta.largura / 2, z: planta.altura / 2 }
    const feito = buildArGroupFromSerialized(planta.modelo.data, undefined, { floors: false })
    feito.root.scale.setScalar(0.01)

    const montagem = new Montagem()
    const moveis = new Montagem()
    feito.root.updateMatrixWorld(true)
    const pecas = feito.root.getObjectByName('ARFloorplanContent')!.children
    for (const peca of pecas) (peca.userData.isFurniture ? moveis : montagem).objeto(peca)
    pisos(planta.modelo, centro, carregar, montagem)
    // turn the whole house once, so placing it is only a translation
    const virar = lugar(0, 0, 0, planta.giro)
    const casa = montagem.partes()
    const mobilia = moveis.partes()
    const cobertura = telhado(planta)
    for (const parte of [...casa, ...mobilia, ...cobertura]) parte.geometria.applyMatrix4(virar)

    const deitada = planta.giro !== 0
    return {
      casa,
      moveis: mobilia,
      telhado: cobertura,
      fundo: (deitada ? planta.altura : planta.largura) / 100,
      frente: (deitada ? planta.largura : planta.altura) / 100
    }
  })
}

/**
 * What the 3D development is put together with. Everything that shares a material
 * is merged into one mesh, and anything repeated is drawn with instances, so a
 * whole neighbourhood stays light enough for a phone. Units are metres.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface Acabamento {
  roughness?: number
  metalness?: number
  map?: THREE.Texture
}

const materiais = new Map<string, THREE.MeshStandardMaterial>()

/** One material per look, shared by every piece that has it */
export function cor(hex: number, acabamento: Acabamento = {}): THREE.MeshStandardMaterial {
  const { roughness = 0.85, metalness = 0, map } = acabamento
  const chave = `${hex}|${roughness}|${metalness}|${map?.uuid ?? ''}`
  let material = materiais.get(chave)
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color: hex, roughness, metalness, ...(map ? { map } : {}) })
    materiais.set(chave, material)
  }
  return material
}

/** Frees the shared materials and their textures when the scene goes away */
export function limparMateriais() {
  for (const material of materiais.values()) {
    material.map?.dispose()
    material.dispose()
  }
  materiais.clear()
}

/** Small repeatable random numbers, so the scene looks the same on every visit */
export function sorteio(semente: number): () => number {
  let estado = semente % 2147483647 || 1
  return () => {
    estado = (estado * 48271) % 2147483647
    return estado / 2147483647
  }
}

/**
 * A speckled surface drawn in code (sand, grass, asphalt): no downloaded
 * pictures. `ladrilho` is the size in metres of one repeat.
 */
export function granulado(
  hex: number,
  variacao: number,
  semente: number,
  ladrilho: number,
  manchas = 0.5
): THREE.DataTexture {
  const lado = 256
  const aleatorio = sorteio(semente)
  const base = new THREE.Color(hex).getHex(THREE.SRGBColorSpace)
  const [r, g, b] = [(base >> 16) & 255, (base >> 8) & 255, base & 255]
  // soft blotches under the fine grain, repeating at the edges
  const celulas = 8
  const grade = Array.from({ length: celulas * celulas }, () => aleatorio() * 2 - 1)
  const mancha = (x: number, y: number) => {
    const gx = (x / lado) * celulas
    const gy = (y / lado) * celulas
    const x0 = Math.floor(gx) % celulas
    const y0 = Math.floor(gy) % celulas
    const x1 = (x0 + 1) % celulas
    const y1 = (y0 + 1) % celulas
    const sx = (gx % 1) * (gx % 1) * (3 - 2 * (gx % 1))
    const sy = (gy % 1) * (gy % 1) * (3 - 2 * (gy % 1))
    const cima = grade[y0 * celulas + x0] * (1 - sx) + grade[y0 * celulas + x1] * sx
    const baixo = grade[y1 * celulas + x0] * (1 - sx) + grade[y1 * celulas + x1] * sx
    return cima * (1 - sy) + baixo * sy
  }
  const dados = new Uint8Array(lado * lado * 4)
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const d = (aleatorio() - 0.5) * variacao + mancha(x, y) * variacao * manchas
      const i = (y * lado + x) * 4
      dados[i] = Math.max(0, Math.min(255, r + d))
      dados[i + 1] = Math.max(0, Math.min(255, g + d))
      dados[i + 2] = Math.max(0, Math.min(255, b + d))
      dados[i + 3] = 255
    }
  }
  const textura = new THREE.DataTexture(dados, lado, lado)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping
  textura.repeat.set(1 / ladrilho, 1 / ladrilho)
  textura.magFilter = THREE.LinearFilter
  textura.minFilter = THREE.LinearMipmapLinearFilter
  textura.generateMipmaps = true
  textura.anisotropy = 8
  textura.needsUpdate = true
  return textura
}

/** Text coordinates in metres over the two axes a face lies in */
function uvEmMetros(geometria: THREE.BufferGeometry) {
  const posicao = geometria.getAttribute('position')
  const normal = geometria.getAttribute('normal')
  const uv = new Float32Array(posicao.count * 2)
  for (let i = 0; i < posicao.count; i++) {
    const nx = Math.abs(normal.getX(i))
    const ny = Math.abs(normal.getY(i))
    const nz = Math.abs(normal.getZ(i))
    const [u, v] =
      ny >= nx && ny >= nz
        ? [posicao.getX(i), posicao.getZ(i)]
        : nx >= nz
          ? [posicao.getZ(i), posicao.getY(i)]
          : [posicao.getX(i), posicao.getY(i)]
    uv[i * 2] = u
    uv[i * 2 + 1] = v
  }
  geometria.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
}

/** A geometry with just what merging needs: position, normal and uv, no index */
export function simples(geometria: THREE.BufferGeometry, inicio = 0, total?: number): THREE.BufferGeometry {
  const plana = geometria.index ? geometria.toNonIndexed() : geometria
  if (!plana.getAttribute('normal')) plana.computeVertexNormals()
  const vertices = total ?? plana.getAttribute('position').count - inicio
  const saida = new THREE.BufferGeometry()
  for (const [nome, itens] of [
    ['position', 3],
    ['normal', 3],
    ['uv', 2]
  ] as const) {
    const origem = plana.getAttribute(nome)
    const destino = new Float32Array(vertices * itens)
    if (origem) {
      for (let i = 0; i < vertices; i++) {
        destino[i * itens] = origem.getX(inicio + i)
        destino[i * itens + 1] = origem.getY(inicio + i)
        if (itens === 3) destino[i * itens + 2] = origem.getZ(inicio + i)
      }
    }
    saida.setAttribute(nome, new THREE.BufferAttribute(destino, itens))
  }
  if (plana !== geometria) plana.dispose()
  return saida
}

export interface Parte {
  material: THREE.Material
  geometria: THREE.BufferGeometry
}

const matriz = new THREE.Matrix4()
const quaternion = new THREE.Quaternion()
const euler = new THREE.Euler()

/** Where something goes: position, turn around the vertical and size */
export function lugar(x: number, y: number, z: number, giro = 0, escala = 1): THREE.Matrix4 {
  quaternion.setFromEuler(euler.set(0, giro, 0))
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    quaternion,
    new THREE.Vector3(escala, escala, escala)
  )
}

/** Collects pieces by material */
export class Montagem {
  private baldes = new Map<THREE.Material, THREE.BufferGeometry[]>()

  /** Adds a geometry as it is (its own texture coordinates are kept) */
  juntar(material: THREE.Material, geometria: THREE.BufferGeometry, onde?: THREE.Matrix4) {
    const copia = simples(geometria)
    geometria.dispose()
    if (onde) copia.applyMatrix4(onde)
    const lista = this.baldes.get(material)
    if (lista) lista.push(copia)
    else this.baldes.set(material, [copia])
  }

  private aparencias = new Map<string, THREE.Material>()

  /**
   * Adds every visible mesh of a model built elsewhere in the app, merging what
   * looks the same even when each piece came with a material of its own.
   */
  objeto(raiz: THREE.Object3D) {
    raiz.updateWorldMatrix(true, true)
    raiz.traverse((objeto) => {
      const mesh = objeto as THREE.Mesh
      if (!mesh.isMesh || !mesh.visible) return
      const lista = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      // the soft shadow under a plan on a table: the sun casts real ones here
      if (lista[0] instanceof THREE.MeshBasicMaterial) return
      const plana = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry
      const trechos =
        Array.isArray(mesh.material) && plana.groups.length
          ? plana.groups.map((g) => ({ inicio: g.start, total: g.count, material: lista[g.materialIndex ?? 0] }))
          : [{ inicio: 0, total: plana.getAttribute('position').count, material: lista[0] }]
      for (const { inicio, total, material } of trechos) {
        const m = material as THREE.MeshStandardMaterial
        const chave = [m.type, m.color?.getHex(), m.roughness, m.metalness, m.map?.uuid, m.opacity, m.side].join('|')
        let comum = this.aparencias.get(chave)
        if (!comum) {
          comum = m
          this.aparencias.set(chave, comum)
        }
        this.juntar(comum, simples(plana, inicio, total), mesh.matrixWorld)
      }
      if (plana !== mesh.geometry) plana.dispose()
    })
  }

  private forma(
    material: THREE.Material,
    geometria: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    giro?: { x?: number; y?: number; z?: number }
  ) {
    if (giro) {
      quaternion.setFromEuler(euler.set(giro.x ?? 0, giro.y ?? 0, giro.z ?? 0))
      geometria.applyMatrix4(matriz.makeRotationFromQuaternion(quaternion))
    }
    geometria.translate(x, y, z)
    const copia = simples(geometria)
    geometria.dispose()
    // textures of the ground and walls keep their size whatever the piece
    uvEmMetros(copia)
    const lista = this.baldes.get(material)
    if (lista) lista.push(copia)
    else this.baldes.set(material, [copia])
  }

  /** A box centred on (x, y, z) */
  caixa(
    material: THREE.Material,
    largura: number,
    altura: number,
    fundo: number,
    x: number,
    y: number,
    z: number,
    giro?: { x?: number; y?: number; z?: number }
  ) {
    this.forma(material, new THREE.BoxGeometry(largura, altura, fundo), x, y, z, giro)
  }

  /** A flat patch of ground from (x0, z0) to (x1, z1) at height y */
  chao(material: THREE.Material, x0: number, z0: number, x1: number, z1: number, y: number) {
    const geometria = new THREE.PlaneGeometry(x1 - x0, z1 - z0)
    geometria.rotateX(-Math.PI / 2)
    this.forma(material, geometria, (x0 + x1) / 2, y, (z0 + z1) / 2)
  }

  cilindro(
    material: THREE.Material,
    raioTopo: number,
    raioBase: number,
    altura: number,
    x: number,
    y: number,
    z: number,
    lados = 10,
    giro?: { x?: number; y?: number; z?: number }
  ) {
    this.forma(material, new THREE.CylinderGeometry(raioTopo, raioBase, altura, lados), x, y, z, giro)
  }

  /** A lumpy ball, for tree crowns, bushes and flowers */
  tufo(
    material: THREE.Material,
    raio: number,
    x: number,
    y: number,
    z: number,
    semente: number,
    achatado = 0.85,
    detalhe = 1
  ) {
    const geometria = new THREE.IcosahedronGeometry(raio, detalhe)
    const posicao = geometria.getAttribute('position')
    const ponto = new THREE.Vector3()
    for (let i = 0; i < posicao.count; i++) {
      ponto.fromBufferAttribute(posicao, i)
      // the same point must move the same way in every face that shares it
      const ruido = Math.sin(ponto.x * 91.7 + ponto.y * 47.3 + ponto.z * 71.9 + semente) * 43758.5453
      ponto.multiplyScalar(0.82 + 0.32 * (ruido - Math.floor(ruido)))
      posicao.setXYZ(i, ponto.x, ponto.y * achatado, ponto.z)
    }
    geometria.computeVertexNormals()
    this.forma(material, geometria, x, y, z)
  }

  partes(): Parte[] {
    const saida: Parte[] = []
    for (const [material, geometrias] of this.baldes) {
      const geometria = mergeGeometries(geometrias, false)
      if (!geometria) throw new Error('Failed to merge the pieces of one material')
      geometrias.forEach((g) => g.dispose())
      saida.push({ material, geometria })
    }
    this.baldes.clear()
    return saida
  }

  /** Everything collected, as one mesh per material */
  grupo(): THREE.Group {
    const grupo = new THREE.Group()
    for (const { material, geometria } of this.partes()) grupo.add(malha(geometria, material))
    return grupo
  }
}

function malha(geometria: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometria, material)
  mesh.castShadow = !material.transparent
  mesh.receiveShadow = true
  return mesh
}

/** The same model standing in many places */
export function repetir(partes: Parte[], lugares: THREE.Matrix4[]): THREE.Group {
  const grupo = new THREE.Group()
  if (!lugares.length) return grupo
  for (const { material, geometria } of partes) {
    const mesh = new THREE.InstancedMesh(geometria, material, lugares.length)
    lugares.forEach((onde, i) => mesh.setMatrixAt(i, onde))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    mesh.castShadow = !material.transparent
    mesh.receiveShadow = true
    grupo.add(mesh)
  }
  return grupo
}

/** Camera positions of the 3D development, fitted to whatever shape the screen has */
import * as THREE from 'three'
import type { Planta3D } from '../../../lib/loteamento/metros'
import { noMundo, type Maquete } from './cena'

export type NomeDaVista = 'geral' | 'entrada' | 'lazer' | 'lotes' | 'praca'

export const VISTAS: NomeDaVista[] = ['geral', 'entrada', 'lazer', 'lotes', 'praca']

/** Box of the plan a view must show: [x0, x1, z0, z1, height] */
type Caixa = [number, number, number, number, number]

interface Ponto {
  /** towards the camera, in plan axes (x to the lots, y up, z to the square) */
  de: [number, number, number]
  caixa: Caixa
  margem: number
}

function ponto(planta: Planta3D, vista: NomeDaVista, deitado: boolean): Ponto {
  const { largura, comprimento, lotes, praca, guarita } = planta
  if (vista === 'geral') {
    return {
      de: deitado ? [0.62, 0.6, -0.5] : [0.22, 0.72, -0.66],
      caixa: [0, largura, -12, comprimento, 2],
      margem: 1
    }
  }
  if (vista === 'entrada') {
    return {
      // from the street side, where the shopfronts and the sign face
      de: deitado ? [-0.55, 0.38, -0.74] : [-0.3, 0.5, -0.81],
      caixa: [0, largura, -8, 52, 6],
      margem: 1
    }
  }
  if (vista === 'lazer') {
    return {
      de: deitado ? [0.5, 0.64, -0.58] : [0.25, 0.72, -0.65],
      caixa: [2, largura, guarita - 6, planta.lazer.z1 + 2, 3],
      margem: 1
    }
  }
  if (vista === 'lotes') {
    const ate = lotes[Math.min(lotes.length - 1, deitado ? 6 : 3)]
    return {
      de: deitado ? [-0.68, 0.64, -0.36] : [-0.4, 0.74, -0.54],
      caixa: [2, largura, lotes[0].z0, ate.z1, 3],
      margem: 0.98
    }
  }
  return {
    de: deitado ? [0.35, 0.68, -0.64] : [0.2, 0.75, -0.63],
    caixa: [2, largura - 2, praca.z0 - 2, praca.z1 + 2, 4],
    margem: 0.98
  }
}

/**
 * Points the camera from the view's side and backs off until its box fills the
 * picture. Returns the point being looked at.
 */
export function enquadrar(
  maquete: Maquete,
  camera: THREE.PerspectiveCamera,
  vista: NomeDaVista
): THREE.Vector3 {
  const { planta } = maquete
  const { de, caixa, margem } = ponto(planta, vista, camera.aspect >= 1.15)
  const [x0, x1, z0, z1, altura] = caixa
  const cantos: THREE.Vector3[] = []
  for (const x of [x0, x1]) {
    for (const z of [z0, z1]) {
      for (const y of [0, altura]) cantos.push(noMundo(planta, x, z, y))
    }
  }
  // world x runs against the plan's
  const direcao = new THREE.Vector3(-de[0], de[1], de[2]).normalize()
  const alvo = noMundo(planta, (x0 + x1) / 2, (z0 + z1) / 2)
  let distancia = Math.max(x1 - x0, z1 - z0) * 2
  const projetado = new THREE.Vector3()
  const direita = new THREE.Vector3()
  const cima = new THREE.Vector3()

  for (let volta = 0; volta < 24; volta++) {
    camera.position.copy(alvo).addScaledVector(direcao, distancia)
    camera.lookAt(alvo)
    camera.updateMatrixWorld()
    let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const canto of cantos) {
      projetado.copy(canto).project(camera)
      minX = Math.min(minX, projetado.x)
      maxX = Math.max(maxX, projetado.x)
      minY = Math.min(minY, projetado.y)
      maxY = Math.max(maxY, projetado.y)
    }
    const meiaAltura = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distancia
    direita.setFromMatrixColumn(camera.matrixWorld, 0)
    cima.setFromMatrixColumn(camera.matrixWorld, 1)
    alvo.addScaledVector(direita, ((minX + maxX) / 2) * meiaAltura * camera.aspect * 0.9)
    alvo.addScaledVector(cima, ((minY + maxY) / 2) * meiaAltura * 0.9)
    distancia *= 1 + (Math.max(maxX - minX, maxY - minY) / 2 / margem - 1) * 0.8
  }
  camera.position.copy(alvo).addScaledVector(direcao, distancia)
  camera.near = Math.max(1, distancia / 100)
  camera.far = distancia * 4 + 600
  camera.lookAt(alvo)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return alvo
}

/**
 * Gets the scene ready for where the camera is now: sharp shadows around what is
 * being looked at, haze beyond it and lot numbers upright.
 */
export function preparar(maquete: Maquete, camera: THREE.Camera, alvo: THREE.Vector3) {
  const { sol, cena } = maquete
  const distancia = camera.position.distanceTo(alvo)
  const nevoa = cena.fog as THREE.Fog
  nevoa.near = distancia * 1.05 + 80
  nevoa.far = distancia * 2 + 300
  maquete.orientar(camera)
  const meio = Math.min(320, Math.max(30, distancia * 0.5))
  sol.target.position.set(alvo.x, 0, alvo.z)
  sol.position.set(alvo.x + meio * 0.55, meio * 1.35, alvo.z - meio * 0.75)
  sol.target.updateMatrixWorld()
  const sombra = sol.shadow.camera
  sombra.left = sombra.bottom = -meio
  sombra.right = sombra.top = meio
  sombra.near = 1
  sombra.far = meio * 4
  sombra.updateProjectionMatrix()
  sol.shadow.needsUpdate = true
}

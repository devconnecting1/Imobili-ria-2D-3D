/**
 * The humanized plan of the development: the same 3D models seen straight from
 * above with the roofs off, as the editor's humanized plan shows a house. The
 * road is on the left and the street on top, like the line drawing lying down.
 */
import * as THREE from 'three'
import type { Trecho } from '../../../lib/loteamento/metros'
import { noMundo, type Maquete } from './cena'

/** Sand left around the walls, in metres */
export const MARGEM_DA_PLANTA = 3

export interface LinhaDaPlanta extends Trecho {
  canvas: HTMLCanvasElement
}

/**
 * One picture for each stretch, all at the same scale, the longest one as wide as
 * `larguraMaxima`. Leaves the renderer at the size of the last picture.
 */
export function fotografarDeCima(
  maquete: Maquete,
  renderer: THREE.WebGLRenderer,
  trechos: Trecho[],
  larguraMaxima: number
): LinhaDaPlanta[] {
  const { planta, sol, cena } = maquete
  const maior = Math.max(...trechos.map((t) => t.z1 - t.z0))
  const escala = larguraMaxima / maior
  const atravessado = planta.largura + MARGEM_DA_PLANTA * 2
  const nevoa = cena.fog as THREE.Fog
  nevoa.near = 1e5
  nevoa.far = 2e5
  maquete.telhados(false)
  renderer.setPixelRatio(1)

  return trechos.map(({ z0, z1 }) => {
    const comprimento = z1 - z0
    const meio = noMundo(planta, planta.largura / 2, (z0 + z1) / 2)
    const camera = new THREE.OrthographicCamera(
      -comprimento / 2,
      comprimento / 2,
      atravessado / 2,
      -atravessado / 2,
      1,
      1000
    )
    camera.position.set(meio.x, 400, meio.z)
    // screen up is the wall side, screen right goes towards the square
    camera.up.set(1, 0, 0)
    camera.lookAt(meio)
    camera.updateMatrixWorld()
    maquete.orientar(camera)

    // light from the top left, with short shadows that keep the plan clear
    const alcance = comprimento / 2 + 20
    sol.target.position.copy(meio)
    sol.position.set(meio.x + 60, 150, meio.z - 60)
    sol.target.updateMatrixWorld()
    const sombra = sol.shadow.camera
    sombra.left = sombra.bottom = -alcance
    sombra.right = sombra.top = alcance
    sombra.near = 1
    sombra.far = 600
    sombra.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate = true

    const largura = Math.round(comprimento * escala)
    const altura = Math.round(atravessado * escala)
    renderer.setSize(largura, altura, false)
    renderer.render(cena, camera)
    // copied at once: the drawing buffer is not kept between frames
    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    canvas.getContext('2d')!.drawImage(renderer.domElement, 0, 0)
    return { z0, z1, canvas }
  })
}

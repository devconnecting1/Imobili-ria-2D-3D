/**
 * Assembles the three.js scene of one room from the plan: architecture, real
 * furniture models where the plan puts each piece, their decoration, daylight and
 * a camera looking straight down.
 */

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { makeBooks, makePlant, makeTv } from './objects'
import type { RenderPiece, RenderRoom } from './plan'
import { buildShell, CUT_HEIGHT, WALL_THICKNESS, type FloorChoice } from './shell'
import { STAGING, type Decor, type ModelName, type Staging } from './staging'

const MODEL_PATH = '/render3d/models'
/** White space around the room, metres */
const MARGIN = 0.32
const FIELD_OF_VIEW = 22

const cm = (value: number) => value / 100

type ModelLoader = (name: ModelName) => Promise<THREE.Group>

function modelLoader(): ModelLoader {
  const loader = new GLTFLoader()
  const cache = new Map<ModelName, Promise<THREE.Group>>()
  return async (name) => {
    let pending = cache.get(name)
    if (!pending) {
      pending = loader.loadAsync(`${MODEL_PATH}/${name}.glb`).then((gltf) => gltf.scene)
      cache.set(name, pending)
    }
    return (await pending).clone(true)
  }
}

/** Scale a freshly loaded model to a size in metres; omitted axes keep their own. */
function stretch(model: THREE.Object3D, width?: number, height?: number, depth?: number): void {
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3())
  model.scale.set(
    width ? width / size.x : 1,
    height ? height / size.y : 1,
    depth ? depth / size.z : 1
  )
}

/** Height of the piece under a point given in the body's own frame. */
function surfaceHeight(body: THREE.Group, surface: THREE.Object3D | null, x: number, z: number): number {
  if (!surface) return 0
  body.updateWorldMatrix(true, true)
  const origin = body.localToWorld(new THREE.Vector3(x, 0, z))
  origin.y = 2.4
  const hits = new THREE.Raycaster(origin, new THREE.Vector3(0, -1, 0)).intersectObject(surface, true)
  return hits.length ? hits[0].point.y : 0
}

async function buildDecor(decor: Decor, load: ModelLoader): Promise<THREE.Object3D> {
  switch (decor.kind) {
    case 'tv':
      return makeTv()
    case 'books':
      return makeBooks(Math.round(Math.abs(decor.x * 31 + decor.z)))
    case 'plant':
      return makePlant(cm(decor.height), cm(decor.pot), decor.seed)
    case 'model': {
      const model = await load(decor.model)
      if (decor.size) stretch(model, cm(decor.size[0]), cm(decor.size[1]), cm(decor.size[2]))
      // the wrapper keeps the model's own scale apart from its placement
      return new THREE.Group().add(model)
    }
  }
}

async function buildPiece(piece: RenderPiece, staging: Staging, load: ModelLoader): Promise<THREE.Group> {
  const frame = new THREE.Group()
  frame.position.set(cm(piece.x), 0, cm(piece.z))
  frame.rotation.y = piece.rotation
  const body = new THREE.Group()
  body.position.set(cm(staging.offset?.x ?? 0), 0, cm(staging.offset?.z ?? 0))
  frame.add(body)

  let surface: THREE.Object3D | null = null
  if (staging.model) {
    const model = await load(staging.model)
    if (staging.fit) {
      stretch(
        model,
        cm(piece.def.widthCm * piece.scaleX),
        staging.height ? cm(staging.height) : undefined,
        cm(piece.def.depthCm * piece.scaleZ)
      )
    }
    body.add(model)
    surface = model
  }

  for (const decor of staging.decor) {
    const object = await buildDecor(decor, load)
    const lean = decor.kind === 'model' ? (decor.lean ?? 0) : 0
    const y = decor.rest ? surfaceHeight(body, surface, cm(decor.x), cm(decor.z)) - (lean ? 0.02 : 0) : 0
    object.position.set(cm(decor.x), y, cm(decor.z))
    object.rotation.set(-THREE.MathUtils.degToRad(lean), THREE.MathUtils.degToRad(decor.rotate ?? 0), 0, 'YXZ')
    body.add(object)
  }
  return frame
}

/** Where the sun comes from: the upper left of the plan */
export const SUN_DIRECTION = new THREE.Vector3(-0.49, 0.73, -0.47).normalize()

/**
 * Sky, and optionally a soft sun, as an equirectangular map. Texel directions
 * follow the path tracer's own equirect convention.
 */
export function daylight(withSun = true): THREE.DataTexture {
  const width = 1024
  const height = 512
  const data = new Float32Array(width * height * 4)
  const radius = THREE.MathUtils.degToRad(7)
  const direction = new THREE.Vector3()
  for (let row = 0; row < height; row++) {
    const phi = (1 - (row + 0.5) / height) * Math.PI
    for (let column = 0; column < width; column++) {
      const theta = ((column + 0.5) / width - 0.5) * Math.PI * 2
      direction.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
      const color = direction.y > 0 ? [0.7, 0.75, 0.86] : [0.36, 0.33, 0.29]
      const angle = direction.angleTo(SUN_DIRECTION)
      const disc = withSun ? 1 - THREE.MathUtils.smoothstep(angle, radius * 0.8, radius * 1.2) : 0
      const i = (row * width + column) * 4
      data[i] = color[0] + disc * 70
      data[i + 1] = color[1] + disc * 63
      data[i + 2] = color[2] + disc * 54
      data[i + 3] = 1
    }
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.wrapS = THREE.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

export interface RoomScene {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  /** Width over height of the framed picture */
  aspect: number
}

export async function buildRoomScene(room: RenderRoom, floor: FloorChoice): Promise<RoomScene> {
  const scene = new THREE.Scene()
  scene.add(await buildShell(room, floor))

  const load = modelLoader()
  for (const piece of room.furniture) {
    const staging = STAGING[piece.def.id]
    if (staging) scene.add(await buildPiece(piece, staging, load))
  }

  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true
      object.receiveShadow = true
    }
  })
  scene.environment = daylight()
  scene.background = new THREE.Color('#eeebe5')

  const xs = room.polygon.map((p) => cm(p.x))
  const zs = room.polygon.map((p) => cm(p.y))
  const width = Math.max(...xs) - Math.min(...xs) + WALL_THICKNESS + MARGIN * 2
  const depth = Math.max(...zs) - Math.min(...zs) + WALL_THICKNESS + MARGIN * 2
  const centreX = (Math.max(...xs) + Math.min(...xs)) / 2
  const centreZ = (Math.max(...zs) + Math.min(...zs)) / 2

  const aspect = width / depth
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, aspect, 0.5, 80)
  // framed on the wall tops, the closest things to the lens
  const distance = depth / 2 / Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2))
  camera.position.set(centreX, CUT_HEIGHT + distance, centreZ)
  camera.up.set(0, 0, -1)
  camera.lookAt(centreX, 0, centreZ)
  camera.updateProjectionMatrix()

  scene.updateMatrixWorld(true)
  return { scene, camera, aspect }
}

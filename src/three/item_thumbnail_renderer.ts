/**
 * Pictures for the "add items" list, drawn in the browser from the same models
 * that are placed in the plan, so a card never drifts from what it adds.
 */
import * as THREE from 'three'
import { hangDoorLeaves } from '../loaders/door_leaves'
import { isProceduralOpeningUrl } from '../loaders/opening_catalog'
import { buildProceduralFurniture } from '../loaders/procedural_furniture'
import { buildProceduralOpening, type DoorLeafPart } from '../loaders/procedural_openings'

const SIZE = 320
// seen from the front, a little to the right and above
const VIEW = new THREE.Vector3(0.55, 0.5, 1).normalize()

function build(model: string): THREE.Mesh {
  const asset = isProceduralOpeningUrl(model)
    ? buildProceduralOpening(model)
    : buildProceduralFurniture(model)
  const mesh = new THREE.Mesh(asset.geometry, asset.materials)
  const leaves: DoorLeafPart[] = 'leaves' in asset ? (asset.leaves as DoorLeafPart[]) : []
  hangDoorLeaves(mesh, leaves, { hinge: -1, side: 1, slideTo: -1, slideRoom: 0 })
  return mesh
}

/** Moves the camera back until the whole model is inside the square picture */
function frame(camera: THREE.PerspectiveCamera, model: THREE.Object3D) {
  const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere())
  const distance = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov) / 2)) * 0.96
  camera.position.copy(sphere.center).addScaledVector(VIEW, distance)
  camera.lookAt(sphere.center)
  camera.near = Math.max(1, distance - sphere.radius * 2)
  camera.far = distance + sphere.radius * 2
  camera.updateProjectionMatrix()
}

function dispose(object: THREE.Object3D) {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    child.geometry.dispose()
    for (const material of [child.material].flat()) material.dispose()
  })
}

export async function renderItemThumbnails(
  models: string[],
  onDone: (model: string, dataUrl: string) => void
): Promise<void> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  try {
    renderer.setSize(SIZE, SIZE, false)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05

    const scene = new THREE.Scene()
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d4cc, 1.5))
    const key = new THREE.DirectionalLight(0xffffff, 1.2)
    key.position.set(400, 700, 500)
    scene.add(key)
    const fill = new THREE.DirectionalLight(0xffffff, 0.45)
    fill.position.set(-600, 300, -200)
    scene.add(fill)
    const camera = new THREE.PerspectiveCamera(24, 1, 1, 10000)

    for (const model of models) {
      // one at a time, letting the page breathe in between
      await new Promise((resolve) => setTimeout(resolve, 0))
      const object = build(model)
      scene.add(object)
      frame(camera, object)
      renderer.render(scene, camera)
      // read in the same task as the render, before the buffer is cleared
      onDone(model, renderer.domElement.toDataURL('image/png'))
      scene.remove(object)
      dispose(object)
    }
  } finally {
    renderer.dispose()
    renderer.forceContextLoss()
  }
}

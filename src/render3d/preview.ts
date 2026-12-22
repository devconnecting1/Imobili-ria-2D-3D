/**
 * The instant picture: one ordinary rasterized frame of the same scene, shown
 * while the path tracer works out the real light.
 */

import * as THREE from 'three'
import { daylight, SUN_DIRECTION } from './scene'

export function drawPreview(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  const bounds = new THREE.Box3()
  scene.traverse((object) => {
    // the ground plane is far larger than the room and would waste the shadow map
    if (object instanceof THREE.Mesh && !(object.geometry instanceof THREE.PlaneGeometry)) {
      bounds.expandByObject(object)
    }
  })
  const centre = bounds.getCenter(new THREE.Vector3())
  const reach = bounds.getSize(new THREE.Vector3()).length() / 2

  // the path tracer takes the sun from the environment map; here a light casts it
  const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.9, 0.77), 3)
  sun.position.copy(centre).addScaledVector(SUN_DIRECTION, reach * 2)
  sun.target.position.copy(centre)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 4
  sun.shadow.bias = -0.0002
  sun.shadow.normalBias = 0.01
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.1, far: reach * 4 })
  sun.shadow.camera.updateProjectionMatrix()

  const traced = scene.environment
  const sky = daylight(false)
  scene.environment = sky
  scene.add(sun, sun.target)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.render(scene, camera)

  // leave the scene as the path tracer expects it
  scene.remove(sun, sun.target)
  sun.dispose()
  sky.dispose()
  scene.environment = traced
  renderer.shadowMap.enabled = false
}

// Nothing may be drawn outside the walls of the humanized plan. These checks project
// the real furniture geometry through the same camera the app renders with.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { APARTMENT_TEMPLATES } from '../../lib/apartment-templates'
import { Floorplan } from '../model/floorplan'
import { isPointInPolygon } from '../floorplanner/humanized_style'
import {
  PROCEDURAL_FURNITURE_CATALOG,
  parseProceduralFurnitureId
} from '../loaders/furniture_catalog'
import { buildProceduralFurniture } from '../loaders/procedural_furniture'
import { buildArGroupFromSerialized } from './ar_scene_builder'
import { computeTopDownBounds, createTopDownCamera, type TopDownBounds } from './topdown_renderer'

/** Where a point of the 3D scene lands on the plan, in plan centimetres. */
function drawnAt(point: THREE.Vector3, camera: THREE.Camera, bounds: TopDownBounds) {
  const ndc = point.clone().project(camera)
  return {
    x: bounds.minX + ((ndc.x + 1) / 2) * bounds.spanX,
    y: bounds.minZ + ((1 - ndc.y) / 2) * bounds.spanZ
  }
}

test('height never moves anything sideways on the humanized plan', () => {
  const bounds = computeTopDownBounds([
    { x: 0, y: 0 },
    { x: 1200, y: 0 },
    { x: 1200, y: 900 },
    { x: 0, y: 900 }
  ])!
  const camera = createTopDownCamera(bounds)

  // corners of the plan and of the picture, at floor, counter, wardrobe and wall height
  for (const x of [bounds.minX, 0, 600, 1200, bounds.maxX]) {
    for (const z of [bounds.minZ, 0, 450, 900, bounds.maxZ]) {
      for (const height of [0, 90, 220, 260]) {
        const drawn = drawnAt(new THREE.Vector3(x, height, z), camera, bounds)
        assert.ok(
          Math.abs(drawn.x - x) < 0.01 && Math.abs(drawn.y - z) < 0.01,
          `(${x}, ${z}) at ${height} cm is drawn at (${drawn.x.toFixed(1)}, ${drawn.y.toFixed(1)})`
        )
      }
    }
  }
})

test('every piece of every ready-made plan is drawn inside its room', () => {
  const problems: string[] = []

  for (const tpl of APARTMENT_TEMPLATES) {
    const bounds = computeTopDownBounds(Object.values(tpl.data.floorplan.corners))!
    const camera = createTopDownCamera(bounds)
    const floorplan = new Floorplan()
    floorplan.loadFloorplan(tpl.data.floorplan)
    const rooms = floorplan.getRooms().map((room) => room.corners.map((c) => ({ x: c.x, y: c.y })))

    for (const item of tpl.data.items) {
      if (item.item_type === 3 || item.item_type === 7) continue
      const id = parseProceduralFurnitureId(item.model_url)!
      assert.ok(id in PROCEDURAL_FURNITURE_CATALOG, `${tpl.id}: unknown piece ${item.model_url}`)

      // placed the way the app places it: geometry centred on its box, then turned and moved
      const { geometry } = buildProceduralFurniture(id)
      geometry.computeBoundingBox()
      const centre = geometry.boundingBox!.getCenter(new THREE.Vector3())
      geometry.translate(-centre.x, -centre.y, -centre.z)
      const mesh = new THREE.Mesh(geometry)
      mesh.position.set(item.xpos, item.ypos, item.zpos)
      mesh.rotation.y = item.rotation
      mesh.scale.set(item.scale_x, item.scale_y, item.scale_z)
      mesh.updateMatrixWorld()

      const room = rooms.find((poly) => isPointInPolygon({ x: item.xpos, y: item.zpos }, poly))
      if (!room) {
        problems.push(`${tpl.id} / ${item.item_name}: its centre is in no room`)
        continue
      }

      const positions = geometry.getAttribute('position')
      const vertex = new THREE.Vector3()
      for (let i = 0; i < positions.count; i++) {
        vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
        const drawn = drawnAt(vertex, camera, bounds)
        if (!isPointInPolygon(drawn, room)) {
          problems.push(
            `${tpl.id} / ${item.item_name}: drawn past its wall at (${drawn.x.toFixed(0)}, ${drawn.y.toFixed(0)})`
          )
          break
        }
      }
    }
  }

  assert.deepEqual(problems, [])
})

// the PDF, the plan cards and the AR view build their 3D from the same data
test('the 3D model used by the PDF and the plan cards keeps every piece within the walls', () => {
  const problems: string[] = []

  for (const tpl of APARTMENT_TEMPLATES) {
    const built = buildArGroupFromSerialized(tpl.data)
    built.root.updateMatrixWorld(true)
    const content = built.root.getObjectByName('ARFloorplanContent')!
    const toPlan = new THREE.Matrix4().copy(content.matrixWorld).invert()
    const floorplan = new Floorplan()
    floorplan.loadFloorplan(tpl.data.floorplan)
    const rooms = floorplan.getRooms().map((room) => room.corners.map((c) => ({ x: c.x, y: c.y })))
    let checked = 0

    for (const item of tpl.data.items) {
      if (item.item_type === 3 || item.item_type === 7) continue
      const mesh = content.children.find(
        (child): child is THREE.Mesh =>
          child instanceof THREE.Mesh &&
          child.name === item.item_name &&
          Math.abs(child.position.x - item.xpos) < 0.01 &&
          Math.abs(child.position.z - item.zpos) < 0.01
      )
      if (!mesh) {
        problems.push(`${tpl.id} / ${item.item_name}: missing from the 3D model`)
        continue
      }
      checked++

      const room = rooms.find((poly) => isPointInPolygon({ x: item.xpos, y: item.zpos }, poly))!
      const positions = mesh.geometry.getAttribute('position')
      const vertex = new THREE.Vector3()
      for (let i = 0; i < positions.count; i++) {
        vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(toPlan)
        if (!isPointInPolygon({ x: vertex.x, y: vertex.z }, room)) {
          problems.push(`${tpl.id} / ${item.item_name}: goes through its wall`)
          break
        }
      }
    }

    assert.ok(checked >= 15, `${tpl.id}: only ${checked} pieces checked`)
  }

  assert.deepEqual(problems, [])
})

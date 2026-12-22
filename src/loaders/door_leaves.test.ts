import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { APARTMENT_TEMPLATES } from '../../lib/apartment-templates'
import { computeWallOpening2D } from '../floorplanner/opening_geometry'
import { buildArGroupFromSerialized } from '../three/ar_scene_builder'
import { PROCEDURAL_OPENING_CATALOG } from './opening_catalog'
import { buildProceduralOpening } from './procedural_openings'

test('taking the leaf out of a door does not change the size of its frame', () => {
  for (const def of Object.values(PROCEDURAL_OPENING_CATALOG)) {
    const { geometry } = buildProceduralOpening(def.id)
    const size = geometry.boundingBox!.getSize(new THREE.Vector3())
    const centre = geometry.boundingBox!.getCenter(new THREE.Vector3())
    assert.ok(Math.abs(size.x - def.widthCm) < 0.1, `${def.id}: width ${size.x}`)
    assert.ok(Math.abs(size.y - def.heightCm) < 0.1, `${def.id}: height ${size.y}`)
    assert.ok(Math.abs(centre.x) < 0.1 && Math.abs(centre.y) < 0.1, `${def.id}: off centre`)
  }
})

test('every swing and pocket door in the plans is drawn open, as the 2D plan shows it', () => {
  let swings = 0
  let slides = 0
  for (const tpl of APARTMENT_TEMPLATES) {
    const { corners, walls } = tpl.data.floorplan
    const { root } = buildArGroupFromSerialized(tpl.data)
    const meshes = root.getObjectByName('ARFloorplanContent')!.children as THREE.Mesh[]

    for (const item of (tpl.data.items ?? []) as any[]) {
      if (item.item_type !== 7) continue
      const door = meshes.find(
        (m) => m.position.x === item.xpos && m.position.z === item.zpos && m.name === item.item_name
      )!
      const leaves = door.children.filter((c) => c.userData.isDoorLeaf) as THREE.Mesh[]
      if (leaves.length === 0) continue

      // the wall under the door, and the plan's own drawing of it
      const host = walls
        .map((w) => ({ a: corners[w.corner1], b: corners[w.corner2] }))
        .find(({ a, b }) =>
          a.y === b.y
            ? Math.abs(item.zpos - a.y) < 1 && item.xpos > a.x && item.xpos < b.x
            : Math.abs(item.xpos - a.x) < 1 && item.zpos > a.y && item.zpos < b.y
        )!
      const def = PROCEDURAL_OPENING_CATALOG[item.model_url.split('/').pop() as keyof typeof PROCEDURAL_OPENING_CATALOG]
      const opening = computeWallOpening2D(
        host.a,
        host.b,
        { x: item.xpos, y: item.zpos },
        (def.widthCm * item.scale_x) / 2,
        7,
        item.description,
        item.model_url
      )!
      const offWall = (x: number, z: number) =>
        (x - opening.center.x) * opening.normal.x + (z - opening.center.y) * opening.normal.y
      const alongWall = (x: number, z: number) =>
        (x - opening.center.x) * opening.tangent.x + (z - opening.center.y) * opening.tangent.y

      door.updateMatrix()
      const drawn = opening.door ? [opening.door] : (opening.doubleLeaves ?? [])
      for (const leaf of leaves) {
        leaf.updateMatrix()
        const matrix = door.matrix.clone().multiply(leaf.matrix)
        const positions = leaf.geometry.getAttribute('position')
        let farthest = 0
        for (let i = 0; i < positions.count; i++) {
          const v = new THREE.Vector3().fromBufferAttribute(positions, i).applyMatrix4(matrix)
          const depth = offWall(v.x, v.z) * opening.swingSign
          farthest = Math.abs(depth) > Math.abs(farthest) ? depth : farthest
          if (drawn.length === 0) {
            // a pocket door only ever moves inside its wall
            assert.ok(Math.abs(offWall(v.x, v.z)) <= 5, `${tpl.id} ${item.item_name}: left the wall`)
            const wallLength = Math.hypot(host.b.x - host.a.x, host.b.y - host.a.y)
            const mid = { x: (host.a.x + host.b.x) / 2, y: (host.a.y + host.b.y) / 2 }
            assert.ok(
              Math.abs((v.x - mid.x) * opening.tangent.x + (v.z - mid.y) * opening.tangent.y) <=
                wallLength / 2 + 0.5,
              `${tpl.id} ${item.item_name}: slides past the end of the wall`
            )
          } else {
            // never behind the wall, never further than the arc on the plan
            assert.ok(depth > -8, `${tpl.id} ${item.item_name}: opens to the wrong side`)
            assert.ok(
              Math.abs(alongWall(v.x, v.z)) <= opening.width / 2 + 6,
              `${tpl.id} ${item.item_name}: swings past its jamb`
            )
          }
        }
        if (drawn.length > 0) {
          assert.ok(farthest > 15, `${tpl.id} ${item.item_name}: the leaf is shut`)
          swings++
        } else {
          assert.ok(Math.abs(leaf.position.x) > 20, `${tpl.id} ${item.item_name}: the slab is shut`)
          slides++
        }
      }
    }
  }
  assert.ok(swings > 15 && slides > 8, `checked ${swings} swing and ${slides} sliding leaves`)
})

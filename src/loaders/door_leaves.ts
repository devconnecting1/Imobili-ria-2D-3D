/**
 * Hangs the leaves of a door on its frame, ajar, opening to the same side the
 * plan draws, so the 3D views show how people move through the home.
 */
import * as THREE from 'three'
import type { Point2D, WallOpening2D } from '../floorplanner/opening_geometry'
import type { DoorLeafPart } from './procedural_openings'

export const DOOR_AJAR_RAD = THREE.MathUtils.degToRad(40)

export interface DoorPose {
  /** Jamb with the hinge, in the door's own frame: -1 left, 1 right */
  hinge: -1 | 1
  /** Face of the wall the leaf opens to: 1 is +Z of the door */
  side: -1 | 1
  /** Where a sliding slab goes: -1 left, 1 right */
  slideTo: -1 | 1
  /** How far the wall lets it go, in cm */
  slideRoom: number
}

/** Reads the plan's swing into the frame of a door placed at `position` */
export function doorPose(
  opening: WallOpening2D | null,
  wallStart: Point2D,
  wallEnd: Point2D,
  position: { x: number; z: number },
  rotationY: number
): DoorPose {
  const pose: DoorPose = { hinge: -1, side: 1, slideTo: -1, slideRoom: 0 }
  if (!opening) return pose
  const toLocal = (p: Point2D) =>
    new THREE.Vector3(p.x - position.x, 0, p.y - position.z).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      -rotationY
    )
  const sign = (value: number): -1 | 1 => (value < 0 ? -1 : 1)

  const leaf = opening.door ?? opening.doubleLeaves?.[0]
  if (leaf) {
    pose.side = sign(toLocal(leaf.openTip).z - toLocal(leaf.hinge).z)
    if (opening.door) pose.hinge = sign(toLocal(leaf.hinge).x)
  }

  const distance = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y)
  const before = distance(wallStart, opening.start)
  const after = distance(wallEnd, opening.end)
  pose.slideTo = sign(toLocal(before >= after ? wallStart : wallEnd).x)
  pose.slideRoom = Math.max(before, after)
  return pose
}

/** Adds (or moves) the leaves as children of the door, outside its own box */
export function hangDoorLeaves(door: THREE.Object3D, leaves: DoorLeafPart[], pose: DoorPose): void {
  for (const child of [...door.children]) {
    if (child.userData.isDoorLeaf) door.remove(child)
  }
  for (const part of leaves) {
    const mesh = new THREE.Mesh(part.geometry, part.materials)
    mesh.userData.isDoorLeaf = true
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (part.motion.type === 'swing') {
      const hinge = part.motion.hinge === 'plan' ? pose.hinge : part.motion.hinge
      mesh.position.x = hinge * part.motion.halfSpan
      // a left hinge reaches to +X, a right one to -X; either way it turns to `side`
      mesh.rotation.y =
        hinge < 0 ? -pose.side * DOOR_AJAR_RAD : Math.PI + pose.side * DOOR_AJAR_RAD
    } else {
      // never past the end of the wall it hides in
      mesh.position.x = pose.slideTo * Math.min(part.motion.distance, Math.max(0, pose.slideRoom - 3))
    }
    door.add(mesh)
  }
}

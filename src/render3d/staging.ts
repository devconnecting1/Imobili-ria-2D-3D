/**
 * How each piece of the plan's furniture catalog is staged in the realistic render:
 * which real 3D model stands in for it and which decoration goes with it.
 *
 * Offsets are centimetres in the piece's own frame (x to its right, z to its
 * front) and rotations are degrees, so the decoration follows the piece when the
 * plan moves or turns it.
 */

import type { ProceduralFurnitureId } from '../loaders/furniture_catalog'

export type ModelName =
  | 'rug'
  | 'sofa-chaise'
  | 'coffee-table'
  | 'tv-console'
  | 'armchair'
  | 'side-table'
  | 'floor-lamp'
  | 'vase'
  | 'pillow-terracotta'
  | 'pillow-stripe'
  | 'pillow-green'
  | 'throw'

interface Placed {
  x: number
  z: number
  rotate?: number
  /** Sit on top of whatever is below it (a sofa seat, a table top) */
  rest?: boolean
}

export type Decor =
  | (Placed & { kind: 'model'; model: ModelName; lean?: number; size?: [number, number, number] })
  | (Placed & { kind: 'tv' })
  | (Placed & { kind: 'books' })
  | (Placed & { kind: 'plant'; height: number; pot: number; seed: number })

export interface Staging {
  /** The real model for the piece itself; absent when the piece is generated */
  model?: ModelName
  /** Stretch the model to the size the plan gives the piece */
  fit?: 'footprint' | 'width-depth'
  /** Height in cm when `fit` should also set it */
  height?: number
  offset?: { x: number; z: number }
  decor: Decor[]
}

export const STAGING: Partial<Record<ProceduralFurnitureId, Staging>> = {
  'area-rug': { model: 'rug', fit: 'footprint', decor: [] },
  'sofa-3s': {
    model: 'sofa-chaise',
    offset: { x: 0, z: 8 },
    decor: [
      { kind: 'model', model: 'throw', x: 0, z: 0 },
      { kind: 'model', model: 'pillow-terracotta', x: -75, z: -48, rotate: -6, lean: 14, rest: true },
      { kind: 'model', model: 'pillow-stripe', x: -36, z: -46, rotate: 6, lean: 16, rest: true },
      { kind: 'model', model: 'pillow-green', x: 79, z: -48, rotate: -8, lean: 14, rest: true }
    ]
  },
  'coffee-table': {
    model: 'coffee-table',
    decor: [
      { kind: 'books', x: -12, z: -10, rotate: 14, rest: true },
      { kind: 'plant', x: 14, z: 12, height: 24, pot: 13, seed: 9, rest: true }
    ]
  },
  'tv-console': {
    model: 'tv-console',
    fit: 'width-depth',
    height: 46,
    decor: [
      { kind: 'tv', x: -6, z: -8, rest: true },
      { kind: 'model', model: 'vase', x: 70, z: -2, rest: true },
      { kind: 'books', x: -72, z: 0, rotate: 6, rest: true }
    ]
  },
  armchair: {
    model: 'armchair',
    decor: [
      { kind: 'model', model: 'side-table', x: 55, z: 72, rotate: 152 },
      { kind: 'model', model: 'vase', x: 56, z: 67, rotate: 40, rest: true, size: [13, 22, 13] },
      { kind: 'model', model: 'floor-lamp', x: 6, z: -62, rotate: 135 }
    ]
  },
  'plant-pot': {
    decor: [{ kind: 'plant', x: -4, z: 4, height: 150, pot: 36, seed: 3 }]
  }
}

import * as THREE from 'three'
import { furnitureTexture, type FurnitureTextureKind } from '../furniture_textures'

interface Finish {
  color: number
  roughness: number
  metalness?: number
  texture?: FurnitureTextureKind
  /** The texture carries its own colour, so the material must not tint it */
  painted?: boolean
  /** Size in cm of one repeat of the texture; 0 stretches it over the part */
  tileCm?: number
}

/** Every surface the built-in furniture is made of */
export const FINISHES = {
  white: { color: 0xf3f2ef, roughness: 0.5 },
  linen: { color: 0xece9e2, roughness: 0.9, texture: 'weave', tileCm: 14 },
  oak: { color: 0xc8b298, roughness: 0.62, texture: 'oak', painted: true, tileCm: 70 },
  walnut: { color: 0x7a5238, roughness: 0.6, texture: 'walnut', painted: true, tileCm: 70 },
  charcoal: { color: 0x262626, roughness: 0.45, metalness: 0.35 },
  fabric: { color: 0x8f8c87, roughness: 0.95, texture: 'weave', tileCm: 14 },
  cushion: { color: 0xb4b0a9, roughness: 0.95, texture: 'weave', tileCm: 14 },
  terracotta: { color: 0xb5674b, roughness: 0.85, texture: 'weave', tileCm: 14 },
  sage: { color: 0x8c9b80, roughness: 0.85, texture: 'weave', tileCm: 14 },
  navy: { color: 0x3d4c66, roughness: 0.75 },
  mustard: { color: 0xc59b47, roughness: 0.75 },
  steel: { color: 0xc6cace, roughness: 0.28, metalness: 0.8 },
  blackGlass: { color: 0x15161a, roughness: 0.12, metalness: 0.4 },
  screen: { color: 0x141416, roughness: 0.22, texture: 'screen', painted: true, tileCm: 0 },
  mirror: { color: 0xcfd8dd, roughness: 0.06, metalness: 0.45 },
  ceramic: { color: 0xfafaf8, roughness: 0.16, metalness: 0.02 },
  stone: { color: 0xdcd9d4, roughness: 0.35, texture: 'speckle', tileCm: 60 },
  granite: { color: 0x55565a, roughness: 0.3, texture: 'speckle', tileCm: 60 },
  brick: { color: 0x9c5540, roughness: 0.92, texture: 'brick', painted: true, tileCm: 60 },
  rug: { color: 0xdcd6ca, roughness: 1, texture: 'rug', painted: true, tileCm: 0 },
  leaf: { color: 0x4f6b45, roughness: 0.8 },
  leafLight: { color: 0x6f8c57, roughness: 0.8 },
  soil: { color: 0x3b2c22, roughness: 1 },
  ember: { color: 0xc2602f, roughness: 0.8 },
  meat: { color: 0x70402a, roughness: 0.7 }
} satisfies Record<string, Finish>

export type FinishName = keyof typeof FINISHES | 'glass'

export function finishOf(name: FinishName): Finish | null {
  return name === 'glass' ? null : FINISHES[name]
}

/** A fresh material per piece, so highlighting one never lights up another */
export function createMaterial(name: FinishName): THREE.Material {
  if (name === 'glass') {
    return new THREE.MeshPhysicalMaterial({
      color: 0xdbe4ea,
      roughness: 0.06,
      metalness: 0.05,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  }
  const finish: Finish = FINISHES[name]
  const map = finish.texture ? furnitureTexture(finish.texture) : null
  return new THREE.MeshStandardMaterial({
    color: map && finish.painted ? 0xffffff : finish.color,
    ...(map ? { map } : {}),
    roughness: finish.roughness,
    metalness: finish.metalness ?? 0
  })
}

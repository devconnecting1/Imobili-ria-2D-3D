'use client'

import { useEffect, useState } from 'react'
import { ITEMS } from '@blueprint3d/constants'

// drawn once per visit, the first time the list is opened
const pictures = new Map<string, string>()
const listeners = new Set<() => void>()
let drawing: Promise<void> | null = null

function draw() {
  drawing ??= import('@blueprint3d/three/item_thumbnail_renderer')
    .then(({ renderItemThumbnails }) =>
      renderItemThumbnails(
        ITEMS.filter((item) => !item.image && !pictures.has(item.model)).map((item) => item.model),
        (model, dataUrl) => {
          pictures.set(model, dataUrl)
          listeners.forEach((listener) => listener())
        }
      )
    )
    .catch((error) => {
      console.warn('[useItemThumbnails] could not draw the item pictures:', error)
      drawing = null
    })
}

/** Pictures of the items that have no image file, keyed by model; they appear as they are drawn. */
export function useItemThumbnails(active: boolean): ReadonlyMap<string, string> {
  const [, setDrawn] = useState(pictures.size)

  useEffect(() => {
    if (!active) return
    const listener = () => setDrawn(pictures.size)
    listeners.add(listener)
    listener()
    draw()
    return () => {
      listeners.delete(listener)
    }
  }, [active])

  return pictures
}

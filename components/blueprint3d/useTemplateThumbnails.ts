'use client'

import { useEffect, useState } from 'react'
import { APARTMENT_TEMPLATES } from '@/lib/apartment-templates'

// drawn once per visit, then shared by the start sheet and the plan list
const pictures = new Map<string, string>()
const listeners = new Set<() => void>()
let drawing: Promise<void> | null = null

function draw() {
  drawing ??= import('@blueprint3d/three/template_pdf_renderer')
    .then(({ renderTemplateThumbnails }) =>
      renderTemplateThumbnails(APARTMENT_TEMPLATES, (id, dataUrl) => {
        pictures.set(id, dataUrl)
        listeners.forEach((listener) => listener())
      })
    )
    .catch((error) => {
      console.warn('[useTemplateThumbnails] could not draw the plan pictures:', error)
      drawing = null
    })
}

/** Card pictures of the ready-made plans, keyed by template id; they appear as they are drawn. */
export function useTemplateThumbnails(active: boolean): ReadonlyMap<string, string> {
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

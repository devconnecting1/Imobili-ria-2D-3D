'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { APARTMENT_TEMPLATES } from '@/lib/apartment-templates'
import { RENDER_PLAN_KEY } from '@/lib/render-plan-key'
import type { RenderResult } from '@blueprint3d/render3d/render'
import type { SerializedPlan } from '@blueprint3d/render3d/plan'

/** What the capture script (tools/capture) waits on */
interface RenderState {
  status: 'loading' | 'rendering' | 'done' | 'error'
  samples: number
  seconds?: number
  device?: string
  room?: string
  missing?: string[]
  error?: string
}

declare global {
  interface Window {
    __render3d?: RenderState
  }
}

function readPlan(params: URLSearchParams): SerializedPlan {
  if (params.get('origem') === 'atual') {
    const saved = window.sessionStorage.getItem(RENDER_PLAN_KEY)
    if (saved) return JSON.parse(saved) as SerializedPlan
  }
  const id = params.get('modelo')
  const template = APARTMENT_TEMPLATES.find((entry) => entry.id === id) ?? APARTMENT_TEMPLATES[0]
  return template.data as SerializedPlan
}

function positive(value: string | null, fallback: number): number {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : fallback
}

export function RealisticRender() {
  const t = useTranslations('Render3D')
  const holder = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<RenderState>({ status: 'loading', samples: 0 })
  const [target, setTarget] = useState(200)
  const [result, setResult] = useState<RenderResult | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const update = (next: RenderState) => {
      if (controller.signal.aborted) return
      window.__render3d = next
      setState(next)
    }

    const run = async () => {
      try {
        update({ status: 'loading', samples: 0 })
        const params = new URLSearchParams(window.location.search)
        const samples = positive(params.get('amostras'), 200)
        setTarget(samples)
        const { renderRoom } = await import('@blueprint3d/render3d/render')
        const rendered = await renderRoom({
          plan: readPlan(params),
          room: params.get('comodo') ?? 'Sala',
          floor: params.get('piso') === 'planta' ? 'planta' : 'madeira',
          width: Math.min(3200, positive(params.get('largura'), 1600)),
          samples,
          maxSeconds: params.has('tempo') ? positive(params.get('tempo'), 600) : undefined,
          signal: controller.signal,
          onProgress: (done) => update({ status: 'rendering', samples: done })
        })
        if (controller.signal.aborted) return
        rendered.canvas.className = 'block h-auto w-full rounded-xl shadow-lg'
        rendered.canvas.dataset.testid = 'render3d'
        holder.current?.replaceChildren(rendered.canvas)
        setResult(rendered)
        update({
          status: 'done',
          samples: rendered.samples,
          seconds: rendered.seconds,
          device: rendered.device,
          room: rendered.room,
          missing: rendered.missing
        })
      } catch (error) {
        console.error(error)
        update({ status: 'error', samples: 0, error: error instanceof Error ? error.message : String(error) })
      }
    }

    // deferred so that React's double mount in development starts only one render
    const timer = window.setTimeout(run, 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [])

  const download = () => {
    result?.canvas.toBlob((blob) => {
      if (!blob) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `planta-${result.room.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.png`
      link.click()
      URL.revokeObjectURL(link.href)
    }, 'image/png')
  }

  const percent = Math.min(100, Math.round((state.samples / target) * 100))

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">{t('title')}</h1>
          <p className="text-sm text-muted-foreground" role="status">
            {state.status === 'loading' && t('loading')}
            {state.status === 'rendering' && t('rendering', { percent })}
            {state.status === 'done' &&
              t('done', { room: state.room ?? '', samples: state.samples, seconds: state.seconds ?? 0 })}
            {state.status === 'error' && t('error', { message: state.error ?? '' })}
          </p>
          {state.missing && state.missing.length > 0 && (
            <p className="text-sm text-muted-foreground">{t('missing', { items: state.missing.join(', ') })}</p>
          )}
        </div>
        <Button onClick={download} disabled={state.status !== 'done'}>
          <Download className="mr-2 h-4 w-4" />
          {t('download')}
        </Button>
      </header>
      {state.status !== 'done' && state.status !== 'error' && (
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
        </div>
      )}
      <div ref={holder} />
    </main>
  )
}

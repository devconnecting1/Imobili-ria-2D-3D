'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, Share2, Video, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { comMarca } from '@/components/loteamento/marca'
import { videoFileName } from '@/lib/video/orbit'
import { shootOrbit } from '@blueprint3d/three/orbit_capture'
import type { Main } from '@blueprint3d/three/main'
import { recordFilm, type Film, type Reel } from './record'

interface VideoExportProps {
  three: () => Main | null
  planName?: string | null
  disabled: boolean
}

interface Done {
  film: Film
  url: string
  name: string
  marked: boolean
}

function save(url: string, name: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
}

/** The square view and, over it, the preview mark until the client has paid */
function openReel(three: Main, size: number, mark: string | null): Reel {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no 2d canvas')
  let overlay: HTMLCanvasElement | null = null
  if (mark) {
    const blank = document.createElement('canvas')
    blank.width = size
    blank.height = size
    overlay = comMarca(blank, mark)
  }
  const shot = shootOrbit(three, size)
  if (!shot) throw new Error('nothing to film')
  return {
    canvas,
    draw(progress) {
      shot.draw(progress)
      context.drawImage(shot.canvas, 0, 0, size, size)
      if (overlay) context.drawImage(overlay, 0, 0)
    },
    close: () => shot.end()
  }
}

/** A button on the 3D view that films one turn around the plan and downloads it */
export function VideoExport({ three, planName, disabled }: VideoExportProps) {
  const t = useTranslations('BluePrint.video')
  const [percent, setPercent] = useState<number | null>(null)
  const [done, setDone] = useState<Done | null>(null)
  const preview = useRef<HTMLDivElement>(null)
  const filming = useRef<HTMLCanvasElement | null>(null)
  const stop = useRef<AbortController | null>(null)

  const start = useCallback(
    async (marked: boolean) => {
      const view = three()
      if (!view || stop.current) return
      const controller = new AbortController()
      stop.current = controller
      setDone(null)
      setPercent(0)
      try {
        const film = await recordFilm(
          (size) => {
            const reel = openReel(view, size, marked ? t('watermark') : null)
            filming.current = reel.canvas
            reel.canvas.className = 'h-full w-full'
            preview.current?.replaceChildren(reel.canvas)
            return reel
          },
          { signal: controller.signal, onProgress: (value) => setPercent(Math.floor(value * 100)) }
        )
        const url = URL.createObjectURL(film.blob)
        const name = videoFileName(planName, marked, film.extension)
        setDone({ film, url, name, marked })
        save(url, name)
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('[video] failed', error)
          toast.error(t('error'))
        }
      } finally {
        stop.current = null
        filming.current = null
        setPercent(null)
      }
    },
    [planName, t, three]
  )

  // the recording gives the 3D view back even if this leaves the screen
  useEffect(() => () => stop.current?.abort(), [])
  useEffect(() => {
    if (!done) return
    return () => URL.revokeObjectURL(done.url)
  }, [done])
  // the preview box appears a moment after the first frame is asked for
  useEffect(() => {
    const canvas = filming.current
    if (percent !== null && canvas && canvas.parentElement !== preview.current) preview.current?.replaceChildren(canvas)
  }, [percent])

  const share = async () => {
    if (!done) return
    const file = new File([done.film.blob], done.name, { type: done.film.blob.type })
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      if ((error as Error).name !== 'AbortError') console.warn('[video] could not share', error)
    }
  }

  const canShare =
    done !== null &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [new File([done.film.blob], done.name, { type: done.film.blob.type })] })

  const open = percent !== null || done !== null

  return (
    <>
      <Button
        type="button"
        onClick={() => start(true)}
        disabled={disabled || open}
        data-testid="video-record"
        className="absolute bottom-3 left-3 z-40 h-11 gap-2 rounded-xl bg-[#3b3d42] px-4 text-sm font-medium text-white shadow-lg hover:bg-[#2a2c30]"
      >
        <Video className="h-4 w-4" />
        {t('record')}
      </Button>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('record')}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-black/90 p-4 text-white"
          >
            {done ? (
              <>
                <video
                  src={done.url}
                  controls
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="aspect-square max-h-[62dvh] w-full max-w-[62dvh] rounded-xl bg-black"
                />
                <p className="text-sm">{t(done.marked ? 'marked' : 'unmarked')}</p>
                {done.film.extension === 'webm' && (
                  <p className="max-w-sm text-center text-sm text-amber-300">{t('webm')}</p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    onClick={() => save(done.url, done.name)}
                    data-testid="video-download"
                    className="h-11 gap-2 bg-white text-black hover:bg-white/90"
                  >
                    <Download className="h-4 w-4" />
                    {t('download')}
                  </Button>
                  {canShare && (
                    <Button type="button" onClick={share} className="h-11 gap-2 bg-white text-black hover:bg-white/90">
                      <Share2 className="h-4 w-4" />
                      {t('share')}
                    </Button>
                  )}
                  <Button
                    type="button"
                    onClick={() => start(!done.marked)}
                    className="h-11 border border-white/40 bg-transparent text-white hover:bg-white/10"
                  >
                    {t(done.marked ? 'recordUnmarked' : 'recordMarked')}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setDone(null)}
                    className="h-11 gap-2 border border-white/40 bg-transparent text-white hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                    {t('close')}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div ref={preview} className="aspect-square max-h-[68dvh] w-full max-w-[68dvh] overflow-hidden rounded-xl" />
                <p className="text-sm tabular-nums" role="status">
                  {t('recording', { percent: percent ?? 0 })}
                </p>
                <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/20">
                  <div className="h-full bg-white" style={{ width: `${percent ?? 0}%` }} />
                </div>
                <Button
                  type="button"
                  onClick={() => stop.current?.abort()}
                  className="h-11 border border-white/40 bg-transparent text-white hover:bg-white/10"
                >
                  {t('cancel')}
                </Button>
              </>
            )}
          </div>,
          document.body
        )}
    </>
  )
}

/**
 * The realistic render: the app's plan in, a picture of one room out. A quick
 * rasterized preview appears first and the path tracer then refines it in place.
 * This is the single entry point, used by the /render page and callable by any
 * other code that runs in a browser.
 */

import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { DenoiseMaterial, WebGLPathTracer } from 'three-gpu-pathtracer'
import { buildRenderRoom, type SerializedPlan } from './plan'
import { drawPreview } from './preview'
import { buildRoomScene } from './scene'
import type { FloorChoice } from './shell'

export const MODEL_CREDIT = 'Modelos 3D: Amazon.com, CC BY 4.0'

export interface RenderOptions {
  plan: SerializedPlan
  /** Room name as written on the plan; the largest room when omitted */
  room?: string
  floor?: FloorChoice
  /** Picture width in pixels */
  width?: number
  /** Path tracing samples per pixel to aim for */
  samples?: number
  /** Stop early, keeping what is done, after this many seconds of tracing */
  maxSeconds?: number
  /** Receives the canvas that is painted as the render goes on */
  onCanvas?: (canvas: HTMLCanvasElement) => void
  /** The quick preview is on the canvas */
  onPreview?: () => void
  onProgress?: (done: number, total: number) => void
  signal?: AbortSignal
}

export interface RenderResult {
  canvas: HTMLCanvasElement
  room: string
  samples: number
  seconds: number
  /** Pieces left out because there is no realistic model for them yet */
  missing: string[]
  /** GPU name reported by the browser */
  device: string
}

/** Fewest samples accepted when the time limit is hit */
const MIN_SAMPLES = 16
/** The traced picture replaces the preview from this many samples on */
const SHOW_FROM = 8
/** How long to trace before giving the browser a turn, milliseconds */
const BATCH_MS = 40

function deviceName(renderer: THREE.WebGLRenderer): string {
  const gl = renderer.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
}

/** True while the path tracing shader is still being built (not in the typings). */
const compiling = (tracer: WebGLPathTracer) => (tracer as unknown as { isCompiling: boolean }).isCompiling

/** Yield to the browser without the delay that timers get in background tabs. */
function nextTurn(): Promise<void> {
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    channel.port1.onmessage = () => {
      channel.port1.close()
      resolve()
    }
    channel.port2.postMessage(null)
  })
}

const nextPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))

/** A 2D canvas that shows the latest frame with the model credit in a corner. */
function createDisplay(source: HTMLCanvasElement) {
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = source.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D indisponível')
  const size = Math.max(10, Math.round(source.width * 0.0095))
  const update = () => {
    context.drawImage(source, 0, 0)
    context.font = `${size}px system-ui, sans-serif`
    context.textAlign = 'right'
    context.textBaseline = 'bottom'
    context.fillStyle = 'rgba(80, 78, 74, 0.75)'
    context.fillText(MODEL_CREDIT, source.width - size, source.height - size * 0.7)
  }
  return { canvas, update }
}

export async function renderRoom(options: RenderOptions): Promise<RenderResult> {
  const started = performance.now()
  const room = buildRenderRoom(options.plan, options.room)
  const { scene, camera, aspect } = await buildRoomScene(room, options.floor ?? 'madeira')

  const width = options.width ?? 1600
  const target = options.samples ?? 128
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  })
  renderer.setPixelRatio(1)
  renderer.setSize(width, Math.round(width / aspect), false)
  renderer.toneMapping = THREE.AgXToneMapping
  renderer.toneMappingExposure = 1.15

  let shaderError = ''
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    shaderError = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)]
      .filter(Boolean)
      .join('\n')
      .slice(0, 600)
  }

  const device = deviceName(renderer)
  const software = /swiftshader|llvmpipe|software/i.test(device)
  const display = createDisplay(renderer.domElement)
  options.onCanvas?.(display.canvas)

  let tracer: WebGLPathTracer | null = null
  let denoise: FullScreenQuad | null = null
  try {
    drawPreview(renderer, scene, camera)
    display.update()
    options.onPreview?.()
    // let the preview reach the screen before the heavy work blocks the page
    await nextPaint()

    tracer = new WebGLPathTracer(renderer)
    tracer.renderDelay = 0
    tracer.minSamples = 1
    tracer.fadeDuration = 0
    tracer.rasterizeScene = false
    tracer.renderToCanvas = false
    tracer.dynamicLowRes = false
    tracer.multipleImportanceSampling = true
    tracer.bounces = 4
    tracer.transmissiveBounces = 3
    tracer.filterGlossyFactor = 0.5
    tracer.textureSize.set(1024, 1024)
    // small tiles keep each draw call short on slow or software GPUs
    const tiles = software ? 4 : 2
    tracer.tiles.set(tiles, tiles)
    tracer.setScene(scene, camera)

    denoise = new FullScreenQuad(
      new DenoiseMaterial({ map: tracer.target.texture, sigma: 2.5, threshold: 0.05, kSigma: 1 })
    )
    const show = () => {
      renderer.setRenderTarget(null)
      denoise?.render(renderer)
      display.update()
    }

    const gl = renderer.getContext()
    const pixel = new Uint8Array(4)
    let reported = 0
    let shown = 0
    let tracing = 0
    while (tracer.samples < target) {
      if (options.signal?.aborted) throw new DOMException('Render cancelado', 'AbortError')
      if (shaderError) throw new Error(`O navegador não compilou o path tracer: ${shaderError}`)
      if (gl.isContextLost()) throw new Error('A placa de vídeo interrompeu o render (contexto WebGL perdido).')

      const batch = performance.now()
      do {
        tracer.renderSample()
        // reading a pixel waits for the GPU, so the sample count and the clock are real
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      } while (!compiling(tracer) && tracer.samples < target && performance.now() - batch < BATCH_MS)

      const done = Math.floor(tracer.samples)
      if (done > 0 && tracing === 0) tracing = performance.now()
      if (done !== reported) {
        reported = done
        options.onProgress?.(done, target)
      }
      // refresh the picture less often as it settles
      if (done >= SHOW_FROM && done >= shown + Math.max(2, Math.floor(shown / 4))) {
        shown = done
        show()
      }
      const elapsed = tracing ? (performance.now() - tracing) / 1000 : 0
      if (options.maxSeconds && elapsed > options.maxSeconds && done >= MIN_SAMPLES) break
      await nextTurn()
    }
    show()

    return {
      canvas: display.canvas,
      room: room.name,
      samples: Math.floor(tracer.samples),
      seconds: Math.round((performance.now() - started) / 1000),
      missing: room.missing,
      device
    }
  } finally {
    denoise?.dispose()
    tracer?.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
}

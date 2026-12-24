/**
 * Turns frames drawn on a canvas into a video file. Where the browser can encode
 * H.264 itself, each frame is drawn and encoded in turn, so a slow tablet gives
 * the same smooth video as a fast computer, as a plain MP4 that chat apps play.
 * Elsewhere the canvas is recorded while it plays.
 */
import { recorderType, VIDEO } from '@/lib/video/orbit'

export interface Film {
  blob: Blob
  extension: 'mp4' | 'webm'
}

export interface Reel {
  canvas: HTMLCanvasElement
  /** paints the frame of this point of the turn, from 0 to 1 */
  draw(progress: number): void
  close(): void
}

export interface Watch {
  onProgress(progress: number): void
  signal: AbortSignal
}

/** Lets the page answer between frames; unlike a timer, it is not slowed down in the background */
function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    channel.port1.onmessage = () => {
      channel.port1.close()
      resolve()
    }
    channel.port2.postMessage(null)
  })
}

/** The largest size this device encodes as H.264, or null when it cannot */
async function mp4Size(): Promise<number | null> {
  if (typeof VideoEncoder === 'undefined') return null
  const { canEncodeVideo, Quality } = await import('mediabunny')
  for (const size of VIDEO.sizes) {
    const quality = new Quality({ bitrate: VIDEO.bitsPerSecond })
    if (await canEncodeVideo('avc', { width: size, height: size, quality })) return size
  }
  return null
}

async function encodeMp4(reel: Reel, { onProgress, signal }: Watch): Promise<Film> {
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality } = await import('mediabunny')
  const target = new BufferTarget()
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
  const source = new CanvasSource(reel.canvas, {
    codec: 'avc',
    quality: new Quality({ bitrate: VIDEO.bitsPerSecond }),
    keyFrameInterval: 2
  })
  output.addVideoTrack(source, { frameRate: VIDEO.fps })
  const frames = VIDEO.seconds * VIDEO.fps
  try {
    await output.start()
    for (let frame = 0; frame < frames; frame++) {
      signal.throwIfAborted()
      reel.draw(frame / frames)
      await source.add(frame / VIDEO.fps, 1 / VIDEO.fps)
      onProgress((frame + 1) / frames)
      await nextTask()
    }
    await output.finalize()
  } catch (error) {
    await output.cancel().catch(() => {})
    throw error
  }
  return { blob: new Blob([target.buffer!], { type: 'video/mp4' }), extension: 'mp4' }
}

async function recordLive(reel: Reel, { onProgress, signal }: Watch): Promise<Film> {
  const type =
    typeof MediaRecorder === 'undefined' ? null : recorderType((one) => MediaRecorder.isTypeSupported(one))
  if (!type) throw new Error('this browser cannot record video')
  reel.draw(0)
  const stream = reel.canvas.captureStream(VIDEO.fps)
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: VIDEO.bitsPerSecond })
  const chunks: Blob[] = []
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data)
  }
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve()
    recorder.onerror = () => reject(new Error('the recording failed'))
  })
  try {
    recorder.start()
    const started = performance.now()
    for (;;) {
      await new Promise<number>((resolve) => requestAnimationFrame(resolve))
      signal.throwIfAborted()
      const progress = (performance.now() - started) / (VIDEO.seconds * 1000)
      if (progress >= 1) break
      reel.draw(progress)
      onProgress(progress)
    }
    recorder.stop()
    await stopped
  } finally {
    if (recorder.state !== 'inactive') recorder.stop()
    stream.getTracks().forEach((track) => track.stop())
  }
  const extension = type.startsWith('video/mp4') ? 'mp4' : 'webm'
  return { blob: new Blob(chunks, { type: `video/${extension}` }), extension }
}

/** `open` sets up a reel of the given size; it is closed again whatever happens */
export async function recordFilm(open: (size: number) => Reel, watch: Watch): Promise<Film> {
  const size = await mp4Size()
  watch.signal.throwIfAborted()
  if (size) {
    const reel = open(size)
    try {
      return await encodeMp4(reel, watch)
    } catch (error) {
      if (watch.signal.aborted) throw error
      // some devices say they can encode and then fail: record it playing instead
      console.warn('[video] could not encode MP4, recording instead', error)
    } finally {
      reel.close()
    }
  }
  const reel = open(VIDEO.sizes[1])
  try {
    return await recordLive(reel, watch)
  } finally {
    reel.close()
  }
}

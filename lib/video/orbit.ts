/**
 * The numbers of the 3D video: one whole turn of the camera around the plan.
 * No browser is needed here, so it is all tested on its own.
 */
export const VIDEO = {
  seconds: 15,
  fps: 30,
  /** square, which shows large on a phone; the smaller one for devices that cannot encode the first */
  sizes: [1080, 720],
  /** about 7 MB for the whole turn */
  bitsPerSecond: 4_000_000
} as const

export interface Point {
  x: number
  y: number
  z: number
}

const degrees = (value: number) => (value * Math.PI) / 180

/** The camera keeps the tilt it has on screen, but never so flat or so steep that rooms are lost */
export function clampPolar(polar: number): number {
  return Math.min(degrees(55), Math.max(degrees(30), polar))
}

/** Where the camera stands: `polar` from straight above, `azimuth` around the upright axis */
export function orbitPosition(target: Point, radius: number, polar: number, azimuth: number): Point {
  return {
    x: target.x + radius * Math.sin(polar) * Math.sin(azimuth),
    y: target.y + radius * Math.cos(polar),
    z: target.z + radius * Math.sin(polar) * Math.cos(azimuth)
  }
}

interface Lens {
  /** vertical field of view, in degrees */
  fov: number
  aspect: number
  polar: number
  /** share of each half of the picture left empty around the plan */
  margin?: number
  steps?: number
}

/**
 * How far the camera must be so every point stays in the picture through a full
 * turn, and how far up or down (`shiftY`, in half pictures) the middle of what
 * it sees lies from the middle of the picture.
 */
export function frameOrbit(
  points: Point[],
  target: Point,
  { fov, aspect, polar, margin = 0.07, steps = 72 }: Lens
): { radius: number; shiftY: number } {
  const tan = Math.tan(degrees(fov) / 2)
  const limit = 1 - margin
  const sinPolar = Math.sin(polar)
  const cosPolar = Math.cos(polar)

  const seen = (radius: number) => {
    let low = Infinity
    let high = -Infinity
    let side = 0
    for (let step = 0; step < steps; step++) {
      const azimuth = (2 * Math.PI * step) / steps
      const sin = Math.sin(azimuth)
      const cos = Math.cos(azimuth)
      for (const point of points) {
        const x = point.x - target.x
        const y = point.y - target.y
        const z = point.z - target.z
        const depth = radius - (x * sinPolar * sin + y * cosPolar + z * sinPolar * cos)
        if (depth <= 0) return null
        const across = (x * cos - z * sin) / (depth * tan * aspect)
        const up = (-x * cosPolar * sin + y * sinPolar - z * cosPolar * cos) / (depth * tan)
        side = Math.max(side, Math.abs(across))
        low = Math.min(low, up)
        high = Math.max(high, up)
      }
    }
    return { side, low, high }
  }

  const fits = (radius: number) => {
    const view = seen(radius)
    return view !== null && view.side <= limit && (view.high - view.low) / 2 <= limit
  }

  let near = 0
  let far = 100
  while (!fits(far) && far < 1e7) far *= 2
  for (let i = 0; i < 30; i++) {
    const middle = (near + far) / 2
    if (fits(middle)) far = middle
    else near = middle
  }
  const view = seen(far)
  return { radius: far, shiftY: view ? (view.high + view.low) / 2 : 0 }
}

/** `apartamento-3-quartos-video-3d-previa.mp4`: the last word says it still carries the mark */
export function videoFileName(plan: string | null | undefined, marked: boolean, extension: string): string {
  const base = (plan ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${base || 'planta'}-video-3d${marked ? '-previa' : ''}.${extension}`
}

/**
 * For browsers that can only record what is playing. MP4 with H.264 first, since
 * phones and chat apps play it; WebM when there is nothing else.
 */
const RECORDER_TYPES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4'
]

export function recorderType(supported: (type: string) => boolean): string | null {
  return RECORDER_TYPES.find((type) => supported(type)) ?? null
}

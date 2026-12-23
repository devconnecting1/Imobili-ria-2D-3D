/**
 * The preview mark, repeated across a finished picture until the client pays:
 * white with a dark edge, so it reads on any ground, and part of the picture
 * itself, so it goes wherever the file goes.
 */
const FONTE = 'system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif'
const GIRO = (-28 * Math.PI) / 180

/**
 * A copy of the picture with the mark across the whole of it. `porCima` draws
 * again, over the mark, what must stay sharp: the measures of the lots.
 */
export function comMarca(
  folha: HTMLCanvasElement,
  texto: string,
  porCima?: (ctx: CanvasRenderingContext2D) => void
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = folha.width
  canvas.height = folha.height
  canvas.className = folha.className
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no 2d canvas')
  ctx.drawImage(folha, 0, 0)
  ctx.save()

  const corpo = Math.max(14, Math.round(folha.width * 0.024))
  ctx.font = `800 ${corpo}px ${FONTE}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = corpo * 0.14
  ctx.strokeStyle = 'rgba(20, 20, 20, 0.36)'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
  const passo = ctx.measureText(texto).width + corpo * 4
  const linha = corpo * 7
  // on a turned grid wide enough to reach every corner
  const raio = Math.hypot(folha.width, folha.height) / 2
  ctx.translate(folha.width / 2, folha.height / 2)
  ctx.rotate(GIRO)
  for (let i = 0; i * linha <= raio * 2; i++) {
    for (let x = -raio - ((i % 2) * passo) / 2; x <= raio + passo / 2; x += passo) {
      ctx.strokeText(texto, x, i * linha - raio)
      ctx.fillText(texto, x, i * linha - raio)
    }
  }
  ctx.restore()
  porCima?.(ctx)
  return canvas
}

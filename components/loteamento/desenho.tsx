import type { SVGProps } from 'react'
import { LARGURA } from '@/lib/loteamento/linear'

/**
 * The drawings are described across the land (`u`, from the left wall to the
 * right) and along it (`v`, from the public road to the square). On a tall
 * screen the road sits at the bottom; on a wide one it sits at the left.
 */
export interface Projecao {
  deitado: boolean
  largura: number
  altura: number
  pt: (u: number, v: number) => [number, number]
  box: (u0: number, v0: number, u1: number, v1: number) => {
    x: number
    y: number
    width: number
    height: number
  }
}

export function projecao(comprimento: number, deitado: boolean): Projecao {
  const pt = (u: number, v: number): [number, number] =>
    deitado ? [v, u] : [u, comprimento - v]
  return {
    deitado,
    largura: deitado ? comprimento : LARGURA,
    altura: deitado ? LARGURA : comprimento,
    pt,
    box: (u0, v0, u1, v1) => {
      const [x0, y0] = pt(u0, v0)
      const [x1, y1] = pt(u1, v1)
      return {
        x: Math.min(x0, x1),
        y: Math.min(y0, y1),
        width: Math.abs(x1 - x0),
        height: Math.abs(y1 - y0)
      }
    }
  }
}

type Area = { p: Projecao; u0: number; v0: number; u1: number; v1: number }

export function R({ p, u0, v0, u1, v1, ...rest }: Area & SVGProps<SVGRectElement>) {
  return <rect {...p.box(u0, v0, u1, v1)} {...rest} />
}

export function L({
  p,
  de,
  ate,
  ...rest
}: { p: Projecao; de: [number, number]; ate: [number, number] } & SVGProps<SVGLineElement>) {
  const [x1, y1] = p.pt(...de)
  const [x2, y2] = p.pt(...ate)
  return <line x1={x1} y1={y1} x2={x2} y2={y2} {...rest} />
}

export function C({
  p,
  u,
  v,
  ...rest
}: { p: Projecao; u: number; v: number } & SVGProps<SVGCircleElement>) {
  const [cx, cy] = p.pt(u, v)
  return <circle cx={cx} cy={cy} {...rest} />
}

/** `ru` is the radius across the land, `rv` along it. */
export function E({
  p,
  u,
  v,
  ru,
  rv,
  ...rest
}: { p: Projecao; u: number; v: number; ru: number; rv: number } & SVGProps<SVGEllipseElement>) {
  const [cx, cy] = p.pt(u, v)
  return <ellipse cx={cx} cy={cy} rx={p.deitado ? rv : ru} ry={p.deitado ? ru : rv} {...rest} />
}

export type Sentido = 'reto' | 'ao_longo' | 'atravessado'

/** Centred text. `ao_longo` follows the street, `atravessado` crosses it. */
export function T({
  p,
  u,
  v,
  sentido = 'reto',
  children,
  ...rest
}: { p: Projecao; u: number; v: number; sentido?: Sentido } & SVGProps<SVGTextElement>) {
  const [x, y] = p.pt(u, v)
  const giro =
    sentido === 'reto' ? 0 : sentido === 'ao_longo' ? (p.deitado ? 0 : -90) : p.deitado ? -90 : 0
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      transform={giro ? `rotate(${giro} ${x} ${y})` : undefined}
      {...rest}
    >
      {children}
    </text>
  )
}

/** The same numbers on every visit, so trees and cars do not move around. */
export function sorteio(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const FONTE = 'Inter, Arial, Helvetica, sans-serif'

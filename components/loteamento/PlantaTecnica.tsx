import type { SVGProps } from 'react'
import {
  FAIXAS,
  LARGURA,
  areaDoLote,
  formatar,
  medidas,
  type Loteamento
} from '@/lib/loteamento/linear'
import { C, E, FONTE, L, R, T, projecao } from './desenho'

const TRACO = '#202020'
const linha = { stroke: TRACO, strokeWidth: 0.45, fill: 'none' }
const fina = { stroke: '#6f6f6f', strokeWidth: 0.3, fill: 'none' }
const eixo = { stroke: '#6f6f6f', strokeWidth: 0.3, strokeDasharray: '6 2 1 2' }
const texto = { fill: TRACO, fontWeight: 600 }
const cota = { fill: '#4a4a4a' }

/** The same land as a line drawing, the way it comes from the surveyor. */
export function PlantaTecnica({
  dados,
  deitado,
  id,
  ...svg
}: { dados: Loteamento; deitado: boolean; id: string } & SVGProps<SVGSVGElement>) {
  const m = medidas(dados)
  const p = projecao(m.comprimento, deitado)
  const { muroEsquerdo, calcadaEsquerda, rua, calcadaDireita, lotes, muroDireito, fim } = FAIXAS
  const meioDaRua = (rua + calcadaDireita) / 2
  const L1 = m.fimDosLotes
  const area = `${formatar(areaDoLote(dados))} m²`

  const vagas: number[] = []
  for (let v = m.inicio + 12; v + 9 <= m.guarita - 8; v += 9) vagas.push(v)

  /** A measure line with a tick at each end. */
  const medida = (de: [number, number], ate: [number, number]) => {
    const [x1, y1] = p.pt(...de)
    const [x2, y2] = p.pt(...ate)
    const tick = (x: number, y: number) => <path d={`M${x - 1.6} ${y + 1.6}l3.2 -3.2`} {...linha} />
    return (
      <g>
        <line x1={x1} y1={y1} x2={x2} y2={y2} {...fina} />
        {tick(x1, y1)}
        {tick(x2, y2)}
      </g>
    )
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${p.largura} ${p.altura}`}
      fontFamily={FONTE}
      {...svg}
    >
      <defs>
        <pattern id={`${id}-hachura`} width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M-1 1l2 -2M0 4l4 -4M3 5l2 -2" stroke="#9a9a9a" strokeWidth="0.25" />
        </pattern>
      </defs>
      <R p={p} u0={0} v0={0} u1={LARGURA} v1={m.comprimento} fill="#ffffff" />

      {/* public road */}
      <L p={p} de={[0, 1]} ate={[LARGURA, 1]} {...linha} />
      <L p={p} de={[0, 10]} ate={[LARGURA, 10]} {...eixo} />
      <L p={p} de={[0, 20]} ate={[rua, 20]} {...linha} />
      <L p={p} de={[calcadaDireita, 20]} ate={[LARGURA, 20]} {...linha} />
      <T p={p} u={98} v={5} sentido="atravessado" fontSize="4.4" {...texto}>
        {dados.entrada ? dados.entrada.toUpperCase() : 'ENTRADA'}
      </T>

      {/* walls */}
      <R p={p} u0={muroEsquerdo} v0={24} u1={rua} v1={26} {...linha} />
      <R p={p} u0={calcadaDireita} v0={24} u1={fim} v1={26} {...linha} />
      {[muroEsquerdo, calcadaEsquerda, muroDireito, fim].map((u) => (
        <L key={u} p={p} de={[u, 24]} ate={[u, m.fimDaPraca]} {...linha} />
      ))}
      <R p={p} u0={muroEsquerdo} v0={m.fimDaPraca - 2} u1={fim} v1={m.fimDaPraca} {...linha} />

      {/* street */}
      <L p={p} de={[rua, 20]} ate={[rua, L1]} {...linha} />
      <L p={p} de={[calcadaDireita, 20]} ate={[calcadaDireita, L1]} {...linha} />
      <L p={p} de={[lotes, 26]} ate={[lotes, L1]} {...linha} />
      <L p={p} de={[meioDaRua, 14]} ate={[meioDaRua, L1 + 8]} {...eixo} />
      <T p={p} u={meioDaRua - 5.5} v={(m.primeiroLote + L1) / 2} sentido="ao_longo" fontSize="4.4" {...texto}>
        RUA PRINCIPAL
      </T>

      {/* parking and shops */}
      {vagas.map((v) => (
        <R key={v} p={p} u0={60} v0={v} u1={84} v1={v + 9} {...fina} />
      ))}
      <T p={p} u={55} v={(m.inicio + m.guarita) / 2} sentido="ao_longo" fontSize="4.4" {...texto}>
        ESTACIONAMENTO
      </T>
      <R p={p} u0={96} v0={m.inicio + 8} u1={124} v1={m.guarita - 10} fill={`url(#${id}-hachura)`} stroke={TRACO} strokeWidth="0.45" />
      <R p={p} u0={104} v0={(m.inicio + m.guarita) / 2 - 27} u1={116} v1={(m.inicio + m.guarita) / 2 + 27} fill="#fff" />
      <T p={p} u={110} v={(m.inicio + m.guarita) / 2} sentido="ao_longo" fontSize="4.4" {...texto}>
        ÁREA COMERCIAL
      </T>

      {/* gatehouse */}
      <R p={p} u0={54} v0={m.guarita + 2} u1={76} v1={m.guarita + 18} {...linha} />
      <L p={p} de={[48, m.guarita + 10]} ate={[rua, m.guarita + 10]} {...linha} strokeDasharray="3 1.5" />
      <C p={p} u={48} v={m.guarita + 10} r="1.6" {...linha} />
      <T p={p} u={65} v={m.guarita + 10} fontSize="3.6" {...texto}>
        GUARITA
      </T>

      {/* deck and courts */}
      <R p={p} u0={54} v0={m.lazer + 3} u1={128} v1={m.lazer + 23} {...linha} />
      <R p={p} u0={104} v0={m.lazer + 6} u1={122} v1={m.lazer + 20} {...fina} />
      <T p={p} u={79} v={m.lazer + 13} sentido="atravessado" fontSize="3.8" {...texto}>
        DECK / CHURRASQ.
      </T>
      {[54, 93].map((u) => (
        <g key={u}>
          <R p={p} u0={u} v0={m.lazer + 26} u1={u + 35} v1={m.lazer + 60} {...linha} />
          <R p={p} u0={u + 3} v0={m.lazer + 29} u1={u + 32} v1={m.lazer + 57} {...fina} />
          <L p={p} de={[u + 1, m.lazer + 43]} ate={[u + 34, m.lazer + 43]} {...linha} />
          {/* two lines that read in order whichever way the drawing is turned */}
          <T p={p} u={u + 17.5} v={m.lazer + (deitado ? 36 : 50)} sentido="atravessado" fontSize="3.2" {...texto}>
            QUADRA
          </T>
          <T p={p} u={u + 17.5} v={m.lazer + (deitado ? 50 : 36)} sentido="atravessado" fontSize="3.2" {...texto}>
            DE AREIA
          </T>
        </g>
      ))}

      {/* lots */}
      {m.lotes.map((lote) => {
        const meio = (lote.v0 + lote.v1) / 2
        return (
          <g key={lote.numero}>
            <R p={p} u0={lotes} v0={lote.v0} u1={muroDireito} v1={lote.v1} {...linha} />
            <T p={p} u={53.5} v={meio} sentido="ao_longo" fontSize="2.5" {...cota}>
              {formatar(dados.frente)}
            </T>
            <T p={p} u={63} v={meio} fontSize="5" {...texto}>
              {String(lote.numero).padStart(2, '0')}
            </T>
            <T p={p} u={102} v={meio} sentido="atravessado" fontSize="4" {...cota}>
              {area}
            </T>
          </g>
        )
      })}
      {medida([lotes, m.primeiroLote - 2.6], [muroDireito, m.primeiroLote - 2.6])}
      <T p={p} u={90} v={m.primeiroLote - 5.2} sentido="atravessado" fontSize="3.6" {...cota}>
        {formatar(dados.profundidade)}
      </T>

      {/* square */}
      <E p={p} u={74} v={L1 + 40} ru={46} rv={27} {...linha} />
      <E p={p} u={74} v={L1 + 40} ru={39} rv={21} {...fina} />
      <C p={p} u={62} v={L1 + 40} r="15" {...fina} />
      <R p={p} u0={92} v0={L1 + 28} u1={112} v1={L1 + 52} {...fina} />
      <T p={p} u={74} v={L1 + 71} sentido="atravessado" fontSize="4.2" {...texto}>
        PRAÇA / PLAYGROUND
      </T>

      {/* measure from the road to the gatehouse */}
      {medida([9, 24], [9, m.guarita + 10])}
      <L p={p} de={[7, m.guarita + 10]} ate={[rua, m.guarita + 10]} {...fina} />
      <T p={p} u={5} v={(24 + m.guarita + 10) / 2} sentido="ao_longo" fontSize="4" {...cota}>
        {`${formatar(dados.ateGuarita)} m até a guarita`}
      </T>

      <T p={p} u={141} v={m.primeiroLote} sentido="ao_longo" fontSize="4.2" {...texto}>
        {dados.area > 0
          ? `PLANTA DE IMPLANTAÇÃO · ÁREA TOTAL ${formatar(dados.area, 0)} m²`
          : 'PLANTA DE IMPLANTAÇÃO'}
      </T>
    </svg>
  )
}

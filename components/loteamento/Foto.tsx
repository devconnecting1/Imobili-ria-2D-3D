import type { Ref } from 'react'
import { LARGURA, medidas, type Loteamento } from '@/lib/loteamento/linear'
import { PlantaHumanizada } from './PlantaHumanizada'
import { PlantaTecnica } from './PlantaTecnica'
import { FONTE } from './desenho'

export type Lado = 'antes' | 'depois'

export const PLANTAS = { antes: PlantaTecnica, depois: PlantaHumanizada }

/** pixels of the downloaded picture for each drawing unit */
export const ESCALA = 5

const MARGEM = 12
const TOPO = 46

/** The picture to send: always upright, the sides next to each other. */
export function Foto({
  dados,
  lados,
  rotulos,
  nota,
  ref
}: {
  dados: Loteamento
  lados: Lado[]
  rotulos: Record<Lado, string>
  nota: string
  ref?: Ref<SVGSVGElement>
}) {
  const comprimento = medidas(dados).comprimento
  const largura = MARGEM + lados.length * (LARGURA + MARGEM)
  const altura = TOPO + comprimento + 22
  const centro = largura / 2
  // the name has to fit over a single drawing
  const tamanhoDoNome = Math.min(12, (largura - MARGEM) / (dados.nome.length * 0.6))

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={largura * ESCALA}
      height={altura * ESCALA}
      viewBox={`0 0 ${largura} ${altura}`}
      fontFamily={FONTE}
    >
      <rect width={largura} height={altura} fill="#fafafa" />
      <text x={centro} y={14} textAnchor="middle" fontSize={tamanhoDoNome} fontWeight={700} fill="#15372e">
        {dados.nome}
      </text>
      <text x={centro} y={25} textAnchor="middle" fontSize={6.5} fill="#666666">
        {dados.local}
      </text>
      {lados.map((lado, i) => {
        const Planta = PLANTAS[lado]
        const x = MARGEM + i * (LARGURA + MARGEM)
        return (
          <g key={lado}>
            <text x={x + LARGURA / 2} y={39} textAnchor="middle" fontSize={8} fontWeight={700} fill="#1f1f1f">
              {rotulos[lado]}
            </text>
            <Planta
              dados={dados}
              deitado={false}
              id={`foto-${lado}`}
              x={x}
              y={TOPO}
              width={LARGURA}
              height={comprimento}
            />
            <rect x={x} y={TOPO} width={LARGURA} height={comprimento} fill="none" stroke="#d4d4d4" />
          </g>
        )
      })}
      <text x={centro} y={altura - 9} textAnchor="middle" fontSize={5.5} fill="#666666">
        {nota}
      </text>
    </svg>
  )
}

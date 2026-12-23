import type { SVGProps } from 'react'
import { FAIXAS, LARGURA, medidas, type Loteamento } from '@/lib/loteamento/linear'
import { C, E, FONTE, L, R, T, projecao, sorteio, type Projecao } from './desenho'

const COR = {
  areia: '#e6ddc6',
  grama: '#83a45b',
  gramaClara: '#8baa63',
  gramaEscura: '#6d8f4e',
  asfalto: '#505358',
  faixa: '#ecebe4',
  calcada: '#d8d5ca',
  piso: '#c9c6bb',
  muro: '#f6f4ef',
  muroLinha: '#aaa596',
  marca: '#15372e',
  quadra: '#e3d09f',
  madeira: '#a5825f',
  agua: '#78b7c6'
}

const CARROS = ['#f4f4f2', '#3d4146', '#a3a9af', '#e4e2dc', '#2c4a3c', '#33526b']

/** Text that stays readable over grass, roofs and pavement. */
const contorno = {
  fill: '#ffffff',
  stroke: '#1d2a20',
  strokeWidth: 1.3,
  strokeLinejoin: 'round' as const,
  paintOrder: 'stroke' as const,
  fontWeight: 700
}

function Arvore({ id, x, y, r }: { id: string; x: number; y: number; r: number }) {
  return <use href={`#${id}-arvore`} transform={`translate(${x} ${y}) scale(${r / 5})`} />
}

function Coqueiro({ id, x, y, r }: { id: string; x: number; y: number; r: number }) {
  return <use href={`#${id}-coqueiro`} transform={`translate(${x} ${y}) scale(${r / 6})`} />
}

function Simbolos({ id }: { id: string }) {
  return (
    <defs>
      <g id={`${id}-arvore`}>
        <circle cx="2.4" cy="2.4" r="5" fill="#000" opacity="0.22" />
        <circle r="5" fill="#3f6b38" />
        <circle cx="-1.6" cy="-0.6" r="3.2" fill="#4c7b41" />
        <circle cx="1.7" cy="-1.3" r="2.6" fill="#55864a" />
        <circle cx="0.4" cy="1.8" r="2.4" fill="#467440" />
        <circle cx="-1.3" cy="-1.9" r="1.3" fill="#72a05c" />
      </g>
      <g id={`${id}-coqueiro`}>
        <g opacity="0.2" fill="#000" transform="translate(3.2 3.2)">
          {[0, 51, 102, 154, 205, 257, 308].map((a) => (
            <path key={a} d="M0 0 Q3.4 -2 6.4 0.6 Q3.2 0.2 0 0Z" transform={`rotate(${a})`} />
          ))}
        </g>
        {[0, 51, 102, 154, 205, 257, 308].map((a, i) => (
          <path
            key={a}
            d="M0 0 Q3.4 -2.6 6.6 0.6 Q3.2 0.6 0 0Z"
            fill={i % 2 ? '#3e6f3a' : '#4f8445'}
            transform={`rotate(${a})`}
          />
        ))}
        <circle r="1.1" fill="#7a6a45" />
      </g>
      <pattern id={`${id}-grama`} width="9" height="9" patternUnits="userSpaceOnUse">
        <circle cx="1.5" cy="2" r="0.45" fill="#5f8244" opacity="0.55" />
        <circle cx="6" cy="1.2" r="0.35" fill="#a5c07c" opacity="0.6" />
        <circle cx="4" cy="6" r="0.5" fill="#678a4a" opacity="0.45" />
        <circle cx="8" cy="7.4" r="0.35" fill="#9ab872" opacity="0.6" />
      </pattern>
      <pattern id={`${id}-areia`} width="11" height="11" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="3" r="0.4" fill="#c4b48f" opacity="0.6" />
        <circle cx="7.5" cy="1.5" r="0.3" fill="#fffaf0" opacity="0.8" />
        <circle cx="5" cy="8" r="0.45" fill="#cbbc99" opacity="0.5" />
        <circle cx="10" cy="6" r="0.3" fill="#b9a983" opacity="0.5" />
      </pattern>
      <radialGradient id={`${id}-luz`}>
        <stop offset="0" stopColor="#fff3c4" stopOpacity="0.75" />
        <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
      </radialGradient>
    </defs>
  )
}

function Carro({
  p,
  u,
  v,
  aoLongo,
  cor
}: {
  p: Projecao
  u: number
  v: number
  aoLongo: boolean
  cor: string
}) {
  // half of the length and half of the width
  const c = 6
  const l = 3.2
  const caixa = (a0: number, a1: number, folga: number) =>
    aoLongo
      ? p.box(u - l + folga, v + a0, u + l - folga, v + a1)
      : p.box(u + a0, v - l + folga, u + a1, v + l - folga)
  const corpo = caixa(-c, c, 0)
  return (
    <g>
      <rect {...corpo} x={corpo.x + 1.2} y={corpo.y + 1.2} rx="2.2" fill="#000" opacity="0.25" />
      <rect {...corpo} rx="2.2" fill={cor} stroke="#00000055" strokeWidth="0.3" />
      <rect {...caixa(1.2, 3.4, 0.8)} rx="0.8" fill="#26333d" />
      <rect {...caixa(-3.8, -2.2, 0.9)} rx="0.6" fill="#26333d" />
    </g>
  )
}

/** A house seen from above: drive, garage by the street and a four-sided roof. */
function Casa({
  p,
  v0,
  v1,
  cores,
  children
}: {
  p: Projecao
  v0: number
  v1: number
  cores: string[]
  children: React.ReactNode
}) {
  const meio = (v0 + v1) / 2
  const [u0, u1, a, b] = [80, 101, v0 + 1.1, v1 - 1.1]
  const face = (pontos: Array<[number, number]>) => pontos.map((ponto) => p.pt(...ponto).join(',')).join(' ')
  const cumeeira: [[number, number], [number, number]] = [
    [u0 + 4, meio],
    [u1 - 4, meio]
  ]
  const sombra = p.box(u0, a, u1, b)
  return (
    <g>
      <R p={p} u0={50} v0={meio - 1.4} u1={72} v1={meio + 1.4} fill={COR.calcada} />
      <rect {...sombra} x={sombra.x + 2.4} y={sombra.y + 2.4} fill="#000" opacity="0.24" />
      <R p={p} u0={70} v0={meio - 2.6} u1={u0} v1={meio + 2.6} fill="#b9bcbd" stroke="#8d9092" strokeWidth="0.3" />
      <polygon points={face([[u0, b], [u1, b], cumeeira[1], cumeeira[0]])} fill={cores[0]} />
      <polygon points={face([[u0, a], [u1, a], cumeeira[1], cumeeira[0]])} fill={cores[1]} />
      <polygon points={face([[u0, a], [u0, b], cumeeira[0]])} fill={cores[2]} />
      <polygon points={face([[u1, a], [u1, b], cumeeira[1]])} fill={cores[2]} />
      <R p={p} u0={u0} v0={a} u1={u1} v1={b} fill="none" stroke="#3b3f43" strokeWidth="0.35" />
      <L p={p} de={cumeeira[0]} ate={cumeeira[1]} stroke="#3b3f43" strokeWidth="0.35" />
      {children}
    </g>
  )
}

export function PlantaHumanizada({
  dados,
  deitado,
  id,
  ...svg
}: { dados: Loteamento; deitado: boolean; id: string } & SVGProps<SVGSVGElement>) {
  const m = medidas(dados)
  const p = projecao(m.comprimento, deitado)
  const acaso = sorteio(7)
  const { muroEsquerdo, calcadaEsquerda, rua, calcadaDireita, lotes, muroDireito, fim } = FAIXAS
  const meioDaRua = (rua + calcadaDireita) / 2
  const L1 = m.fimDosLotes

  const arvore = (u: number, v: number, r: number, chave: string) => {
    const [x, y] = p.pt(u, v)
    return <Arvore key={chave} id={id} x={x} y={y} r={r} />
  }
  const coqueiro = (u: number, v: number, r: number, chave: string) => {
    const [x, y] = p.pt(u, v)
    return <Coqueiro key={chave} id={id} x={x} y={y} r={r} />
  }
  const sombra = (u0: number, v0: number, u1: number, v1: number, d = 2.6) => {
    const b = p.box(u0, v0, u1, v1)
    return <rect {...b} x={b.x + d} y={b.y + d} fill="#000" opacity="0.22" />
  }

  // shrubs on the land around the walls
  const mato = Array.from({ length: Math.round(m.comprimento / 9) }, (_, i) => {
    const esquerda = acaso() < 0.5
    const u = esquerda ? 2 + acaso() * 10 : 136 + acaso() * 11
    const v = 30 + acaso() * (m.comprimento - 34)
    const r = 1.2 + acaso() * 2.2
    return arvore(u, v, r, `mato-${i}`)
  })

  const vagas: number[] = []
  for (let v = m.inicio + 12; v + 9 <= m.guarita - 8; v += 9) vagas.push(v)
  const fimComercio = m.guarita - 10

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${p.largura} ${p.altura}`}
      fontFamily={FONTE}
      {...svg}
    >
      <Simbolos id={id} />

      {/* land around */}
      <R p={p} u0={0} v0={0} u1={LARGURA} v1={m.comprimento} fill={COR.areia} />
      <R p={p} u0={0} v0={0} u1={LARGURA} v1={m.comprimento} fill={`url(#${id}-areia)`} />
      {mato}

      {/* public road */}
      <R p={p} u0={0} v0={0} u1={LARGURA} v1={20} fill={COR.asfalto} />
      <L p={p} de={[0, 10]} ate={[LARGURA, 10]} stroke={COR.faixa} strokeWidth="0.9" strokeDasharray="7 5" />
      <R p={p} u0={0} v0={20} u1={LARGURA} v1={24} fill={COR.calcada} />

      {/* ground inside the walls */}
      <R p={p} u0={muroEsquerdo} v0={24} u1={fim} v1={m.fimDaPraca} fill={COR.grama} />
      <R p={p} u0={muroEsquerdo} v0={24} u1={fim} v1={m.fimDaPraca} fill={`url(#${id}-grama)`} />

      {/* street and sidewalks */}
      <R p={p} u0={calcadaEsquerda} v0={24} u1={rua} v1={L1} fill={COR.calcada} />
      <R p={p} u0={calcadaDireita} v0={24} u1={lotes} v1={L1} fill={COR.calcada} />
      <R p={p} u0={rua} v0={20} u1={calcadaDireita} v1={L1 + 6} fill={COR.asfalto} />
      <L
        p={p}
        de={[meioDaRua, 24]}
        ate={[meioDaRua, L1]}
        stroke={COR.faixa}
        strokeWidth="0.8"
        strokeDasharray="7 5"
      />

      {/* parking */}
      <R p={p} u0={lotes} v0={m.inicio + 4} u1={86} v1={m.guarita - 2} fill={COR.piso} />
      {vagas.map((v, i) => (
        <g key={v}>
          <L p={p} de={[60, v]} ate={[84, v]} stroke="#fff" strokeWidth="0.6" />
          <L p={p} de={[60, v + 9]} ate={[84, v + 9]} stroke="#fff" strokeWidth="0.6" />
          {(i * 3 + 1) % 5 < 3 && (
            <Carro p={p} u={72} v={v + 4.5} aoLongo={false} cor={CARROS[i % CARROS.length]} />
          )}
        </g>
      ))}
      <T p={p} u={55} v={(m.inicio + m.guarita) / 2} sentido="ao_longo" fontSize="4.6" {...contorno}>
        ESTACIONAMENTO
      </T>

      {/* shops, one row */}
      <R p={p} u0={88} v0={m.inicio + 4} u1={lotes + 80} v1={m.guarita - 2} fill={COR.piso} />
      {sombra(96, m.inicio + 8, 122, fimComercio, 4)}
      <R p={p} u0={96} v0={m.inicio + 8} u1={120} v1={fimComercio} fill="#9aa1a6" />
      <path
        d={`M${p.pt(112, m.inicio + 8)} Q${p.pt(134, (m.inicio + fimComercio) / 2)} ${p.pt(112, fimComercio)} Z`}
        fill="#7f878e"
      />
      {vagas
        .filter((_, i) => i % 2 === 0)
        .map((v) => (
          <L key={v} p={p} de={[96, v + 4]} ate={[113, v + 4]} stroke="#6d747a" strokeWidth="0.7" />
        ))}
      {Array.from({ length: Math.floor((fimComercio - m.inicio - 8) / 6) }, (_, i) => (
        <R
          key={i}
          p={p}
          u0={91}
          v0={m.inicio + 8 + i * 6}
          u1={96}
          v1={m.inicio + 14 + i * 6}
          fill={i % 2 ? '#f4f2ec' : COR.marca}
        />
      ))}
      <T p={p} u={108} v={(m.inicio + m.guarita) / 2} sentido="ao_longo" fontSize="5.4" {...contorno}>
        COMÉRCIO
      </T>
      {Array.from({ length: Math.floor((m.guarita - m.inicio - 8) / 14) }, (_, i) =>
        coqueiro(128, m.inicio + 12 + i * 14, 4.6, `frente-${i}`)
      )}

      {/* gatehouse and barrier */}
      <R p={p} u0={lotes} v0={m.guarita} u1={muroDireito} v1={m.guarita + 20} fill={COR.piso} />
      {sombra(54, m.guarita + 2, 76, m.guarita + 18, 3.4)}
      <R p={p} u0={54} v0={m.guarita + 2} u1={76} v1={m.guarita + 18} fill="#5d6368" />
      <R p={p} u0={58} v0={m.guarita + 5} u1={72} v1={m.guarita + 15} fill="#71777c" />
      <C p={p} u={48} v={m.guarita + 10} r="2" fill="#3a3f44" />
      <L p={p} de={[48, m.guarita + 10]} ate={[rua, m.guarita + 10]} stroke="#fff" strokeWidth="2.2" />
      <L
        p={p}
        de={[48, m.guarita + 10]}
        ate={[rua, m.guarita + 10]}
        stroke={COR.marca}
        strokeWidth="2.2"
        strokeDasharray="4 4"
      />
      <T p={p} u={65} v={m.guarita + 10} fontSize="4.6" {...contorno}>
        GUARITA
      </T>
      {[86, 100, 114].map((u) => arvore(u, m.guarita + 10, 5, `guarita-${u}`))}

      {/* deck with barbecue */}
      {sombra(54, m.lazer + 3, 128, m.lazer + 23, 1.6)}
      <R p={p} u0={54} v0={m.lazer + 3} u1={128} v1={m.lazer + 23} fill={COR.madeira} />
      {Array.from({ length: 6 }, (_, i) => (
        <L
          key={i}
          p={p}
          de={[54, m.lazer + 5.8 + i * 3]}
          ate={[128, m.lazer + 5.8 + i * 3]}
          stroke="#8a6a4b"
          strokeWidth="0.45"
        />
      ))}
      {[66, 84].map((u) => (
        <g key={u}>
          <C p={p} u={u + 2} v={m.lazer + 11.5} r="6" fill="#000" opacity="0.2" />
          <C p={p} u={u} v={m.lazer + 13} r="6" fill="#f3f1ea" stroke="#c9c5b8" strokeWidth="0.5" />
          <L p={p} de={[u - 6, m.lazer + 13]} ate={[u + 6, m.lazer + 13]} stroke="#c9c5b8" strokeWidth="0.5" />
          <L p={p} de={[u, m.lazer + 7]} ate={[u, m.lazer + 19]} stroke="#c9c5b8" strokeWidth="0.5" />
          <C p={p} u={u} v={m.lazer + 13} r="0.9" fill="#8d897d" />
        </g>
      ))}
      {sombra(104, m.lazer + 6, 122, m.lazer + 20, 2.4)}
      <R p={p} u0={104} v0={m.lazer + 6} u1={122} v1={m.lazer + 20} fill="#60666b" />
      <R p={p} u0={116} v0={m.lazer + 8} u1={121} v1={m.lazer + 14} fill="#4a3a33" />
      <T p={p} u={97} v={m.lazer + 8} fontSize="4.2" {...contorno}>
        DECK
      </T>

      {/* two sand courts */}
      {[54, 93].map((u) => (
        <g key={u}>
          <R p={p} u0={u} v0={m.lazer + 26} u1={u + 35} v1={m.lazer + 60} fill={COR.quadra} />
          <R p={p} u0={u} v0={m.lazer + 26} u1={u + 35} v1={m.lazer + 60} fill={`url(#${id}-areia)`} />
          <R
            p={p}
            u0={u + 3}
            v0={m.lazer + 29}
            u1={u + 32}
            v1={m.lazer + 57}
            fill="none"
            stroke="#fff"
            strokeWidth="0.9"
          />
          <L
            p={p}
            de={[u + 1, m.lazer + 43]}
            ate={[u + 34, m.lazer + 43]}
            stroke="#4d5257"
            strokeWidth="1.1"
          />
          <C p={p} u={u + 1} v={m.lazer + 43} r="1.2" fill="#33373b" />
          <C p={p} u={u + 34} v={m.lazer + 43} r="1.2" fill="#33373b" />
        </g>
      ))}
      <T p={p} u={91} v={m.lazer + 35} fontSize="4.6" {...contorno}>
        QUADRAS DE AREIA
      </T>

      {/* lots */}
      {m.lotes.map((lote, i) => {
        const meio = (lote.v0 + lote.v1) / 2
        const casa = i % 7 === 2 || i % 11 === 6
        // lit side, shaded side and ends of the roof
        const telhado = [
          ['#f1efe8', '#d3cfc3', '#e2dfd5'],
          ['#a3a9ae', '#7f858b', '#90969c'],
          ['#656a70', '#484d53', '#555a60']
        ][i % 3]
        return (
          <g key={lote.numero}>
            <R
              p={p}
              u0={lotes}
              v0={lote.v0}
              u1={muroDireito}
              v1={lote.v1}
              fill={i % 2 ? COR.gramaClara : 'transparent'}
              fillOpacity="0.7"
              stroke="#f4f6ee"
              strokeWidth="0.55"
            />
            {casa ? (
              <Casa p={p} v0={lote.v0} v1={lote.v1} cores={telhado}>
                {i % 2 === 0 ? (
                  <R
                    p={p}
                    u0={110}
                    v0={lote.v0 + 2}
                    u1={121}
                    v1={lote.v1 - 2}
                    rx="2"
                    fill={COR.agua}
                    stroke="#e9e6dc"
                    strokeWidth="1"
                  />
                ) : (
                  arvore(114, meio, 3.6, `quintal-${i}`)
                )}
                {arvore(125, meio - 1, 2.4, `fundo-${i}`)}
              </Casa>
            ) : (
              i % 4 === 1 && arvore(122 - (i % 3) * 6, meio, 3, `lote-${i}`)
            )}
            <T p={p} u={60} v={meio} fontSize="5.6" {...contorno}>
              {String(lote.numero).padStart(2, '0')}
            </T>
          </g>
        )
      })}

      {/* square with playground */}
      <R p={p} u0={muroEsquerdo} v0={L1 + 6} u1={fim} v1={m.fimDaPraca} fill={COR.gramaEscura} opacity="0.35" />
      <E p={p} u={74} v={L1 + 40} ru={46} rv={27} fill={COR.gramaClara} stroke="#ded7c2" strokeWidth="7" />
      <R p={p} u0={rua + 6} v0={L1 + 2} u1={calcadaDireita - 6} v1={L1 + 16} fill="#ded7c2" />
      <C p={p} u={62} v={L1 + 40} r="17" fill={COR.quadra} stroke="#f4f1e6" strokeWidth="1.2" />
      {/* slide */}
      {sombra(54, L1 + 38, 64, L1 + 48, 2.4)}
      <R p={p} u0={54} v0={L1 + 38} u1={64} v1={L1 + 48} fill={COR.marca} />
      <L p={p} de={[54, L1 + 38]} ate={[64, L1 + 48]} stroke="#5f8a76" strokeWidth="0.8" />
      <L p={p} de={[64, L1 + 38]} ate={[54, L1 + 48]} stroke="#5f8a76" strokeWidth="0.8" />
      <L p={p} de={[59, L1 + 38]} ate={[59, L1 + 28]} stroke="#7aa9b8" strokeWidth="3.4" strokeLinecap="round" />
      {/* swings */}
      <L p={p} de={[68, L1 + 34]} ate={[68, L1 + 50]} stroke="#4d5257" strokeWidth="1" />
      {[37, 42, 47].map((d) => (
        <R key={d} p={p} u0={69} v0={L1 + d - 1.5} u1={73} v1={L1 + d + 1.5} fill="#f4f2ec" />
      ))}
      {/* pergola */}
      {sombra(92, L1 + 28, 112, L1 + 52, 3)}
      <R p={p} u0={92} v0={L1 + 28} u1={112} v1={L1 + 52} fill="#c9ccc8" />
      {Array.from({ length: 7 }, (_, i) => (
        <L
          key={i}
          p={p}
          de={[92, L1 + 31 + i * 3]}
          ate={[112, L1 + 31 + i * 3]}
          stroke="#8f948f"
          strokeWidth="1"
        />
      ))}
      {[
        [74, 16],
        [74, 64],
        [34, 40],
        [116, 30],
        [116, 52]
      ].map(([u, v], i) => (
        <R key={i} p={p} u0={u - 3} v0={L1 + v - 1.2} u1={u + 3} v1={L1 + v + 1.2} rx="0.6" fill="#7c6a55" />
      ))}
      {[
        [88, 20],
        [88, 60],
        [44, 18],
        [44, 62]
      ].map(([u, v], i) => (
        <g key={i}>
          <C p={p} u={u} v={L1 + v} r="4.2" fill="#56804a" />
          {[[-1.8, -1], [1.6, -1.4], [0, 1.7], [2, 1.2], [-2, 1.4]].map(([du, dv], j) => (
            <C key={j} p={p} u={u + du} v={L1 + v + dv} r="0.85" fill={j % 2 ? '#f1efe6' : '#d9c6dd'} />
          ))}
        </g>
      ))}
      {[
        [30, 14, 7],
        [22, 34, 5],
        [28, 58, 6.5],
        [46, 68, 5],
        [118, 16, 6],
        [124, 40, 4.5],
        [120, 63, 7],
        [96, 69, 5],
        [100, 12, 4.5]
      ].map(([u, v, r], i) => arvore(u, L1 + v, r, `praca-${i}`))}
      {[
        [56, 10],
        [78, 70],
        [22, 70],
        [126, 28]
      ].map(([u, v], i) => coqueiro(u, L1 + v, 6, `praca-c-${i}`))}
      <T p={p} u={82} v={L1 + 14} fontSize="5.4" {...contorno}>
        PRAÇA
      </T>

      {/* walls */}
      {[
        [muroEsquerdo, 24, calcadaEsquerda, m.fimDaPraca],
        [muroDireito, 24, fim, m.fimDaPraca],
        [muroEsquerdo, m.fimDaPraca - 2, fim, m.fimDaPraca],
        [calcadaDireita, 24, fim, 26.4],
        [muroEsquerdo, 24, rua, 26.4]
      ].map(([u0, v0, u1, v1], i) => (
        <g key={i}>
          {sombra(u0, v0, u1, v1, 1.4)}
          <R p={p} u0={u0} v0={v0} u1={u1} v1={v1} fill={COR.muro} stroke={COR.muroLinha} strokeWidth="0.3" />
        </g>
      ))}

      {/* trees and lamps along the street */}
      {Array.from({ length: Math.floor((L1 - 30) / 34) }, (_, i) => {
        const v = 42 + i * 34
        return (
          <g key={i}>
            <C p={p} u={21} v={v} r="7" fill={`url(#${id}-luz)`} />
            <C p={p} u={21} v={v} r="1.4" fill="#fdf6dc" stroke="#55595e" strokeWidth="0.5" />
          </g>
        )
      })}
      {Array.from({ length: Math.floor((m.comprimento - 70) / 24) }, (_, i) =>
        coqueiro(11, 42 + i * 24 + (i % 2) * 3, 4.2, `fora-${i}`)
      )}

      <T p={p} u={meioDaRua - 5.5} v={(m.primeiroLote + L1) / 2} sentido="ao_longo" fontSize="5" {...contorno}>
        RUA PRINCIPAL
      </T>
      <T p={p} u={98} v={5} sentido="atravessado" fontSize="4.8" {...contorno}>
        {dados.entrada ? dados.entrada.toUpperCase() : 'ENTRADA'}
      </T>
    </svg>
  )
}

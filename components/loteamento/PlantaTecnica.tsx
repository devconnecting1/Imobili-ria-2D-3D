import type { SVGProps } from 'react'
import { areaDoLote, formatar, type Loteamento } from '@/lib/loteamento/linear'
import {
  numerosDoCartaz,
  plantaDoCartaz,
  quadroDoCartaz,
  type Area,
  type PlantaCartaz,
  type Ponto
} from '@/lib/loteamento/cartaz'

const TRACO = '#202020'
const CLARO = '#8a8a8a'
const FONTE = 'Inter, Arial, Helvetica, sans-serif'

const caixa = ({ x0, x1, z0, z1 }: Area) => ({ x: x0, y: z0, width: x1 - x0, height: z1 - z0 })
const caminho = (pontos: Ponto[]) => `M${pontos.map((p) => p.join(' ')).join('L')}Z`
const serie = (de: number, ate: number, passo: number) =>
  Array.from({ length: Math.max(0, Math.floor((ate - de) / passo) + 1) }, (_, i) => de + i * passo)

/** A tree or palm seen from above, as surveyors draw them */
function Planta({ x, z, r, palmeira }: { x: number; z: number; r: number; palmeira?: boolean }) {
  return (
    <g>
      {palmeira ? (
        serie(0, 6, 1).map((i) => {
          const a = (i / 7) * Math.PI * 2
          return (
            <path
              key={i}
              d={`M${x} ${z}q${Math.cos(a + 0.5) * r * 0.6} ${Math.sin(a + 0.5) * r * 0.6} ${Math.cos(a) * r} ${Math.sin(a) * r}`}
            />
          )
        })
      ) : (
        <>
          <circle cx={x} cy={z} r={r} />
          <circle cx={x} cy={z} r={r * 0.15} />
        </>
      )}
    </g>
  )
}

/** A parked car seen from above, its length across the land */
function Carro({ x, z }: { x: number; z: number }) {
  return (
    <g>
      <rect x={x - 4} y={z - 1.8} width={8} height={3.6} rx={1.3} />
      <rect x={x - 1.9} y={z - 1.45} width={3.6} height={2.9} rx={0.5} />
      <path d={`M${x - 2.9} ${z - 1.4}v2.8M${x + 3} ${z - 1.4}v2.8`} />
    </g>
  )
}

function Praca({ planta }: { planta: PlantaCartaz }) {
  const { praca, volta, torres, quiosque, balanco, pergoladoDaPraca: pergolado } = planta
  const c = volta.z
  return (
    <g>
      <ellipse cx={volta.x} cy={c} rx={volta.rx} ry={volta.rz} />
      <ellipse cx={volta.x} cy={c} rx={volta.rx - 2.2} ry={volta.rz - 2} />
      {/* playground: two towers with their slides */}
      {torres.map(([x, z]) => (
        <g key={x}>
          <rect x={x - 1.8} y={z - 1.8} width={3.6} height={3.6} />
          <path d={`M${x - 1.8} ${z - 1.8}l3.6 3.6M${x + 1.8} ${z - 1.8}l-3.6 3.6`} />
          <path d={`M${x - 0.6} ${z - 1.8}l-0.4 -2.8h2l-0.4 2.8`} />
        </g>
      ))}
      {/* swings */}
      <path d={`M${balanco.x0} ${balanco.z1}H${balanco.x1}`} />
      {serie(balanco.x0 + 1.2, balanco.x1 - 1, 1.8).map((x) => (
        <rect key={x} x={x - 0.5} y={balanco.z0 + 0.4} width={1} height={0.6} />
      ))}
      {/* kiosk */}
      <rect {...caixa(quiosque)} />
      <path
        d={`M${quiosque.x0} ${quiosque.z0}L${quiosque.x1} ${quiosque.z1}M${quiosque.x1} ${quiosque.z0}L${quiosque.x0} ${quiosque.z1}`}
      />
      {/* pergola */}
      <rect {...caixa(pergolado)} />
      {serie(pergolado.x0 + 1, pergolado.x1 - 0.5, 1.2).map((x) => (
        <path key={x} d={`M${x} ${pergolado.z0}V${pergolado.z1}`} />
      ))}
      {[
        [2.4, praca.z0 + 2],
        [5, praca.z0 + 4],
        [2.4, praca.z1 - 2.4],
        [15, praca.z1 - 1.8],
        [21, praca.z1 - 1.6],
        [34, praca.z1 - 1.6],
        [47.4, praca.z1 - 2],
        [47.6, praca.z0 + 2],
        [43, praca.z0 + 1.8],
        [15.4, praca.z0 + 1.8]
      ].map(([x, z]) => (
        <Planta key={`${x}-${z}`} x={x} z={z} r={1.5} />
      ))}
    </g>
  )
}

/**
 * The development as a line drawing, the way it comes from the surveyor, laid
 * out like the sheet: upright, or lying down where it only illustrates a card.
 */
export function PlantaTecnica({
  dados,
  deitado,
  id,
  ...svg
}: { dados: Loteamento; deitado: boolean; id: string } & SVGProps<SVGSVGElement>) {
  const planta = plantaDoCartaz(dados)
  const quadro = quadroDoCartaz(planta)
  const { area: folha, escala } = quadro
  const { perto, comprimento, largura, rua, faixaLotes, lotes, praca, comercio, guarita, canteiro, gramado, canteiroDaGuarita, deck, pergolado, churrasqueira, mesa, palmeira } =
    planta

  // text is placed point by point, so that it never comes out mirrored
  const ponto = deitado ? (x: number, z: number): Ponto => [z - perto, x] : quadro.ponto
  const porMetro = deitado ? 1 : escala
  const matriz = deitado
    ? `matrix(0 1 1 0 ${-perto} 0)`
    : `matrix(${escala} 0 0 ${-escala} ${-folha.x0 * escala} ${folha.z1 * escala})`
  const grosso = deitado ? 0.35 : 0.16
  const fino = grosso * 0.6

  const faixaDoLote = (lotes[0].z1 - lotes[0].z0) * porMetro
  const corpo = deitado ? Math.min(2.6, faixaDoLote * 1.1) : 24
  const comArea = !deitado && faixaDoLote >= 20
  const areaDeCadaLote = `${formatar(areaDoLote(dados))} m²`

  const muro = (x0: number, z0: number, x1: number, z1: number) => (
    <rect {...caixa({ x0, x1, z0, z1 })} fill={`url(#${id}-muro)`} />
  )

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={
        deitado
          ? `0 -1 ${comprimento - perto + 1} ${largura + 2}`
          : `0 0 ${quadro.largura} ${quadro.altura}`
      }
      fontFamily={FONTE}
      {...svg}
    >
      <defs>
        <pattern id={`${id}-muro`} width="1.2" height="1.2" patternUnits="userSpaceOnUse">
          <path d="M0 1.2L1.2 0" stroke={CLARO} strokeWidth="0.12" />
        </pattern>
        <pattern id={`${id}-telhado`} width="1.4" height="1.4" patternUnits="userSpaceOnUse">
          <path d="M0 0.7h1.4" stroke={CLARO} strokeWidth="0.1" />
        </pattern>
      </defs>
      <rect x={0} y={deitado ? -1 : 0} width="100%" height="100%" fill="#ffffff" />

      <g transform={matriz} fill="none" stroke={TRACO} strokeWidth={grosso}>
        {/* public road */}
        <path d={`M${folha.x0} ${planta.estrada.z0}H${folha.x1}`} />
        <path d={`M${folha.x0} ${planta.estrada.z1}H${rua.x0}M${rua.x1} ${planta.estrada.z1}H${folha.x1}`} />
        <path
          d={`M${folha.x0} ${(planta.estrada.z0 + planta.estrada.z1) / 2}H${folha.x1}`}
          strokeDasharray="3 2"
          strokeWidth={fino}
        />

        {/* walls: along the road and around the land, narrower at the front */}
        {muro(folha.x0, -0.6, rua.x0, 0)}
        {muro(rua.x1, -0.6, folha.x1, 0)}
        {muro(-0.3, 0, 0.3, comprimento)}
        {muro(planta.frenteEstreita, 0, planta.frenteEstreita + 0.7, planta.alargamento)}
        {muro(planta.frenteEstreita, planta.alargamento, largura + 0.4, planta.alargamento + 0.7)}
        {muro(largura - 0.3, planta.alargamento + 0.7, largura + 0.4, comprimento)}
        {muro(0.3, comprimento - 0.7, largura - 0.3, comprimento)}

        {/* street */}
        <path d={`M${rua.x0} ${planta.estrada.z1}V${praca.z0}M${rua.x1} ${planta.estrada.z1}V${praca.z0}`} />
        <path
          d={`M${(rua.x0 + rua.x1) / 2} ${planta.estrada.z1}V${praca.z0 - 1}`}
          strokeDasharray="2.4 1.8"
          strokeWidth={fino}
        />
        <g strokeWidth={fino}>
          {serie(6, praca.z0 - 4, 12).map((z) => (
            <g key={z}>
              <circle cx={1.3} cy={z} r={0.5} />
              <circle cx={rua.x1 + 1} cy={z + 6} r={0.5} />
            </g>
          ))}
        </g>

        {/* parking */}
        <g strokeWidth={fino}>
          {planta.vagas.map((vaga) => (
            <g key={vaga.z0}>
              <rect {...caixa(vaga)} />
              <Carro x={(vaga.x0 + vaga.x1) / 2} z={(vaga.z0 + vaga.z1) / 2} />
            </g>
          ))}
          {serie(canteiro.z0 + 2.4, canteiro.z1 - 1, 5).map((z) => (
            <Planta key={z} x={(canteiro.x0 + canteiro.x1) / 2} z={z} r={1.2} palmeira />
          ))}
        </g>

        {/* shops under their curved roof */}
        <rect {...caixa(comercio)} />
        <path d={caminho(planta.telhado)} fill={`url(#${id}-telhado)`} />
        <g strokeWidth={fino}>
          {serie(1, 5, 1).map((i) => (
            <path key={i} d={`M${comercio.x0} ${comercio.z0 + (i * (comercio.z1 - comercio.z0)) / 6}h5.6`} />
          ))}
          <path d={`M31.4 ${comercio.z0}v-0.9h5v0.9M33.9 ${comercio.z0}v-0.9`} />
        </g>

        {/* lawn and gatehouse */}
        <g strokeWidth={fino}>
          {serie(gramado.x0 + 2, gramado.x1 - 1, 3.4).map((x) => (
            <Planta key={x} x={x} z={(gramado.z0 + gramado.z1) / 2 + (x % 2) - 0.5} r={0.7} />
          ))}
          <ellipse
            cx={(canteiroDaGuarita.x0 + canteiroDaGuarita.x1) / 2}
            cy={(canteiroDaGuarita.z0 + canteiroDaGuarita.z1) / 2}
            rx={(canteiroDaGuarita.x1 - canteiroDaGuarita.x0) / 2}
            ry={(canteiroDaGuarita.z1 - canteiroDaGuarita.z0) / 2}
          />
          {serie(canteiroDaGuarita.x0 + 1.6, canteiroDaGuarita.x1 - 1.4, 1.6).map((x) => (
            <Planta key={x} x={x} z={(canteiroDaGuarita.z0 + canteiroDaGuarita.z1) / 2} r={0.65} />
          ))}
          <rect {...caixa(planta.passagem)} />
        </g>
        <rect {...caixa(guarita)} fill="#ffffff" />
        <path
          d={caminho([
            [guarita.x0 - 0.8, guarita.z1 + 1],
            [guarita.x1 + 1, guarita.z1 - 0.6],
            [guarita.x1 + 1, guarita.z0 + 0.6],
            [guarita.x0 - 0.8, guarita.z0 + 1.6]
          ])}
          fill={`url(#${id}-telhado)`}
        />
        <path d={`M1.4 ${planta.cancela}H${guarita.x0}`} strokeDasharray="1.4 0.7" strokeWidth={grosso * 2} />
        <circle cx={1.4} cy={planta.cancela} r={0.7} />

        {/* deck, barbecue and the two sand courts */}
        <g strokeWidth={fino}>
          {serie(deck.x0 + 1, deck.x1 - 1, 1.1).map((x) => (
            <path key={x} d={`M${x} ${deck.z0}V${deck.z1}`} stroke="#c4c4c4" />
          ))}
          <rect {...caixa(pergolado)} fill="#ffffff" />
          {serie(pergolado.x0 + 1, pergolado.x1 - 0.5, 1.2).map((x) => (
            <path key={x} d={`M${x} ${pergolado.z0}V${pergolado.z1}`} />
          ))}
          <rect {...caixa(churrasqueira)} fill="#ffffff" />
          <path
            d={`M${churrasqueira.x0} ${churrasqueira.z0}L${churrasqueira.x1} ${churrasqueira.z1}M${churrasqueira.x1} ${churrasqueira.z0}L${churrasqueira.x0} ${churrasqueira.z1}`}
          />
          <circle cx={mesa[0]} cy={mesa[1]} r={1.5} fill="#ffffff" />
          {[0, 1, 2, 3].map((i) => (
            <circle
              key={i}
              cx={mesa[0] + Math.cos((i * Math.PI) / 2) * 2.3}
              cy={mesa[1] + Math.sin((i * Math.PI) / 2) * 2.3}
              r={0.6}
            />
          ))}
          <Planta x={palmeira[0]} z={palmeira[1]} r={1.5} palmeira />
          {serie(deck.z0 + 1.4, lotes[0].z0 - 2, 4).map((z) => (
            <g key={z}>
              <Planta x={faixaLotes.x0 + 1.2} z={z} r={1.05} palmeira />
              <Planta x={faixaLotes.x1 - 1.3} z={z} r={1.1} palmeira />
            </g>
          ))}
        </g>
        <rect {...caixa(deck)} />
        {planta.quadras.map((q) => {
          const meio = (q.z0 + q.z1) / 2
          return (
            <g key={q.x0}>
              <rect {...caixa(q)} />
              <rect x={q.x0 + 1.2} y={q.z0 + 1.2} width={q.x1 - q.x0 - 2.4} height={q.z1 - q.z0 - 2.4} strokeWidth={fino} />
              <path d={`M${q.x0 + 0.5} ${meio}H${q.x1 - 0.5}`} strokeWidth={grosso * 2} />
              <circle cx={q.x0 + 0.5} cy={meio} r={0.45} fill={TRACO} />
              <circle cx={q.x1 - 0.5} cy={meio} r={0.45} fill={TRACO} />
            </g>
          )
        })}

        {/* lots */}
        {lotes.map((lote) => (
          <rect key={lote.numero} {...caixa({ ...faixaLotes, z0: lote.z0, z1: lote.z1 })} strokeWidth={fino} />
        ))}
        <rect {...caixa({ ...faixaLotes, z0: lotes[0].z0, z1: lotes[lotes.length - 1].z1 })} />

        <g strokeWidth={fino}>
          <Praca planta={planta} />
        </g>
      </g>

      <g fill={TRACO} textAnchor="middle">
        {numerosDoCartaz(planta, porMetro, corpo).map(({ numero, x, z }) => {
          const [px, py] = ponto(x, z)
          return (
            <text key={numero} x={px} y={py} dominantBaseline="central" fontSize={corpo} fontWeight={700}>
              {String(numero).padStart(2, '0')}
            </text>
          )
        })}
        {comArea &&
          lotes.map((lote) => {
            const [px, py] = ponto(faixaLotes.x1 - 7, (lote.z0 + lote.z1) / 2)
            return (
              <text key={lote.numero} x={px} y={py} dominantBaseline="central" fontSize={17} fill="#4a4a4a">
                {areaDeCadaLote}
              </text>
            )
          })}
      </g>
    </svg>
  )
}

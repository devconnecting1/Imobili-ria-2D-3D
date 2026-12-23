/** Names written over the humanized plan, after the 3D drew it */
import type { Loteamento } from '@/lib/loteamento/linear'
import { formatar, areaDoLote } from '@/lib/loteamento/linear'
import type { Planta3D } from '@/lib/loteamento/metros'
import { MARGEM_DA_PLANTA, type LinhaDaPlanta } from '@blueprint3d/three/loteamento/planta'

export interface NomesDasAreas {
  estacionamento: string
  comercio: string
  guarita: string
  deck: string
  quadras: string
  praca: string
}

const FONTE = 'system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif'

export function rotular(
  linhas: LinhaDaPlanta[],
  planta: Planta3D,
  dados: Loteamento,
  nomes: NomesDasAreas
) {
  const atravessado = planta.largura + MARGEM_DA_PLANTA * 2
  const meioDosLotes = (planta.faixaLotes.x0 + planta.faixaLotes.x1) / 2
  const meio = (t: { z0: number; z1: number }) => (t.z0 + t.z1) / 2
  const nomear: [string, number, number][] = [
    [dados.entrada, planta.largura / 2, planta.estrada],
    // just below the gatehouse
    [nomes.guarita, planta.faixaLotes.x0 + 7, planta.guarita + 0.5],
    // behind the deck, away from the gatehouse and from the courts' name
    [nomes.deck, Math.min(planta.faixaLotes.x1 - 1.5, planta.faixaLotes.x0 + 21), (planta.deck.z0 + planta.deck.z1) / 2],
    [nomes.quadras, planta.faixaLotes.x1 - 3, (planta.lazer.z0 + planta.lazer.z1) / 2],
    [nomes.praca, planta.largura / 2, planta.praca.z1 - 3]
  ]
  if (planta.lojas) {
    nomear.push(
      // along the back, so the fronts and awnings stay in sight
      [nomes.comercio, planta.lojas.x1 - 1.4, meio(planta.comercio)],
      [nomes.estacionamento, planta.faixaLotes.x0 + 3, meio(planta.comercio)]
    )
  }
  const area = `${formatar(areaDoLote(dados), 0)} m²`

  for (const { z0, z1, canvas } of linhas) {
    const ctx = canvas.getContext('2d')
    if (!ctx) continue
    const porMetro = canvas.width / (z1 - z0)
    const ponto = (u: number, z: number) =>
      [(z - z0) * porMetro, ((u + MARGEM_DA_PLANTA) / atravessado) * canvas.height] as const
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const corpoDaArea = Math.round(Math.min(porMetro * 1.9, canvas.height / 18))
    for (const lote of planta.lotes) {
      if (lote.casa !== null || lote.z0 < z0 - 0.01 || lote.z1 > z1 + 0.01) continue
      const [x, y] = ponto(planta.faixaLotes.x0 + Math.min(17, dados.profundidade * 0.55), meio(lote))
      ctx.font = `600 ${corpoDaArea}px ${FONTE}`
      ctx.fillStyle = '#2f3b25'
      ctx.fillText(area, x, y, dados.frente * porMetro * 0.9)
    }

    const corpo = Math.round(Math.max(14, Math.min(porMetro * 2.2, canvas.height / 15)))
    ctx.font = `700 ${corpo}px ${FONTE}`
    for (const [nome, u, z] of nomear) {
      if (!nome || z < z0 || z >= z1) continue
      const [x, y] = ponto(u, z)
      const largo = ctx.measureText(nome.toUpperCase()).width + corpo
      const dentro = Math.min(canvas.width - largo / 2 - 4, Math.max(largo / 2 + 4, x))
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
      ctx.fillRect(dentro - largo / 2, y - corpo * 0.75, largo, corpo * 1.5)
      ctx.fillStyle = '#15372e'
      ctx.fillText(nome.toUpperCase(), dentro, y + 1)
    }
  }
}

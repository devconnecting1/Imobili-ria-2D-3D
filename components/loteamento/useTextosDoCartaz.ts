'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { formatar, type Loteamento } from '@/lib/loteamento/linear'
import { escalaDaFolha, plantaEmEscala } from '@/lib/loteamento/escala'
import type { TextosEmEscala } from './folhaEmEscala'
import { areaDosLotes, areaEmTexto, type TextosDoCartaz } from './cartaz'

const metros = (valor: number) => valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/** What is written on each sheet, in the language of the page */
export function useTextosDoCartaz(dados: Loteamento | null) {
  const t = useTranslations('Loteamento.sheet')
  return useMemo(() => {
    if (!dados) return { linhas: null, humanizada: null, escalaLinhas: null, escalaHumanizada: null }
    const { mil, valor } = areaEmTexto(dados.area)
    const comuns = {
      area: dados.area > 0 ? t(mil ? 'areaThousands' : 'area', { value: valor }) : '',
      pracaAoFim: t('squareAtEnd'),
      praca: [t('square'), t('playground'), t('sandCourts'), t('gathering')],
      rua: t('street'),
      ateGuarita: t('toGate', { meters: metros(dados.ateGuarita) }),
      estacionamento: t('parking'),
      lotes: [
        t('lots', { front: metros(dados.frente), depth: metros(dados.profundidade) }),
        t('lotArea', { area: areaDosLotes(dados) })
      ],
      quadras: t('courts'),
      deck: t('deck'),
      guarita: [t('gate'), t('gateControl')],
      comercio: t('shops'),
      nota: t('note'),
      lotePadrao: {
        titulo: t('standardLot'),
        frente: t('meters', { meters: metros(dados.frente) }),
        lado: t('meters', { meters: metros(dados.profundidade) }),
        palavraFrente: t('front'),
        palavraFundo: t('back'),
        area: t('squareMeters', { area: areaDosLotes(dados) })
      }
    }
    const linhas: TextosDoCartaz = { ...comuns, tipo: t('linePlan') }
    const humanizada: TextosDoCartaz = { ...comuns, tipo: t('humanizedPlan') }

    // the measures to scale: those the project gives are plain, the estimated ones carry an asterisk
    const planta = plantaEmEscala(dados)
    const escala = formatar(escalaDaFolha(planta), 0)
    const inteiro = (valor: number) => formatar(valor, 0)
    const lado = { front: metros(dados.frente), depth: metros(dados.profundidade) }
    const emEscala = {
      ...comuns,
      resumo: t('summary', { count: dados.lotes, ...lado, meters: metros(dados.ateGuarita) }),
      terreno: t('land', {
        length: inteiro(planta.comprimento),
        width: metros(planta.largura),
        front: metros(planta.frente)
      }),
      lotesEmLinha: t('lotsRun', {
        count: dados.lotes,
        front: metros(dados.frente),
        total: metros(dados.lotes * dados.frente)
      }),
      guaritaCurta: t('meters', { meters: metros(dados.ateGuarita) }),
      larguraTotal: t('estimate', { meters: metros(planta.largura) }),
      larguraDaFrente: t('estimate', { meters: metros(planta.frente) }),
      cadaLote: t('eachLot', { ...lado, area: areaDosLotes(dados) }),
      estimado: t('estimated'),
      escala: t('scale', { scale: escala }),
      nota: t('scaledNote', { scale: escala })
    }
    const escalaLinhas: TextosEmEscala = { ...emEscala, tipo: t('linePlan') }
    const escalaHumanizada: TextosEmEscala = { ...emEscala, tipo: t('humanizedPlan') }
    return { linhas, humanizada, escalaLinhas, escalaHumanizada }
  }, [dados, t])
}

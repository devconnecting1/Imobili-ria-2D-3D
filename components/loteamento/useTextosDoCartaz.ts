'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import type { Loteamento } from '@/lib/loteamento/linear'
import { areaDosLotes, areaEmTexto, type TextosDoCartaz } from './cartaz'

const metros = (valor: number) => valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/** What is written on each sheet, in the language of the page */
export function useTextosDoCartaz(dados: Loteamento | null) {
  const t = useTranslations('Loteamento.sheet')
  return useMemo(() => {
    if (!dados) return { linhas: null, humanizada: null }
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
      nota: t('note')
    }
    const linhas: TextosDoCartaz = { ...comuns, tipo: t('linePlan') }
    const humanizada: TextosDoCartaz = { ...comuns, tipo: t('humanizedPlan') }
    return { linhas, humanizada }
  }, [dados, t])
}

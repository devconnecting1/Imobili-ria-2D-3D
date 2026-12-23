'use client'

import { useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { escreverLoteamento, type Loteamento } from '@/lib/loteamento/linear'

type Campo = keyof Loteamento

const TEXTOS: Campo[] = ['nome', 'local', 'entrada']
const NUMEROS: { campo: Campo; min: number; max: number; step: number }[] = [
  { campo: 'lotes', min: 1, max: 100, step: 1 },
  { campo: 'frente', min: 4, max: 100, step: 0.5 },
  { campo: 'profundidade', min: 8, max: 200, step: 0.5 },
  { campo: 'ateGuarita', min: 10, max: 2000, step: 1 },
  { campo: 'area', min: 0, max: 10_000_000, step: 1 }
]

/** The address changes without a new entry in the history; the page follows it */
function irPara(hash: string) {
  window.history.replaceState(null, '', hash || window.location.pathname)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

function Formulario({ dados, fechar }: { dados: Loteamento; fechar: () => void }) {
  const t = useTranslations('Loteamento')
  const [valores, setValores] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(dados).map(([campo, valor]) => [campo, String(valor)]))
  )

  function aplicar(evento: FormEvent) {
    evento.preventDefault()
    irPara(
      escreverLoteamento({
        nome: valores.nome.trim(),
        local: valores.local.trim(),
        entrada: valores.entrada.trim(),
        lotes: Number(valores.lotes),
        frente: Number(valores.frente),
        profundidade: Number(valores.profundidade),
        ateGuarita: Number(valores.ateGuarita),
        area: Number(valores.area)
      })
    )
    fechar()
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast.success(t('copied'))
    } catch {
      toast.error(t('copyError'))
    }
  }

  const campo = (nome: Campo, extra: React.ComponentProps<'input'>) => (
    <label key={nome} className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
      {t(`fields.${nome}`)}
      <Input
        name={nome}
        value={valores[nome]}
        onChange={(evento) => setValores({ ...valores, [nome]: evento.target.value })}
        className="text-foreground"
        {...extra}
      />
    </label>
  )

  return (
    <form onSubmit={aplicar} className="flex flex-col gap-3">
      {TEXTOS.map((nome) => campo(nome, { maxLength: 60, required: nome === 'nome' }))}
      <div className="grid grid-cols-2 gap-3">
        {NUMEROS.map(({ campo: nome, ...limites }) =>
          campo(nome, { type: 'number', inputMode: 'decimal', required: true, ...limites })
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={copiar}>
            {t('copy')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              irPara('')
              fechar()
            }}
          >
            {t('example')}
          </Button>
        </div>
        <Button type="submit" size="sm">
          {t('apply')}
        </Button>
      </div>
    </form>
  )
}

/** Name, lots and measures of the development: the reusable part of the template */
export function EditorLoteamento({
  dados,
  aberto,
  mudar
}: {
  dados: Loteamento
  aberto: boolean
  mudar: (aberto: boolean) => void
}) {
  const t = useTranslations('Loteamento')
  return (
    <Dialog open={aberto} onOpenChange={mudar}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle>{t('editTitle')}</DialogTitle>
        <DialogDescription>{t('editHint')}</DialogDescription>
        <Formulario dados={dados} fechar={() => mudar(false)} />
      </DialogContent>
    </Dialog>
  )
}

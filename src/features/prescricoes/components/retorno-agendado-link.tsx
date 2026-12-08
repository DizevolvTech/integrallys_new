'use client'

import { CalendarCheck } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { RetornoAgendadoDetalhe } from '@/features/retornos/hooks/use-retornos'

/** Retorno marcado do paciente: o ligado a ESSA prescrição; senão o primeiro da lista (mais recente). */
export function escolherRetornoAgendado(
  itens: RetornoAgendadoDetalhe[] | undefined,
  pacienteId: string,
  prescricaoId?: string | null,
): RetornoAgendadoDetalhe | null {
  const doPaciente = (itens ?? []).filter((item) => item.pacienteId === pacienteId)
  return (
    doPaciente.find((item) => prescricaoId && item.prescricaoId === prescricaoId) ??
    doPaciente[0] ??
    null
  )
}

export function dataBr(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return a && m && d ? `${d}/${m}/${a}` : iso
}

const DIAS = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
]
function diaDaSemana(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return a && m && d ? DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()] : ''
}

/**
 * Selo "Retorno agendado" (#2563): o retorno já está marcado na Agenda. Clicar mostra a data e o horário, sem abrir
 * novo agendamento; "Ver na Agenda" abre a Agenda nesse dia.
 */
export function RetornoAgendadoLink({
  retorno,
  onAbrir,
}: {
  retorno: RetornoAgendadoDetalhe
  onAbrir: (rota: string) => void
}) {
  const [aberto, setAberto] = useState(false)
  const quando = `${dataBr(retorno.data)}${retorno.horario ? ` às ${retorno.horario}` : ''}`
  return (
    <>
      <button
        type="button"
        title={`Retorno agendado para ${quando}`}
        aria-label={`Retorno agendado para ${quando}`}
        onClick={() => setAberto(true)}
        className="w-fit cursor-pointer rounded-full transition-opacity hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <span
          data-testid="etiqueta-retorno-agendado"
          className="inline-flex w-fit items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1 text-xs font-medium text-sky-800 dark:border-sky-900/40 dark:bg-sky-900/20 dark:text-sky-200"
        >
          <CalendarCheck className="h-3.5 w-3.5" aria-hidden />
          Retorno agendado
        </span>
      </button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-w-sm rounded-integrallys-lg bg-app-card p-6 dark:bg-app-card-dark">
          <DialogHeader>
            <DialogTitle>Retorno agendado</DialogTitle>
            <DialogDescription className="text-sm">
              O retorno desta paciente já está marcado na Agenda.
            </DialogDescription>
          </DialogHeader>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-app-text-muted">Data</dt>
              <dd className="text-right text-app-text-primary dark:text-white">
                {dataBr(retorno.data)} ({diaDaSemana(retorno.data)})
              </dd>
            </div>
            {retorno.horario && (
              <div className="flex justify-between gap-3">
                <dt className="text-app-text-muted">Horário</dt>
                <dd className="text-app-text-primary dark:text-white">{retorno.horario}</dd>
              </div>
            )}
            {retorno.profissional && (
              <div className="flex justify-between gap-3">
                <dt className="text-app-text-muted">Especialista</dt>
                <dd className="text-right text-app-text-primary dark:text-white">
                  {retorno.profissional}
                </dd>
              </div>
            )}
          </dl>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={() => setAberto(false)}>
              Fechar
            </Button>
            <Button
              type="button"
              onClick={() => {
                setAberto(false)
                onAbrir(`/agenda?data=${retorno.data.slice(0, 10)}`)
              }}
            >
              Ver na Agenda
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

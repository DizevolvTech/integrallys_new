'use client'

import { BellRing } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatarDataBr, formatarHora, lerDadosChamado, mensagemPadraoChamado } from '@/lib/chamado-especialista'
import type { NotificationItem } from './hooks/use-notificacoes'

interface ChamadoDialogProps {
  notificacao: NotificationItem | null
  onOpenChange: (open: boolean) => void
  onVerAgenda: (href: string) => void
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  if (!valor) return null
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 text-sm">
      <dt className="text-app-text-secondary dark:text-app-text-muted">{rotulo}</dt>
      <dd className="font-medium text-app-text-primary dark:text-white">{valor}</dd>
    </div>
  )
}

/** #2194/#3173 — conteúdo do chamado da Agenda ao abrir a notificação no sininho. */
export function ChamadoDialog({ notificacao, onOpenChange, onVerAgenda }: ChamadoDialogProps) {
  const dados = lerDadosChamado(notificacao?.dados)
  const hrefAgenda = dados?.data ? `/agenda?data=${dados.data}` : '/agenda'

  return (
    <Dialog open={notificacao !== null} onOpenChange={onOpenChange}>
      <DialogContent className="bg-app-card dark:bg-app-card-dark">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-normal">
            <BellRing className="h-5 w-5 text-rose-600" />
            {dados?.chamadoPor ? `Chamado de ${dados.chamadoPor}` : 'Chamado'}
          </DialogTitle>
          <DialogDescription>{notificacao?.date}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 p-6 pt-0">
          <div className="rounded-integrallys border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rose-700 dark:text-rose-200">Mensagem</p>
            <p className="mt-2 whitespace-pre-line text-base text-app-text-primary dark:text-white">
              {dados?.mensagem || mensagemPadraoChamado(dados?.chamadoPor)}
            </p>
          </div>
          {dados ? (
            <dl className="space-y-2">
              <Linha rotulo="Paciente" valor={dados.paciente} />
              <Linha rotulo="Horário" valor={[formatarHora(dados.horario), formatarDataBr(dados.data)].filter(Boolean).join(' • ')} />
              <Linha rotulo="Procedimento" valor={dados.procedimento ?? ''} />
              <Linha rotulo="Chamado por" valor={dados.chamadoPor} />
            </dl>
          ) : (
            <p className="whitespace-pre-line text-sm text-app-text-secondary">{notificacao?.description}</p>
          )}
        </div>

        <DialogFooter className="gap-3 p-6 pt-0 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="h-11 w-full rounded-integrallys px-6 sm:w-auto">
            Fechar
          </Button>
          <Button
            onClick={() => onVerAgenda(hrefAgenda)}
            className="h-11 w-full rounded-integrallys bg-app-primary px-6 font-normal text-white hover:bg-app-primary-hover sm:w-auto"
          >
            Ver na agenda
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

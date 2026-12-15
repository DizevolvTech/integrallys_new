'use client'

import { History } from 'lucide-react'
import { useAtendimento } from '@/contexts/atendimento-context'
import { hojeIsoClinica } from '@/lib/fuso-clinica'
import { diasDesde, ultimoTratamento } from '../ultimo-tratamento'

/**
 * Último tratamento no alto da etapa Prescrição (#3156): os produtos e a forma de uso da consulta anterior mais
 * recente, para o especialista montar a prescrição de hoje sem voltar à Anamnese.
 */
export function UltimoTratamentoCard() {
  const { historicoAtendimentos } = useAtendimento()
  const hoje = hojeIsoClinica().split('-').reverse().join('/')
  const ultimo = ultimoTratamento(historicoAtendimentos, hoje)
  const dias = ultimo ? diasDesde(ultimo.date, hoje) : null

  return (
    <section
      aria-label="Último tratamento"
      data-testid="ultimo-tratamento"
      className="min-w-0 space-y-3 rounded-integrallys-lg border border-app-border bg-app-bg-secondary/50 p-4 sm:p-5 dark:border-app-border-dark dark:bg-app-card-dark/50"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="flex items-center gap-2 font-normal text-app-text-primary dark:text-white">
          <History className="h-4 w-4 shrink-0" aria-hidden />
          Último tratamento
        </h3>
        {ultimo && (
          <p className="text-sm text-app-text-muted">
            {ultimo.date}
            {dias != null && ` · há ${dias} ${dias === 1 ? 'dia' : 'dias'}`}
            {ultimo.doctor && ` · ${ultimo.doctor}`}
          </p>
        )}
      </div>
      {!ultimo ? (
        <p className="text-sm text-app-text-muted">Nenhum tratamento anterior com produtos para este paciente.</p>
      ) : (
        <ul className="space-y-2">
          {ultimo.prescricoes.map((item, idx) => (
            <li
              key={`${item.produto}-${idx}`}
              className="min-w-0 rounded-integrallys border border-app-border bg-app-card p-3 dark:border-app-border-dark dark:bg-app-card-dark"
            >
              <p className="break-words font-normal text-app-text-primary dark:text-white">
                {item.quantidade > 1 ? `${item.quantidade}× ${item.produto}` : item.produto}
              </p>
              <p className="mt-1 text-sm text-app-text-secondary dark:text-white/70">
                <span className="font-medium">Forma de uso:</span>
                <span className="block whitespace-pre-line break-words">{item.posologia || 'Não informada nesta consulta'}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

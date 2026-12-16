'use client'

import { type ResumoPessoa, rotuloPerfilTarefa, totaisDoResumo } from '@/features/tarefas/monitoramento'

interface ResumoEquipeProps {
  resumo: ResumoPessoa[]
  pessoaAtiva: string
  onEscolherPessoa: (id: string) => void
}

/** #3172 — feitas e não feitas de cada pessoa da equipe no período escolhido; clicar na pessoa filtra a lista. */
export function ResumoEquipe({ resumo, pessoaAtiva, onEscolherPessoa }: ResumoEquipeProps) {
  const totais = totaisDoResumo(resumo)
  return (
    <div
      data-testid="resumo-equipe"
      className="overflow-hidden rounded-[18px] border border-app-border/70 bg-white shadow-sm dark:border-app-border-dark/70 dark:bg-app-bg-dark/20"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-app-border/70 px-5 py-3 text-sm dark:border-app-border-dark/70">
        <span className="text-app-text-primary dark:text-white">Equipe no período</span>
        <span className="text-app-text-secondary dark:text-white/70" data-testid="resumo-equipe-totais">
          Feitas {totais.feitas} · Não feitas {totais.naoFeitas}
          {totais.atrasadas > 0 ? ` · Atrasadas ${totais.atrasadas}` : ''}
        </span>
      </div>
      {resumo.length === 0 ? (
        <p className="px-5 py-4 text-sm text-app-text-secondary dark:text-white/60">Ninguém tem tarefa neste período.</p>
      ) : (
        <ul className="max-h-56 overflow-y-auto">
          {resumo.map((pessoa) => {
            const ativa = pessoaAtiva === pessoa.id
            return (
              <li key={pessoa.id || 'sem-responsavel'} className="border-b border-app-border/50 last:border-b-0 dark:border-app-border-dark/50">
                <button
                  type="button"
                  onClick={() => onEscolherPessoa(ativa ? 'todos' : pessoa.id)}
                  aria-pressed={ativa}
                  className={`flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2.5 text-left text-sm transition-colors hover:bg-app-bg-secondary dark:hover:bg-app-hover ${ativa ? 'bg-app-primary/10' : ''}`}
                >
                  <span className="min-w-0">
                    <span className="text-app-text-primary dark:text-white">{pessoa.nome}</span>
                    <span className="ml-2 text-xs text-app-text-muted">{rotuloPerfilTarefa(pessoa.perfil)}</span>
                  </span>
                  <span className="flex items-center gap-3 text-xs">
                    <span className="text-emerald-700 dark:text-emerald-300">Feitas {pessoa.feitas}</span>
                    <span className="text-amber-700 dark:text-amber-300">Não feitas {pessoa.naoFeitas}</span>
                    {pessoa.atrasadas > 0 && (
                      <span className="text-[var(--app-danger-text)] dark:text-red-300">Atrasadas {pessoa.atrasadas}</span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// #3172 — monitoramento das tarefas da equipe na janela Tarefas da Agenda (administrador e gestor):
// filtro por perfil, pessoa e situação, e a contagem de feitas e não feitas de cada pessoa.

import type { TarefaItem } from '@/hooks/use-tarefas'

export type SituacaoTarefa = 'nao_feitas' | 'pendentes' | 'fazendo' | 'feitas' | 'canceladas' | 'todas'

export const SITUACOES_TAREFA: Array<{ valor: SituacaoTarefa; rotulo: string }> = [
  { valor: 'nao_feitas', rotulo: 'Não feitas' },
  { valor: 'pendentes', rotulo: 'Pendentes' },
  { valor: 'fazendo', rotulo: 'Fazendo' },
  { valor: 'feitas', rotulo: 'Feitas' },
  { valor: 'canceladas', rotulo: 'Canceladas' },
  { valor: 'todas', rotulo: 'Todas' },
]

const PERFIL_ROTULO: Record<string, string> = {
  recepcao: 'Recepção',
  especialista: 'Especialista',
  gestor: 'Gestor',
  admin: 'Administrador',
  master: 'Master',
}

export function rotuloPerfilTarefa(perfil: string | undefined | null): string {
  const chave = String(perfil ?? '')
  return PERFIL_ROTULO[chave] ?? (chave ? chave[0].toUpperCase() + chave.slice(1) : 'Sem perfil')
}

export function feita(tarefa: Pick<TarefaItem, 'status'>) {
  return tarefa.status === 'Concluída'
}

export function naoFeita(tarefa: Pick<TarefaItem, 'status'>) {
  return tarefa.status !== 'Concluída' && tarefa.status !== 'Cancelada'
}

export function naSituacao(tarefa: Pick<TarefaItem, 'status'>, situacao: SituacaoTarefa) {
  switch (situacao) {
    case 'nao_feitas':
      return naoFeita(tarefa)
    case 'pendentes':
      return tarefa.status === 'Pendente'
    case 'fazendo':
      return tarefa.status === 'Em andamento'
    case 'feitas':
      return feita(tarefa)
    case 'canceladas':
      return tarefa.status === 'Cancelada'
    default:
      return true
  }
}

export interface FiltroEquipe {
  perfil: string // 'todos' ou o perfil
  pessoa: string // 'todos' ou o id do responsável
}

export function daEquipeFiltrada(tarefa: Pick<TarefaItem, 'responsavelId' | 'responsavelPerfil'>, filtro: FiltroEquipe) {
  if (filtro.perfil !== 'todos' && (tarefa.responsavelPerfil ?? '') !== filtro.perfil) return false
  if (filtro.pessoa !== 'todos' && tarefa.responsavelId !== filtro.pessoa) return false
  return true
}

export interface PessoaComTarefas {
  id: string
  nome: string
  perfil: string
}

/** Quem tem tarefa na lista (para o filtro de pessoa), em ordem alfabética; sem responsável vira "Sem responsável". */
export function pessoasDasTarefas(tarefas: TarefaItem[], perfil = 'todos'): PessoaComTarefas[] {
  const porId = new Map<string, PessoaComTarefas>()
  for (const tarefa of tarefas) {
    if (perfil !== 'todos' && (tarefa.responsavelPerfil ?? '') !== perfil) continue
    const id = tarefa.responsavelId || ''
    if (!porId.has(id)) {
      porId.set(id, { id, nome: tarefa.responsavel || 'Sem responsável', perfil: tarefa.responsavelPerfil ?? '' })
    }
  }
  return [...porId.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

export function perfisDasTarefas(tarefas: TarefaItem[]): string[] {
  const ordem = ['recepcao', 'especialista', 'gestor', 'admin', 'master']
  const perfis = new Set(tarefas.map((t) => t.responsavelPerfil ?? '').filter(Boolean))
  return [...perfis].sort((a, b) => {
    const ia = ordem.indexOf(a) === -1 ? ordem.length : ordem.indexOf(a)
    const ib = ordem.indexOf(b) === -1 ? ordem.length : ordem.indexOf(b)
    return ia - ib || a.localeCompare(b)
  })
}

export interface ResumoPessoa extends PessoaComTarefas {
  feitas: number
  naoFeitas: number
  atrasadas: number
}

/**
 * Feitas e não feitas de cada pessoa nas tarefas já filtradas por período, perfil e pessoa
 * (a situação não entra, senão a conta das feitas sumiria ao olhar só as não feitas).
 * Atrasada = não feita com data antes de hoje. Canceladas não contam.
 * Quem tem mais não feitas aparece primeiro, para a cobrança.
 */
export function resumoPorPessoa(tarefas: TarefaItem[], hojeKey: string): ResumoPessoa[] {
  const porId = new Map<string, ResumoPessoa>()
  for (const tarefa of tarefas) {
    if (tarefa.status === 'Cancelada') continue
    const id = tarefa.responsavelId || ''
    const atual = porId.get(id) ?? {
      id,
      nome: tarefa.responsavel || 'Sem responsável',
      perfil: tarefa.responsavelPerfil ?? '',
      feitas: 0,
      naoFeitas: 0,
      atrasadas: 0,
    }
    if (feita(tarefa)) atual.feitas += 1
    else {
      atual.naoFeitas += 1
      if (tarefa.data && tarefa.data < hojeKey) atual.atrasadas += 1
    }
    porId.set(id, atual)
  }
  return [...porId.values()].sort(
    (a, b) => b.naoFeitas - a.naoFeitas || b.atrasadas - a.atrasadas || a.nome.localeCompare(b.nome, 'pt-BR'),
  )
}

export function totaisDoResumo(resumo: ResumoPessoa[]) {
  return resumo.reduce(
    (acc, item) => ({
      feitas: acc.feitas + item.feitas,
      naoFeitas: acc.naoFeitas + item.naoFeitas,
      atrasadas: acc.atrasadas + item.atrasadas,
    }),
    { feitas: 0, naoFeitas: 0, atrasadas: 0 },
  )
}

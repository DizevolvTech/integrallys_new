import { describe, expect, it } from 'vitest'
import type { TarefaItem } from '@/hooks/use-tarefas'
import {
  daEquipeFiltrada,
  naSituacao,
  perfisDasTarefas,
  pessoasDasTarefas,
  resumoPorPessoa,
  totaisDoResumo,
} from './monitoramento'

function t(id: string, responsavelId: string, responsavel: string, perfil: string, status: string, data = '2026-12-15'): TarefaItem {
  return {
    id,
    titulo: id,
    descricao: '',
    responsavel,
    responsavelId,
    responsavelPerfil: perfil,
    status,
    recorrencia: 'nenhuma',
    diasSemana: [],
    alerta: false,
    prioridade: 'Média',
    categoria: '',
    motivoCancelamento: '',
    vencimentoEm: '',
    data,
    horario: '',
    subtarefas: [],
  }
}

const tarefas = [
  t('1', 'r1', 'Recepção Demo', 'recepcao', 'Pendente', '2026-12-10'),
  t('2', 'r1', 'Recepção Demo', 'recepcao', 'Concluída'),
  t('3', 'e1', 'Dra. Maria', 'especialista', 'Em andamento'),
  t('4', 'e1', 'Dra. Maria', 'especialista', 'Concluída'),
  t('5', 'e1', 'Dra. Maria', 'especialista', 'Concluída'),
  t('6', 'g1', 'Gestor Demo', 'gestor', 'Cancelada'),
]

describe('monitoramento da equipe (#3172)', () => {
  it('situação separa feitas, não feitas, pendentes, fazendo e canceladas', () => {
    expect(tarefas.filter((x) => naSituacao(x, 'nao_feitas')).map((x) => x.id)).toEqual(['1', '3'])
    expect(tarefas.filter((x) => naSituacao(x, 'feitas')).map((x) => x.id)).toEqual(['2', '4', '5'])
    expect(tarefas.filter((x) => naSituacao(x, 'pendentes')).map((x) => x.id)).toEqual(['1'])
    expect(tarefas.filter((x) => naSituacao(x, 'fazendo')).map((x) => x.id)).toEqual(['3'])
    expect(tarefas.filter((x) => naSituacao(x, 'canceladas')).map((x) => x.id)).toEqual(['6'])
    expect(tarefas.filter((x) => naSituacao(x, 'todas'))).toHaveLength(6)
  })

  it('filtra por perfil e por pessoa', () => {
    expect(tarefas.filter((x) => daEquipeFiltrada(x, { perfil: 'recepcao', pessoa: 'todos' })).map((x) => x.id)).toEqual(['1', '2'])
    expect(tarefas.filter((x) => daEquipeFiltrada(x, { perfil: 'todos', pessoa: 'e1' })).map((x) => x.id)).toEqual(['3', '4', '5'])
    expect(tarefas.filter((x) => daEquipeFiltrada(x, { perfil: 'recepcao', pessoa: 'e1' }))).toHaveLength(0)
  })

  it('conta feitas, não feitas e atrasadas por pessoa, sem as canceladas, quem deve mais primeiro', () => {
    const resumo = resumoPorPessoa(tarefas, '2026-12-15')
    expect(resumo.map((p) => [p.nome, p.feitas, p.naoFeitas, p.atrasadas])).toEqual([
      ['Recepção Demo', 1, 1, 1],
      ['Dra. Maria', 2, 1, 0],
    ])
    expect(totaisDoResumo(resumo)).toEqual({ feitas: 3, naoFeitas: 2, atrasadas: 1 })
  })

  it('lista pessoas e perfis que têm tarefas', () => {
    expect(pessoasDasTarefas(tarefas).map((p) => p.nome)).toEqual(['Dra. Maria', 'Gestor Demo', 'Recepção Demo'])
    expect(pessoasDasTarefas(tarefas, 'especialista').map((p) => p.id)).toEqual(['e1'])
    expect(perfisDasTarefas(tarefas)).toEqual(['recepcao', 'especialista', 'gestor'])
  })
})

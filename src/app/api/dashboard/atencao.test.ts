import { describe, expect, it } from 'vitest'
import { aniversariantesDaSemana, contarPrescricoesPendentes } from './atencao'

describe('blocos de atenção do dashboard (#3174/#3175)', () => {
  it('conta prescrições vencidas e no limite como os cards do relatório, no escopo dos profissionais da unidade', () => {
    const rows = [
      { profissional_id: 'a', status: 'Ativa', validade: '2026-12-10' }, // vencida pela validade
      { profissional_id: 'a', status: 'Vencida', validade: '2026-12-20' }, // vencida pelo status
      { profissional_id: 'a', status: 'Convertida', validade: '2026-12-01' }, // convertida não conta
      { profissional_id: 'a', status: 'Ativa', validade: '2026-12-15' }, // vence hoje: no limite
      { profissional_id: 'b', status: 'Pendente', validade: '2026-12-25' }, // no limite
      { profissional_id: 'b', status: 'Ativa', validade: '2026-12-26' }, // fora (11 dias)
      { profissional_id: 'c', status: 'Ativa', validade: '2026-12-01' }, // vencida de outra unidade
      { profissional_id: 'a', status: 'Cancelada', validade: '2026-12-01' },
    ]
    expect(contarPrescricoesPendentes(rows, '2026-12-15')).toEqual({ vencidos: 3, limitePrazo: 2 })
    expect(contarPrescricoesPendentes(rows, '2026-12-15', { profissionalVisivel: (id) => id !== 'c' })).toEqual({ vencidos: 2, limitePrazo: 2 })
  })

  it('aniversariantes de hoje até 6 dias à frente, inclusive na virada do ano', () => {
    const pacientes = [
      { id: '1', nome: 'Ana', data_nascimento: '1990-12-15' },
      { id: '2', nome: 'Bia', data_nascimento: '1985-12-21' },
      { id: '3', nome: 'Caio', data_nascimento: '1985-12-22' },
      { id: '4', nome: 'Duda', data_nascimento: '2000-01-02' },
      { id: '5', nome: 'Edu', data_nascimento: null },
    ]
    expect(
      aniversariantesDaSemana(pacientes, new Date('2026-12-15T12:00:00')).map((p) => p.nome),
    ).toEqual(['Ana', 'Bia'])
    expect(
      aniversariantesDaSemana(pacientes, new Date('2026-12-28T12:00:00')).map((p) => p.nome),
    ).toEqual(['Duda'])
  })
})

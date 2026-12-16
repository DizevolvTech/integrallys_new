import { describe, expect, it } from 'vitest'
import { aniversariantesDaSemana, contarPrescricoesPendentes } from './atencao'

describe('blocos de atenção do dashboard (#3174/#3175)', () => {
  it('conta prescrições vencidas e no limite de 10 dias, no escopo de pacientes visíveis', () => {
    const rows = [
      { paciente_id: 'a', validade: '2026-12-10' }, // vencida
      { paciente_id: 'a', validade: '2026-12-15' }, // vence hoje: no limite
      { paciente_id: 'b', validade: '2026-12-25' }, // no limite
      { paciente_id: 'b', validade: '2026-12-26' }, // fora (11 dias)
      { paciente_id: 'c', validade: '2026-12-01' }, // vencida de outra unidade
      { paciente_id: 'a', validade: null },
    ]
    expect(contarPrescricoesPendentes(rows, '2026-12-15')).toEqual({ vencidos: 2, limitePrazo: 2 })
    expect(
      contarPrescricoesPendentes(rows, '2026-12-15', { pacienteVisivel: (id) => id !== 'c' }),
    ).toEqual({ vencidos: 1, limitePrazo: 2 })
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

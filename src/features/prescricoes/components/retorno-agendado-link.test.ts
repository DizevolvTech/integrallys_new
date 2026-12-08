import { describe, expect, it } from 'vitest'
import { dataBr, escolherRetornoAgendado } from './retorno-agendado-link'

const base = { agendamentoId: 'ag', horario: '09:00', profissional: 'Esp. Adelmo' }

describe('escolherRetornoAgendado (#2563)', () => {
  it('prefere o retorno ligado à prescrição da linha', () => {
    const itens = [
      { ...base, pacienteId: 'p1', prescricaoId: 'outra', data: '2027-02-01' },
      { ...base, pacienteId: 'p1', prescricaoId: 'presc', data: '2027-01-12' },
    ]
    expect(escolherRetornoAgendado(itens, 'p1', 'presc')?.data).toBe('2027-01-12')
  })
  it('sem vínculo, usa o primeiro do paciente; outro paciente não conta', () => {
    const itens = [
      { ...base, pacienteId: 'p2', prescricaoId: null, data: '2027-03-01' },
      { ...base, pacienteId: 'p1', prescricaoId: null, data: '2027-01-12' },
    ]
    expect(escolherRetornoAgendado(itens, 'p1', 'x')?.data).toBe('2027-01-12')
    expect(escolherRetornoAgendado(itens, 'p3', 'x')).toBeNull()
  })
  it('data no formato da tela', () => {
    expect(dataBr('2027-01-12')).toBe('12/01/2027')
  })
})

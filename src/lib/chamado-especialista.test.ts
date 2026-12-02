import { describe, expect, it } from 'vitest'
import {
  descricaoChamado,
  descricaoTarefaChamado,
  lerDadosChamado,
  normalizarMensagemChamado,
  tituloChamado,
  type ChamadoDados,
} from './chamado-especialista'

const base: ChamadoDados = {
  agendamentoId: 'a1',
  paciente: 'Carlos Almeida',
  data: '2026-12-02',
  horario: '14:00:00',
  procedimento: 'Retorno de Bioressonância Quântica',
  mensagem: 'aguardando na sala de espera',
  chamadoPor: 'Recepção Demo',
  especialista: 'DR. ADELMO VIANNA',
}

describe('chamado da recepção (#2194)', () => {
  it('título traz o paciente e a descrição traz a mensagem escrita e o horário', () => {
    expect(tituloChamado(base)).toBe('Chamado da recepção: Carlos Almeida')
    expect(descricaoChamado(base)).toBe(
      'aguardando na sala de espera\n14:00 • 02/12/2026 • Retorno de Bioressonância Quântica',
    )
  })

  it('sem mensagem usa um texto padrão', () => {
    expect(descricaoChamado({ ...base, mensagem: '', procedimento: null })).toBe(
      'A recepção está chamando você.\n14:00 • 02/12/2026',
    )
  })

  it('tarefa guarda mensagem, paciente, horário e quem chamou', () => {
    expect(descricaoTarefaChamado(base)).toBe(
      'aguardando na sala de espera\n\nPaciente: Carlos Almeida\nHorário: 14:00 • 02/12/2026 • Retorno de Bioressonância Quântica\nChamado por: Recepção Demo',
    )
  })

  it('mensagem é aparada e limitada a 500 caracteres', () => {
    expect(normalizarMensagemChamado('  oi  ')).toBe('oi')
    expect(normalizarMensagemChamado('x'.repeat(600))).toHaveLength(500)
    expect(normalizarMensagemChamado(42)).toBe('')
  })

  it('lê os dados gravados na notificação e recusa sem paciente', () => {
    expect(lerDadosChamado(base)).toEqual(base)
    expect(lerDadosChamado({ mensagem: 'x' })).toBeNull()
    expect(lerDadosChamado(null)).toBeNull()
  })
})

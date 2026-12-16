import { describe, expect, it } from 'vitest'
import {
  descricaoChamado,
  descricaoTarefaChamado,
  lerDadosChamado,
  mensagemPadraoChamado,
  ordenarDestinatariosChamado,
  rotuloPerfilChamado,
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
    expect(tituloChamado(base)).toBe('Chamado de Recepção Demo: Carlos Almeida')
    expect(descricaoChamado(base)).toBe(
      'aguardando na sala de espera\n14:00 • 02/12/2026 • Retorno de Bioressonância Quântica',
    )
  })

  it('sem mensagem usa um texto padrão', () => {
    expect(descricaoChamado({ ...base, mensagem: '', procedimento: null })).toBe(
      'Recepção Demo está chamando você.\n14:00 • 02/12/2026',
    )
  })

  it('tarefa guarda mensagem, paciente, horário e quem chamou', () => {
    expect(descricaoTarefaChamado(base)).toBe(
      'aguardando na sala de espera\n\nPaciente: Carlos Almeida\nHorário: 14:00 • 02/12/2026 • Retorno de Bioressonância Quântica\nChamado por: Recepção Demo',
    )
  })

  it('#3173: chamado de qualquer usuário traz o nome de quem chamou', () => {
    const doGestor = { ...base, chamadoPor: 'Gestor Demo', mensagem: '' }
    expect(tituloChamado(doGestor)).toBe('Chamado de Gestor Demo: Carlos Almeida')
    expect(descricaoTarefaChamado(doGestor).startsWith('Gestor Demo está chamando você.')).toBe(true)
    expect(tituloChamado({ ...base, chamadoPor: '' })).toBe('Chamado: Carlos Almeida')
    expect(mensagemPadraoChamado('')).toBe('Você recebeu um chamado da equipe.')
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

  it('#3173: lista de quem chamar traz toda a equipe, especialistas primeiro, sem paciente', () => {
    const lista = ordenarDestinatariosChamado([
      { id: '1', nome: 'Recepção Demo', perfil: 'recepcao' },
      { id: '2', nome: 'Dra. Maria', perfil: 'especialista' },
      { id: '3', nome: 'Admin', perfil: 'admin' },
      { id: '4', nome: 'Paciente X', perfil: 'paciente' },
      { id: '5', nome: 'Dr. João', perfil: 'especialista' },
      { id: '6', nome: 'Gestor Demo', perfil: 'gestor' },
    ])
    expect(lista.map((i) => i.id)).toEqual(['5', '2', '1', '6', '3'])
    expect(rotuloPerfilChamado('admin')).toBe('Administrador')
    expect(rotuloPerfilChamado('recepcao')).toBe('Recepção')
  })
})

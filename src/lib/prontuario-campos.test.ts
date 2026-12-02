import { describe, expect, it } from 'vitest'
import { conteudoComTextos, rotuloStatusProntuario, statusProntuario } from './prontuario-campos'

describe('prontuário: status e textos dos pop-ups', () => {
  it('aceita os status do banco e converte os nomes antigos da tela', () => {
    expect(statusProntuario('Em revisão')).toBe('Em revisão')
    expect(statusProntuario('Em Andamento')).toBe('Aberto')
    expect(statusProntuario('Finalizado')).toBe('Fechado')
    expect(statusProntuario('qualquer')).toBeNull()
  })
  it('grava queixa e diagnóstico sem apagar o resto do atendimento', () => {
    expect(conteudoComTextos({ plano: 'x', diagnose: 'a' }, { queixa: ' dor ', diagnostico: 'b' })).toEqual({ plano: 'x', diagnose: 'b', queixaPrincipal: 'dor' })
    expect(conteudoComTextos({ plano: 'x' }, {})).toBeNull()
  })
  it('mostra os nomes da tela', () => {
    expect(rotuloStatusProntuario('Aberto')).toBe('Em andamento')
    expect(rotuloStatusProntuario('Fechado')).toBe('Finalizado')
    expect(rotuloStatusProntuario('Em revisão')).toBe('Em revisão')
  })
})

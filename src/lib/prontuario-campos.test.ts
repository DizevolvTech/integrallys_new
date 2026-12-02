import { describe, expect, it } from 'vitest'
import { conteudoComTextos, statusProntuario } from './prontuario-campos'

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
})

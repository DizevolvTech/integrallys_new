import { describe, expect, it } from 'vitest'
import { statusExibicaoPrescricao, vendaBloqueadaPorValidade } from './prescricao-status'
import { validadeReativacao } from './prescricao-validade'

describe('prescrição vencida e reativação (#2239/#2241)', () => {
  const hoje = '2026-12-02'
  it('7 dias corridos: feita em 23/11 vale até 30/11 e hoje está vencida, com a venda bloqueada', () => {
    expect(vendaBloqueadaPorValidade('Pendente', '2026-11-30', hoje)).toBe(true)
    expect(statusExibicaoPrescricao('Pendente', '2026-11-30', hoje).rotulo).toBe('Vencida')
    expect(vendaBloqueadaPorValidade('Vencida', '2026-12-20', hoje)).toBe(true)
    expect(vendaBloqueadaPorValidade('Pendente', hoje, hoje)).toBe(false)
    expect(vendaBloqueadaPorValidade('Convertida', '2026-11-01', hoje)).toBe(false)
  })
  it('reativada: vale mais 7 dias, aparece Reativada e vence de novo depois', () => {
    const nova = validadeReativacao(hoje)
    expect(nova).toBe('2026-12-09')
    expect(statusExibicaoPrescricao('Pendente', nova, hoje, '2026-12-02T15:00:00Z')).toEqual({ rotulo: 'Reativada', tom: 'ativa' })
    expect(vendaBloqueadaPorValidade('Pendente', nova, hoje)).toBe(false)
    expect(statusExibicaoPrescricao('Pendente', nova, '2026-12-10', '2026-12-02T15:00:00Z').rotulo).toBe('Vencida')
  })
})

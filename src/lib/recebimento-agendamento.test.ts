import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/app-api', () => ({ getAppSupabase: vi.fn() }))
vi.mock('@/lib/request-auth', () => ({ getScopedUnitId: vi.fn(), isScopedRole: vi.fn() }))

import { formaCaixaLabel } from '@/features/caixa/caixa-format'
import { getScopedUnitId, isScopedRole } from '@/lib/request-auth'
import { hojeClinica, metodoParaFormaCaixa, registrarRecebimentoAgendamento } from './recebimento-agendamento'

describe('recebimento da agenda no caixa', () => {
  it('converte o método da cobrança na forma do caixa', () => {
    expect(metodoParaFormaCaixa('Dinheiro')).toBe('dinheiro')
    expect(metodoParaFormaCaixa('PIX')).toBe('pix')
    expect(metodoParaFormaCaixa('Cartão de Crédito')).toBe('cartao_credito')
    expect(metodoParaFormaCaixa('Cartão de Débito')).toBe('cartao_debito')
    expect(metodoParaFormaCaixa('Transferência')).toBe('transferencia')
  })
  it('só dinheiro conta como dinheiro (o cofre recebe só dinheiro)', () => {
    for (const m of ['PIX', 'Cartão de Crédito', 'Cartão de Débito', 'Transferência']) {
      expect(metodoParaFormaCaixa(m)).not.toBe('dinheiro')
    }
  })
  it('rótulo da forma na tabela do caixa', () => {
    expect(formaCaixaLabel('cartao_credito')).toBe('Crédito')
    expect(formaCaixaLabel('debito')).toBe('Débito')
    expect(formaCaixaLabel('transferencia')).toBe('Transferência')
    expect(formaCaixaLabel(null)).toBe('Dinheiro')
  })
  it('dia do caixa segue o fuso da clínica', () => {
    expect(hojeClinica(new Date('2026-10-27T01:30:00Z'))).toBe('2026-10-26')
  })
})

describe('recebimento da agenda com o caixa fechado (#2554)', () => {
  function supabaseCom(statusCaixa: string | null) {
    const inserts: string[] = []
    const consulta = (tabela: string) => {
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'is', 'order', 'limit']) q[m] = () => q
      q.maybeSingle = async () => ({ data: tabela === 'caixa_sessoes' && statusCaixa ? { id: 's1', status: statusCaixa } : null, error: null })
      q.single = async () => ({ data: { id: 'p1' }, error: null })
      q.insert = (row: unknown) => {
        inserts.push(tabela)
        return { ...q, then: (ok: (v: unknown) => void) => ok({ data: row, error: null }) }
      }
      return q
    }
    return { cliente: { from: consulta } as never, inserts }
  }
  const sessao = { userId: 'u1', role: 'recepcao', user: { name: 'Recepção' } } as never
  const params = {
    agendamentoId: 'a1',
    resolved: { valor: 120, metodo: 'Dinheiro', observacoes: null, contaBancariaId: null } as never,
    descricao: 'Pagamento inicial do agendamento',
    beneficiario: null,
  }

  it('caixa fechado: não grava pagamento, lançamento nem movimento', async () => {
    vi.mocked(isScopedRole).mockReturnValue(true)
    vi.mocked(getScopedUnitId).mockResolvedValue({ unidadeId: 'un1', error: null } as never)
    const { cliente, inserts } = supabaseCom('fechado')
    const r = await registrarRecebimentoAgendamento(cliente, sessao, params)
    expect(r.caixaFechado).toBe(true)
    expect(inserts).toEqual([])
  })
  it('sem caixa aberto hoje também conta como fechado', async () => {
    const { cliente, inserts } = supabaseCom(null)
    expect((await registrarRecebimentoAgendamento(cliente, sessao, params)).caixaFechado).toBe(true)
    expect(inserts).toEqual([])
  })
  it('caixa aberto: o valor entra nas movimentações do caixa', async () => {
    const { cliente, inserts } = supabaseCom('aberto')
    const r = await registrarRecebimentoAgendamento(cliente, sessao, params)
    expect(r).toMatchObject({ caixaFechado: false, caixaRegistrado: true })
    expect(inserts).toEqual(['agendamentos_pagamentos', 'financeiro_lancamentos', 'caixa_movimentos'])
  })
})

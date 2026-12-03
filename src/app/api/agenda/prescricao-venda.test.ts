import { describe, expect, it } from 'vitest'
import { prescricoesParaVenda, veCarrinhoDaAgenda } from './prescricao-venda'

function supabaseFalso(tabelas: Record<string, Array<Record<string, unknown>>>) {
  return {
    from(tabela: string) {
      const filtros: Array<(r: Record<string, unknown>) => boolean> = []
      const q = {
        select: () => q,
        in: (col: string, vals: string[]) => (filtros.push((r) => vals.includes(String(r[col]))), q),
        not: (col: string) => (filtros.push((r) => r[col] != null), q),
        then: (ok: (v: unknown) => unknown) => ok({ data: (tabelas[tabela] ?? []).filter((r) => filtros.every((f) => f(r))), error: null }),
      }
      return q
    },
  } as never
}

describe('prescricoesParaVenda (#2325)', () => {
  it('só a prescrição do atendimento que ainda espera a venda gera carrinho', async () => {
    const supabase = supabaseFalso({
      atendimento_finalizacoes: [
        { agendamento_id: 'ag-aberta', prescricao_id: 'p1' },
        { agendamento_id: 'ag-vendida', prescricao_id: 'p2' },
        { agendamento_id: 'ag-cancelada', prescricao_id: 'p3' },
        { agendamento_id: 'ag-sem-produto', prescricao_id: 'p4' },
        { agendamento_id: 'ag-sem-prescricao', prescricao_id: null },
      ],
      prescricoes: [
        { id: 'p1', numero: 'PRESC-1', status: 'Pendente', valor_total: 89.9 },
        { id: 'p2', numero: 'PRESC-2', status: 'Convertida', valor_total: 50 },
        { id: 'p3', numero: 'PRESC-3', status: 'Cancelado', valor_total: 50 },
        { id: 'p4', numero: 'PRESC-4', status: 'Pendente', valor_total: 0 },
      ],
    })
    const mapa = await prescricoesParaVenda(supabase, ['ag-aberta', 'ag-vendida', 'ag-cancelada', 'ag-sem-produto', 'ag-sem-prescricao', 'ag-outro'])
    expect([...mapa.entries()]).toEqual([['ag-aberta', { id: 'p1', numero: 'PRESC-1' }]])
  })
  it('sem agendamentos não consulta nada', async () => {
    expect((await prescricoesParaVenda(supabaseFalso({}), [])).size).toBe(0)
  })
})

describe('veCarrinhoDaAgenda (#2325)', () => {
  it('recepção e gestão com permissão de prescrição veem; especialista nunca', () => {
    expect(veCarrinhoDaAgenda('recepcao', true)).toBe(true)
    expect(veCarrinhoDaAgenda('gestor', true)).toBe(true)
    expect(veCarrinhoDaAgenda('especialista', true)).toBe(false)
    expect(veCarrinhoDaAgenda('recepcao', false)).toBe(false)
    expect(veCarrinhoDaAgenda(undefined, true)).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import type { HistoricoItem } from '@/contexts/atendimento-context'
import { bloqueioDoPulo, diasDesde, ultimoTratamento } from './ultimo-tratamento'

const consulta = (date: string, produtos: string[]): HistoricoItem =>
  ({
    date,
    doctor: 'Dra. Teste',
    anamneseType: 'reconsulta',
    anamnese: { weight: '', height: '', queixa: '', historicos: [], diagnose: '' },
    evolucao: '',
    prescricoes: produtos.map((produto) => ({ produto, quantidade: 1, posologia: `uso de ${produto}`, valorUnitario: null })),
    documentos: [],
  }) as unknown as HistoricoItem

describe('ultimoTratamento (#3156)', () => {
  it('pega a consulta anterior mais recente com produtos, sem a de hoje', () => {
    const historico = [
      consulta('15/12/2026', ['Hoje']),
      consulta('10/12/2026', []),
      consulta('15/11/2026', ['Vitamina D', 'Magnésio']),
      consulta('16/10/2026', ['Ômega 3']),
    ]
    const r = ultimoTratamento(historico, '15/12/2026')
    expect(r?.date).toBe('15/11/2026')
    expect(r?.prescricoes.map((i) => i.produto)).toEqual(['Vitamina D', 'Magnésio'])
  })

  it('ordena pela data mesmo fora de ordem e devolve null sem produtos anteriores', () => {
    expect(ultimoTratamento([consulta('01/02/2026', ['A']), consulta('03/01/2027', ['B'])], '15/01/2027')?.date).toBe('03/01/2027')
    expect(ultimoTratamento([consulta('15/12/2026', ['Hoje']), consulta('01/12/2026', [])], '15/12/2026')).toBeNull()
  })
})

describe('diasDesde', () => {
  it('conta os dias entre as datas', () => {
    expect(diasDesde('15/11/2026', '15/12/2026')).toBe(30)
    expect(diasDesde('31/12/2026', '01/01/2027')).toBe(1)
    expect(diasDesde('xx', '15/12/2026')).toBeNull()
  })
})

describe('bloqueioDoPulo', () => {
  const semPosologia = [{ nome: 'Vitamina D', posologia: '  ' }]
  const comPosologia = [{ nome: 'Vitamina D', posologia: '3 gotas' }]
  it('voltar é sempre livre', () => {
    expect(bloqueioDoPulo(3, 1, semPosologia)).toBeNull()
    expect(bloqueioDoPulo(5, 2, semPosologia)).toBeNull()
  })
  it('passar da Prescrição para a frente pede a posologia', () => {
    expect(bloqueioDoPulo(3, 4, semPosologia)).toBe('Preencha a posologia de Vitamina D.')
    expect(bloqueioDoPulo(1, 5, semPosologia)).toBe('Preencha a posologia de Vitamina D.')
    expect(bloqueioDoPulo(3, 5, comPosologia)).toBeNull()
    expect(bloqueioDoPulo(1, 3, semPosologia)).toBeNull()
    expect(bloqueioDoPulo(4, 5, semPosologia)).toBeNull()
  })
})

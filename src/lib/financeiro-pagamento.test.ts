import { describe, expect, it } from 'vitest'
import { lerPagamentoDespesa } from './financeiro-pagamento'
import { dataLancamentoDoCorpo, validarNovoLancamento } from './financeiro-lancamento-input'
import { ordenarPagamentos, type ContaItem } from './financeiro-contas'

const ID = '6d468d37-71e1-4733-8931-7b05dd42a8e3'
const FORMA = 'ef39bdc4-7aee-4bb8-bbee-5128b7508474'
const hoje = '2026-12-15'

describe('lerPagamentoDespesa (#3170)', () => {
  it('aceita conta bancária ou caixa', () => {
    const conta = lerPagamentoDespesa({ id: ID, formaPagamentoId: FORMA, pagoCom: ID }, hoje)
    expect(conta).toMatchObject({ ok: true, data: { origem: 'conta', contaBancariaId: ID, dataPagamento: hoje } })
    const caixa = lerPagamentoDespesa({ id: ID, formaPagamentoId: FORMA, pagoCom: 'caixa', dataPagamento: '2026-12-10' }, hoje)
    expect(caixa).toMatchObject({ ok: true, data: { origem: 'caixa', contaBancariaId: null, dataPagamento: '2026-12-10' } })
  })
  it('pede forma e origem e recusa data futura', () => {
    expect(lerPagamentoDespesa({ id: ID, pagoCom: 'caixa' }, hoje)).toMatchObject({ ok: false, code: 'FORMA_REQUIRED' })
    expect(lerPagamentoDespesa({ id: ID, formaPagamentoId: FORMA }, hoje)).toMatchObject({ ok: false, code: 'ORIGEM_REQUIRED' })
    expect(lerPagamentoDespesa({ id: ID, formaPagamentoId: FORMA, pagoCom: 'caixa', dataPagamento: '2026-12-16' }, hoje)).toMatchObject({ ok: false, code: 'DATA_PAGAMENTO_FUTURA' })
    expect(lerPagamentoDespesa({ id: 'x', formaPagamentoId: FORMA, pagoCom: 'caixa' }, hoje)).toMatchObject({ ok: false, code: 'INVALID_DESPESA' })
  })
})

describe('dataLancamentoDoCorpo (Erro 500 do Marcar como pago)', () => {
  it('lê a data no formato da lista', () => {
    expect(dataLancamentoDoCorpo('15/11/2026 10:30')).toBe('2026-11-15T13:30:00.000Z')
    expect(dataLancamentoDoCorpo('15/11/2026')).toBe('2026-11-15T15:00:00.000Z')
    expect(dataLancamentoDoCorpo('2026-11-15')).toBe('2026-11-15T15:00:00.000Z')
    expect(dataLancamentoDoCorpo('2026-11-15T10:00:00.000Z')).toBe('2026-11-15T10:00:00.000Z')
  })
  it('data ilegível não quebra: undefined', () => {
    expect(dataLancamentoDoCorpo('31/02/2026')).toBeUndefined()
    expect(dataLancamentoDoCorpo('abc')).toBeUndefined()
    expect(dataLancamentoDoCorpo('')).toBeUndefined()
  })
})

describe('vencimentos das parcelas editados (#3170)', () => {
  it('usa os vencimentos escolhidos', () => {
    const r = validarNovoLancamento({ valor: 300, numeroParcelas: 3, vencimento: '2027-01-10', vencimentosParcelas: ['2027-01-10', '2027-02-08', '2027-03-10'] }, hoje)
    expect(r.ok && r.data.parcelas.map((p) => [p.numero, p.valor, p.vencimento])).toEqual([
      [1, 100, '2027-01-10'],
      [2, 100, '2027-02-08'],
      [3, 100, '2027-03-10'],
    ])
  })
  it('recusa lista de tamanho errado ou data inválida', () => {
    expect(validarNovoLancamento({ valor: 300, numeroParcelas: 3, vencimentosParcelas: ['2027-01-10'] }, hoje)).toMatchObject({ ok: false, code: 'INVALID_VENCIMENTO_PARCELA' })
    expect(validarNovoLancamento({ valor: 300, numeroParcelas: 2, vencimentosParcelas: ['2027-01-10', '10/02/2027'] }, hoje)).toMatchObject({ ok: false, code: 'INVALID_VENCIMENTO_PARCELA' })
  })
})

describe('ordenarPagamentos (#3170)', () => {
  const item = (id: string, situacao: ContaItem['situacao'], dataReferencia: string) => ({ id, situacao, dataReferencia }) as ContaItem
  it('atrasados primeiro (mais antigo no topo), depois a vencer (mais próximo), depois pagos (mais recente)', () => {
    const lista = [
      item('vencer-2027', 'a_vencer', '2027-07-30'),
      item('pago-velho', 'liquidado', '2026-10-01'),
      item('atrasado-nov', 'atrasado', '2026-11-15'),
      item('vencer-dez', 'a_vencer', '2026-12-20'),
      item('cancelado', 'cancelado', '2026-12-01'),
      item('atrasado-out', 'atrasado', '2026-10-30'),
      item('pago-novo', 'liquidado', '2026-12-10'),
    ]
    expect(ordenarPagamentos(lista).map((i) => i.id)).toEqual([
      'atrasado-out', 'atrasado-nov', 'vencer-dez', 'vencer-2027', 'pago-novo', 'pago-velho', 'cancelado',
    ])
  })
})

describe('Registrar recebimento abre com o valor do lançamento (#3170)', () => {
  it('formata em reais para o campo', async () => {
    const { valorInicial } = await import('@/features/financeiro/modals/registrar-recebimento-modal')
    expect(valorInicial(150)).toBe('150,00')
    expect(valorInicial(1500.5)).toBe('1.500,50')
    expect(valorInicial(undefined)).toBe('')
    expect(valorInicial(0)).toBe('')
  })
})

describe('extrato da conta mostra a data do pagamento sem perder um dia (#3170)', () => {
  it('data sem hora fica como está; com hora segue o fuso da clínica', async () => {
    const { formatDate } = await import('@/features/gestao-bancaria/components/conta-extrato')
    expect(formatDate('2026-12-15')).toBe('15/12/2026')
    expect(formatDate('2026-12-16T01:30:00Z')).toBe('15/12/2026')
    expect(formatDate(null)).toBe('—')
  })
})

import { isIsoDate } from './financeiro-parcelas'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type PagamentoDespesa = {
  id: string
  dataPagamento: string
  formaPagamentoId: string
  origem: 'conta' | 'caixa'
  contaBancariaId: string | null
  observacao: string | null
}

/**
 * Corpo do "Marcar como pago" de uma despesa (#3170): data (até hoje), forma de pagamento e de onde
 * saiu o dinheiro: uma conta bancária ou o caixa da clínica.
 */
export function lerPagamentoDespesa(
  body: unknown,
  hoje: string,
): { ok: true; data: PagamentoDespesa } | { ok: false; error: string; code: string } {
  const b = (body ?? {}) as Record<string, unknown>
  const id = typeof b.id === 'string' && UUID.test(b.id) ? b.id : null
  if (!id) return { ok: false, error: 'Despesa inválida', code: 'INVALID_DESPESA' }
  const dataPagamento = typeof b.dataPagamento === 'string' && b.dataPagamento ? b.dataPagamento : hoje
  if (!isIsoDate(dataPagamento)) return { ok: false, error: 'Data do pagamento inválida', code: 'INVALID_DATA_PAGAMENTO' }
  if (dataPagamento > hoje) return { ok: false, error: 'A data do pagamento não pode ser depois de hoje.', code: 'DATA_PAGAMENTO_FUTURA' }
  const formaPagamentoId = typeof b.formaPagamentoId === 'string' && UUID.test(b.formaPagamentoId) ? b.formaPagamentoId : null
  if (!formaPagamentoId) return { ok: false, error: 'Escolha a forma de pagamento.', code: 'FORMA_REQUIRED' }
  const pagoCom = typeof b.pagoCom === 'string' ? b.pagoCom : ''
  let origem: 'conta' | 'caixa'
  let contaBancariaId: string | null = null
  if (pagoCom === 'caixa') origem = 'caixa'
  else if (UUID.test(pagoCom)) {
    origem = 'conta'
    contaBancariaId = pagoCom
  } else return { ok: false, error: 'Escolha a conta ou o caixa de onde saiu o pagamento.', code: 'ORIGEM_REQUIRED' }
  const observacao = typeof b.observacao === 'string' && b.observacao.trim() ? b.observacao.trim().slice(0, 500) : null
  return { ok: true, data: { id, dataPagamento, formaPagamentoId, origem, contaBancariaId, observacao } }
}

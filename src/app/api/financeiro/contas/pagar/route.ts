import { type NextRequest, NextResponse } from 'next/server'
import { getAppSupabase, serverErrorResponse, supabaseErrorResponse } from '@/lib/app-api'
import { requirePermission } from '@/lib/authz'
import { lerPagamentoDespesa } from '@/lib/financeiro-pagamento'
import { hojeClinica, sessaoCaixaAbertaHoje } from '@/lib/recebimento-agendamento'
import { authErrorResponse, getRequestAuth, getScopedUnitId } from '@/lib/request-auth'

/**
 * POST /api/financeiro/contas/pagar (#3170): "Marcar como pago" de uma despesa.
 * Grava a data, a forma e de onde saiu o dinheiro (conta bancária ou o caixa de hoje). Pago pelo caixa,
 * registra também a saída no caixa do dia (só com o caixa aberto). Só paga o que ainda está em aberto.
 */
export async function POST(request: NextRequest) {
  const session = await getRequestAuth(request)
  if (!session) return authErrorResponse()
  const denied = await requirePermission(session.userId, 'financeiro', 'update')
  if (denied) return denied

  const hoje = hojeClinica()
  const lido = lerPagamentoDespesa(await request.json().catch(() => null), hoje)
  if (!lido.ok) return serverErrorResponse(lido.error, lido.code, 400)
  const pagamento = lido.data

  const supabase = getAppSupabase()
  const scoped = await getScopedUnitId(session)
  if (scoped.error) return supabaseErrorResponse(scoped.error, 'Falha ao validar unidade')

  let buscaConta = supabase
    .from('financeiro_lancamentos')
    .select('id,descricao,valor,tipo,liquidado,cancelado,beneficiario,unidade_id,observacoes')
    .eq('id', pagamento.id)
  if (scoped.unidadeId) buscaConta = buscaConta.eq('unidade_id', scoped.unidadeId)
  const { data: conta, error: contaError } = await buscaConta.maybeSingle()
  if (contaError) return supabaseErrorResponse(contaError, 'Falha ao carregar a despesa')
  if (!conta || conta.tipo !== 'despesa') return serverErrorResponse('Despesa não encontrada', 'DESPESA_NOT_FOUND', 404)
  if (conta.cancelado) return serverErrorResponse('Esta despesa está cancelada.', 'DESPESA_CANCELADA', 409)
  if (conta.liquidado) return serverErrorResponse('Esta despesa já está paga.', 'DESPESA_JA_PAGA', 409)

  const [{ data: forma, error: formaError }, contaBancaria] = await Promise.all([
    supabase.from('formas_pagamento').select('id,nome,tipo').eq('id', pagamento.formaPagamentoId).maybeSingle(),
    pagamento.origem === 'conta'
      ? supabase.from('contas_bancarias').select('id,nome,unidade_id,ativo').eq('id', pagamento.contaBancariaId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  if (formaError) return supabaseErrorResponse(formaError, 'Falha ao validar a forma de pagamento')
  if (!forma) return serverErrorResponse('Forma de pagamento inválida', 'FORMA_INVALIDA', 400)
  if (contaBancaria.error) return supabaseErrorResponse(contaBancaria.error, 'Falha ao validar a conta')
  if (
    pagamento.origem === 'conta' &&
    (!contaBancaria.data?.ativo || (conta.unidade_id && contaBancaria.data.unidade_id && contaBancaria.data.unidade_id !== conta.unidade_id))
  ) {
    return serverErrorResponse('Conta bancária inválida', 'CONTA_BANCARIA_INVALIDA', 400)
  }

  // Pago pelo caixa: a saída entra no caixa de hoje, que precisa estar aberto.
  let sessaoCaixa: { unitId: string; sessaoId: string } | null = null
  if (pagamento.origem === 'caixa') {
    const caixa = await sessaoCaixaAbertaHoje(supabase, session)
    if (caixa.error) return supabaseErrorResponse(caixa.error, 'Falha ao verificar o caixa')
    if (!caixa.sessaoId || !caixa.unitId) {
      return serverErrorResponse(
        'O caixa de hoje está fechado. Abra o caixa ou escolha a conta bancária de onde saiu o pagamento.',
        'CAIXA_NOT_OPEN',
        409,
      )
    }
    sessaoCaixa = { unitId: caixa.unitId, sessaoId: caixa.sessaoId }
  }

  const metodo = pagamento.origem === 'caixa' ? `${forma.nome} · Caixa` : `${forma.nome} · ${contaBancaria.data?.nome ?? ''}`
  // A observação do pagamento entra abaixo da que já existia.
  const observacaoPagamento = pagamento.observacao
    ? [conta.observacoes, `Pagamento: ${pagamento.observacao}`].filter(Boolean).join('\n')
    : null
  const { data: atualizadas, error: updateError } = await supabase
    .from('financeiro_lancamentos')
    .update({
      status: 'Pago',
      data_liquidacao: pagamento.dataPagamento,
      forma_pagamento_id: forma.id,
      conta_bancaria_id: pagamento.origem === 'conta' ? pagamento.contaBancariaId : null,
      metodo,
      ...(observacaoPagamento ? { observacoes: observacaoPagamento } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', pagamento.id)
    .eq('liquidado', false)
    .eq('cancelado', false)
    .select('id')
  if (updateError) return supabaseErrorResponse(updateError, 'Falha ao marcar a despesa como paga')
  // Outro clique (ou outra pessoa) pagou no meio: nada mais é gravado.
  if (!atualizadas || atualizadas.length === 0) {
    return serverErrorResponse('Esta despesa já está paga.', 'DESPESA_JA_PAGA', 409)
  }

  if (sessaoCaixa) {
    const { error: caixaError } = await supabase.from('caixa_movimentos').insert({
      unidade_id: sessaoCaixa.unitId,
      usuario_id: session.userId,
      operador_id: session.userId,
      operador_nome: session.user?.name || null,
      sessao_id: sessaoCaixa.sessaoId,
      descricao: `Pagamento de despesa: ${conta.descricao}`,
      tipo: 'saida',
      valor: Number(conta.valor),
      origem: 'manual',
      forma: forma.tipo === 'dinheiro' || forma.tipo === 'pix' || forma.tipo === 'transferencia' ? forma.tipo : 'dinheiro',
      forma_pagamento_id: forma.id,
      vinculo_tipo: conta.beneficiario ? 'fornecedor' : null,
      vinculo_nome: conta.beneficiario ?? null,
      data_movimento: new Date().toISOString(),
    })
    if (caixaError) {
      // Sem a saída no caixa a despesa volta a ficar em aberto (nada pela metade).
      await supabase
        .from('financeiro_lancamentos')
        .update({ status: 'Pendente', data_liquidacao: null, observacoes: conta.observacoes ?? null, updated_at: new Date().toISOString() })
        .eq('id', pagamento.id)
      return supabaseErrorResponse(caixaError, 'Falha ao registrar a saída no caixa')
    }
  }

  return NextResponse.json({ data: { id: pagamento.id, status: 'Pago', dataPagamento: pagamento.dataPagamento, metodo } })
}

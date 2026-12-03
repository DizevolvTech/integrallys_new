import type { getAppSupabase } from '@/lib/app-api'
import { normalizarStatusPrescricao } from '@/lib/prescricao-status'

/** #2325: o carrinho é de quem vende (recepção, gestão). O especialista não converte venda nem vê valores. */
export function veCarrinhoDaAgenda(role: string | null | undefined, podeAtualizarPrescricao: boolean): boolean {
  return podeAtualizarPrescricao && !!role && role !== 'especialista' && role !== 'paciente'
}

export interface PrescricaoParaVenda {
  id: string
  numero: string
}

const LOTE = 150

function emLotes(ids: string[]) {
  const lotes: string[][] = []
  for (let i = 0; i < ids.length; i += LOTE) lotes.push(ids.slice(i, i + LOTE))
  return lotes
}

/**
 * #2325: prescrição que o especialista deixou ao finalizar cada agendamento (atendimento_finalizacoes) e que ainda
 * espera a venda. Convertida, cancelada ou sem valor (atendimento sem produto) não entra: o carrinho da Agenda some.
 */
export async function prescricoesParaVenda(
  supabase: ReturnType<typeof getAppSupabase>,
  agendaIds: string[],
): Promise<Map<string, PrescricaoParaVenda>> {
  const resultado = new Map<string, PrescricaoParaVenda>()
  const ids = agendaIds.filter(Boolean)
  if (ids.length === 0) return resultado

  const finalizacoes = await Promise.all(
    emLotes(ids).map((lote) =>
      supabase
        .from('atendimento_finalizacoes')
        .select('agendamento_id,prescricao_id')
        .in('agendamento_id', lote)
        .not('prescricao_id', 'is', null),
    ),
  )
  const porPrescricao = new Map<string, string>()
  for (const r of finalizacoes) {
    if (r.error) console.error('[agenda] falha ao ler prescrições dos atendimentos', r.error)
    for (const row of (r.data ?? []) as Array<{ agendamento_id: string; prescricao_id: string | null }>) {
      if (row.prescricao_id) porPrescricao.set(String(row.prescricao_id), String(row.agendamento_id))
    }
  }
  if (porPrescricao.size === 0) return resultado

  const prescricoes = await Promise.all(
    emLotes([...porPrescricao.keys()]).map((lote) =>
      supabase.from('prescricoes').select('id,numero,status,valor_total').in('id', lote),
    ),
  )
  for (const r of prescricoes) {
    if (r.error) console.error('[agenda] falha ao ler prescrições', r.error)
    for (const row of (r.data ?? []) as Array<{ id: string; numero: string | null; status: string | null; valor_total: number | null }>) {
      const status = normalizarStatusPrescricao(row.status)
      if (status === 'Convertida' || status === 'Cancelada' || Number(row.valor_total ?? 0) <= 0) continue
      const agendamentoId = porPrescricao.get(String(row.id))
      if (agendamentoId) resultado.set(agendamentoId, { id: String(row.id), numero: String(row.numero ?? '') })
    }
  }
  return resultado
}

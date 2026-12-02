import { type NextRequest, NextResponse } from 'next/server'
import { getAppSupabase, serverErrorResponse, supabaseErrorResponse } from '@/lib/app-api'
import { requirePermission } from '@/lib/authz'
import { hojeIsoClinica } from '@/lib/fuso-clinica'
import { vendaBloqueadaPorValidade } from '@/lib/prescricao-status'
import { validadeReativacao } from '@/lib/prescricao-validade'
import { assertPacienteInUnitScope, authErrorResponse, forbiddenResponse, getRequestAuth } from '@/lib/request-auth'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * #2239 — POST /api/prescricoes/reativar { id }: só o especialista reativa uma prescrição vencida.
 * Validade nova = hoje + 7 dias corridos; registra quando e quem reativou. Vencendo de novo, volta a Vencida.
 */
export async function POST(request: NextRequest) {
  const session = await getRequestAuth(request)
  if (!session) return authErrorResponse()
  if (session.role !== 'especialista') return forbiddenResponse()
  const denied = await requirePermission(session.userId, 'prescricoes', 'update')
  if (denied) return denied

  const body = (await request.json().catch(() => null)) as { id?: unknown } | null
  const id = typeof body?.id === 'string' ? body.id.trim() : ''
  if (!UUID_RE.test(id)) return serverErrorResponse('Prescrição inválida', 'INVALID_PRESCRIPTION', 400)

  const supabase = getAppSupabase()
  const atual = await supabase.from('prescricoes').select('id,paciente_id,status,validade').eq('id', id).maybeSingle()
  if (atual.error) return supabaseErrorResponse(atual.error, 'Falha ao carregar a prescrição')
  if (!atual.data) return serverErrorResponse('Prescrição não encontrada', 'NOT_FOUND', 404)
  const fora = await assertPacienteInUnitScope({ session, pacienteId: String(atual.data.paciente_id) })
  if (fora) return fora

  const hoje = hojeIsoClinica()
  const validadeAtual = atual.data.validade ? String(atual.data.validade).slice(0, 10) : null
  if (!vendaBloqueadaPorValidade(String(atual.data.status ?? ''), validadeAtual, hoje)) {
    return serverErrorResponse('Só prescrição vencida pode ser reativada.', 'NAO_VENCIDA', 409)
  }

  const validade = validadeReativacao(hoje)
  const status = String(atual.data.status ?? '') === 'Vencida' ? 'Pendente' : String(atual.data.status)
  const { error } = await supabase
    .from('prescricoes')
    .update({
      status,
      validade,
      reativada_em: new Date().toISOString(),
      reativada_por: session.userId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
  if (error) return supabaseErrorResponse(error, 'Falha ao reativar a prescrição')
  return NextResponse.json({ data: { id, validade } })
}

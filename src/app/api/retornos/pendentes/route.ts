import { NextResponse, type NextRequest } from 'next/server'
import { getAppSupabase, supabaseErrorResponse } from '@/lib/app-api'
import { requirePermission } from '@/lib/authz'
import { authErrorResponse, getRequestAuth, getScopedUnitId } from '@/lib/request-auth'

/**
 * GET /api/retornos/pendentes — ids dos pacientes com retorno em aberto (tag "Retorno pendente").
 * Com `?detalhe=1`: um item por retorno em aberto (mais recente primeiro) com especialista e procedimento do retorno,
 * para o selo da lista abrir o Novo agendamento já preenchido.
 */
export async function GET(request: NextRequest) {
  const session = await getRequestAuth(request)
  if (!session) return authErrorResponse()
  const denied = await requirePermission(session.userId, 'retornos', 'read')
  if (denied) return denied

  const scoped = await getScopedUnitId(session)
  if (scoped.error) return supabaseErrorResponse(scoped.error, 'Falha ao carregar retornos pendentes')

  const detalhe = request.nextUrl.searchParams.get('detalhe') === '1'
  const colunas = detalhe
    ? ('paciente_id,prescricao_id,retorno_profissional_id,retorno_procedimento_id,data_prevista,created_at' as const)
    : ('paciente_id' as const)
  let query = getAppSupabase().from('retornos_em_aberto').select(colunas).order('created_at', { ascending: false }).limit(2000)
  if (scoped.unidadeId) query = query.eq('unidade_id', scoped.unidadeId)
  const { data, error } = await query
  if (error) return supabaseErrorResponse(error, 'Falha ao carregar retornos pendentes')
  if (detalhe) {
    const linhas = (data ?? []) as unknown as Array<Record<string, string | null>>
    // #2563: retorno já marcado na Agenda (ainda não realizado) — o selo vira "Retorno agendado" com a data.
    let qAgendados = getAppSupabase()
      .from('retornos_agendados')
      .select('paciente_id,prescricao_id,agendamento_id,data_agendamento,horario_inicio,agendamento_profissional_id,created_at')
      .order('created_at', { ascending: false })
      .limit(2000)
    if (scoped.unidadeId) qAgendados = qAgendados.eq('unidade_id', scoped.unidadeId)
    const agendadosRes = await qAgendados
    if (agendadosRes.error) return supabaseErrorResponse(agendadosRes.error, 'Falha ao carregar retornos agendados')
    const agendados = (agendadosRes.data ?? []) as unknown as Array<Record<string, string | null>>
    const profIds = Array.from(new Set(agendados.map((a) => a.agendamento_profissional_id).filter((v): v is string => !!v)))
    const nomes = new Map<string, string>()
    if (profIds.length) {
      const { data: profs } = await getAppSupabase().from('usuarios').select('id,nome').in('id', profIds)
      for (const u of profs ?? []) nomes.set(String(u.id), String(u.nome ?? ''))
    }
    return NextResponse.json({
      agendados: agendados.map((a) => ({
        pacienteId: String(a.paciente_id),
        prescricaoId: a.prescricao_id ?? null,
        agendamentoId: String(a.agendamento_id),
        data: String(a.data_agendamento),
        horario: String(a.horario_inicio ?? '').slice(0, 5),
        profissional: a.agendamento_profissional_id ? (nomes.get(a.agendamento_profissional_id) ?? '') : '',
      })),
      data: linhas.map((r) => ({
        pacienteId: String(r.paciente_id),
        prescricaoId: r.prescricao_id ?? null,
        profissionalId: r.retorno_profissional_id ?? null,
        procedimentoId: r.retorno_procedimento_id ?? null,
        // #2624: data que o especialista definiu (ex.: 90 dias) — o Novo Agendamento do retorno abre nela.
        dataPrevista: r.data_prevista ? String(r.data_prevista).slice(0, 10) : null,
      })),
    })
  }
  return NextResponse.json({ data: Array.from(new Set(((data ?? []) as unknown as Array<{ paciente_id: string }>).map((r) => String(r.paciente_id)))) })
}

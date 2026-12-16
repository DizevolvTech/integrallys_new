import { randomUUID } from 'node:crypto'
import { type NextRequest, NextResponse } from 'next/server'
import { getAppSupabase, serverErrorResponse, supabaseErrorResponse } from '@/lib/app-api'
import { requirePermission } from '@/lib/authz'
import {
  type ChamadoDados,
  ordenarDestinatariosChamado,
  descricaoChamado,
  descricaoTarefaChamado,
  normalizarMensagemChamado,
  tituloChamado,
} from '@/lib/chamado-especialista'
import { authErrorResponse, getRequestAuth, getScopedUnitId } from '@/lib/request-auth'

// #2194 — "Chamar especialista" na Agenda: avisa a pessoa ESCOLHIDA no sininho
// (notificação com paciente, horário e a mensagem) e registra a tarefa dela.
// #3173 — a lista traz toda a equipe ativa (recepção, administrativo, gestor e
// especialistas), não só especialistas; paciente nunca entra.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Quem pode ser chamado: usuários ativos da equipe, da unidade de quem chama (admin/master sem unidade entram sempre). */
export async function GET(request: NextRequest) {
  const session = await getRequestAuth(request)
  if (!session) return authErrorResponse()
  const denied = await requirePermission(session.userId, 'agenda', 'update')
  if (denied) return denied

  const scoped = await getScopedUnitId(session)
  if (scoped.error) return supabaseErrorResponse(scoped.error, 'Falha ao validar unidade')

  let query = getAppSupabase()
    .from('usuarios')
    .select('id,nome,perfil,status,unidade_id')
    .neq('perfil', 'paciente')
    .neq('id', session.userId)
  if (scoped.unidadeId) query = query.or(`unidade_id.eq.${scoped.unidadeId},unidade_id.is.null`)
  const { data, error } = await query
  if (error) return supabaseErrorResponse(error, 'Falha ao carregar a equipe')

  const destinatarios = ordenarDestinatariosChamado(
    (data ?? [])
      .filter((row) => String(row.status ?? 'Ativo') !== 'Inativo')
      .map((row) => ({ id: String(row.id), nome: String(row.nome ?? '').trim(), perfil: String(row.perfil ?? '') })),
  )
  return NextResponse.json({ data: destinatarios })
}

export async function POST(request: NextRequest) {
  const session = await getRequestAuth(request)
  if (!session) return authErrorResponse()
  const denied = await requirePermission(session.userId, 'agenda', 'update')
  if (denied) return denied

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const agendamentoId = typeof body?.agendamentoId === 'string' ? body.agendamentoId.trim() : ''
  const profissionalId = typeof body?.profissionalId === 'string' ? body.profissionalId.trim() : ''
  if (!UUID_RE.test(agendamentoId) || !UUID_RE.test(profissionalId)) {
    return serverErrorResponse('Escolha quem chamar e o agendamento.', 'INVALID_INPUT', 400)
  }
  const mensagem = normalizarMensagemChamado(body?.mensagem)

  const supabase = getAppSupabase()
  const [agendamentoRes, especialistaRes, remetenteRes, scoped] = await Promise.all([
    supabase
      .from('agendamentos')
      .select('id,unidade_id,paciente_id,data_agendamento,horario_inicio,tipo,procedimento_id')
      .eq('id', agendamentoId)
      .maybeSingle(),
    supabase.from('usuarios').select('id,nome,perfil').eq('id', profissionalId).maybeSingle(),
    supabase.from('usuarios').select('nome').eq('id', session.userId).maybeSingle(),
    getScopedUnitId(session),
  ])
  if (agendamentoRes.error) return supabaseErrorResponse(agendamentoRes.error, 'Falha ao carregar o agendamento')
  if (especialistaRes.error) return supabaseErrorResponse(especialistaRes.error, 'Falha ao carregar o usuário')
  if (scoped.error) return supabaseErrorResponse(scoped.error, 'Falha ao validar unidade')

  const agendamento = agendamentoRes.data
  if (!agendamento || (scoped.unidadeId && agendamento.unidade_id && String(agendamento.unidade_id) !== scoped.unidadeId)) {
    return serverErrorResponse('Agendamento não encontrado.', 'NOT_FOUND', 404)
  }
  const especialista = especialistaRes.data
  if (!especialista || especialista.perfil === 'paciente') {
    return serverErrorResponse('Usuário não encontrado.', 'NOT_FOUND', 404)
  }

  const [pacienteRes, procedimentoRes] = await Promise.all([
    agendamento.paciente_id
      ? supabase.from('pacientes').select('nome').eq('id', agendamento.paciente_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    agendamento.procedimento_id
      ? supabase.from('procedimentos').select('nome').eq('id', agendamento.procedimento_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  if (pacienteRes.error) return supabaseErrorResponse(pacienteRes.error, 'Falha ao carregar o paciente')

  const dados: ChamadoDados = {
    agendamentoId,
    paciente: String(pacienteRes.data?.nome ?? '').trim() || 'Paciente',
    data: agendamento.data_agendamento ? String(agendamento.data_agendamento) : null,
    horario: agendamento.horario_inicio ? String(agendamento.horario_inicio) : null,
    procedimento: String(procedimentoRes.data?.nome ?? agendamento.tipo ?? '').trim() || null,
    mensagem,
    chamadoPor: String(remetenteRes.data?.nome ?? '').trim() || 'Equipe',
    especialista: String(especialista.nome ?? ''),
  }

  const chamadoId = randomUUID()
  const { data: notificacao, error: notifError } = await supabase
    .from('notificacoes')
    .insert({
      usuario_id: profissionalId,
      titulo: tituloChamado(dados),
      descricao: descricaoChamado(dados),
      href: '/agenda',
      kind: 'chamado',
      ocorrido_em: new Date().toISOString(),
      source_key: `chamado:${chamadoId}`,
      source_table: 'agendamentos',
      source_id: agendamentoId,
      dados,
    })
    .select('id')
    .single()
  if (notifError) return supabaseErrorResponse(notifError, 'Não foi possível enviar o chamado')

  // A tarefa é o histórico do chamado; se falhar, o aviso já chegou e não é desfeito.
  const { error: tarefaError } = await supabase.from('tarefas').insert({
    titulo: `Chamado - ${dados.paciente}`,
    descricao: descricaoTarefaChamado(dados),
    responsavel_id: profissionalId,
    status: 'Pendente',
    created_by_id: session.userId,
  })
  if (tarefaError) console.error('[agenda/chamar-especialista] falha ao criar tarefa', tarefaError)

  return NextResponse.json({ data: { notificacaoId: String(notificacao.id), especialista: dados.especialista } })
}

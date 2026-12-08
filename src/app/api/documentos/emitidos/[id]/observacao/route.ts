import { type NextRequest, NextResponse } from 'next/server'
import { getAppSupabase, serverErrorResponse, supabaseErrorResponse } from '@/lib/app-api'
import { requirePermission } from '@/lib/authz'
import { aceitaObservacao, normalizarObservacao } from '@/lib/documentos/observacao'
import { authErrorResponse, getRequestAuth, getScopedUnitId } from '@/lib/request-auth'

/**
 * PUT /api/documentos/emitidos/[id]/observacao  { observacao: string }
 * #2623: o especialista anota, na reconsulta, uma observação sobre o documento que emitiu (plano alimentar,
 * encaminhamento, protocolos). Declaração de comparecimento não recebe observação. Especialista só anota os
 * documentos dele (o mesmo filtro do Histórico de Consultas Anteriores). Texto vazio apaga a observação.
 */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getRequestAuth(request)
  if (!session) return authErrorResponse()
  const denied = await requirePermission(session.userId, 'prontuarios', 'update')
  if (denied) return denied

  const scopedUnit = await getScopedUnitId(session)
  const unidadeId = scopedUnit.error ? null : scopedUnit.unidadeId
  if (!unidadeId) return serverErrorResponse('Usuário sem unidade vinculada', 'NO_UNIT', 400)

  const body = (await request.json().catch(() => null)) as { observacao?: unknown } | null
  if (!body || !('observacao' in body))
    return serverErrorResponse('observacao obrigatória', 'VALIDATION_ERROR', 400)
  const observacao = normalizarObservacao(body.observacao)

  const { id } = await params
  const supabase = getAppSupabase()
  const { data: doc, error } = await supabase
    .from('documentos_gerados')
    .select('id,profissional_id,documento_templates(slug,unidade_id)')
    .eq('id', id)
    .maybeSingle()
  if (error) return supabaseErrorResponse(error, 'Falha ao carregar o documento')
  const template = (
    Array.isArray(doc?.documento_templates) ? doc?.documento_templates[0] : doc?.documento_templates
  ) as { slug?: string | null; unidade_id?: string | null } | null | undefined
  if (!doc || !template || String(template.unidade_id) !== unidadeId) {
    return serverErrorResponse('Documento não encontrado', 'NOT_FOUND', 404)
  }
  if (session.role === 'especialista' && String(doc.profissional_id ?? '') !== session.userId) {
    return serverErrorResponse('Documento de outro especialista', 'FORBIDDEN', 403)
  }
  if (!aceitaObservacao(template.slug)) {
    return serverErrorResponse('Este documento é só para visualizar', 'SEM_OBSERVACAO', 422)
  }

  const { data: salvo, error: erroSalvar } = await supabase
    .from('documentos_gerados')
    .update({
      observacao,
      observacao_em: observacao ? new Date().toISOString() : null,
      observacao_por: observacao ? session.userId : null,
    })
    .eq('id', id)
    .select('id,observacao,observacao_em')
    .single()
  if (erroSalvar) return supabaseErrorResponse(erroSalvar, 'Falha ao salvar a observação')
  return NextResponse.json({
    data: { id: salvo.id, observacao: salvo.observacao, observacaoEm: salvo.observacao_em },
  })
}

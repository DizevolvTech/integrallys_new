import type { PostgrestError } from '@supabase/supabase-js'
import { type NextRequest, NextResponse } from 'next/server'
import { getAppSupabase, serverErrorResponse, supabaseErrorResponse } from '@/lib/app-api'
import { requirePermission } from '@/lib/authz'
import { emLotes } from '@/lib/em-lotes'
import { hojeIsoClinica } from '@/lib/fuso-clinica'
import {
  aplicarAjustes,
  type ItemAjustavel,
  type ItemPrescritoBruto,
  inicioJanelaPosologia,
  itensMaisRecentesPorProduto,
  type PedidoAjuste,
  type RegistroAjusteItem,
  type TipoAjusteItem,
  validarAjuste,
} from '@/lib/posologia-ajuste'
import { assertPacienteInUnitScope, authErrorResponse, getRequestAuth } from '@/lib/request-auth'

const STATUS_FORA = ['Cancelada', 'Rascunho']

async function carregarItens(
  pacienteId: string,
): Promise<{ itens: ItemPrescritoBruto[]; erro: PostgrestError | null }> {
  const supabase = getAppSupabase()
  const desde = inicioJanelaPosologia(hojeIsoClinica())
  const prescricoes = await supabase
    .from('prescricoes')
    .select('id,data_prescricao,created_at,status')
    .eq('paciente_id', pacienteId)
    .gte('data_prescricao', desde)
    .limit(200)
  if (prescricoes.error) return { itens: [], erro: prescricoes.error }
  const validas = (prescricoes.data ?? []).filter((p) => !STATUS_FORA.includes(String(p.status)))
  const porId = new Map(validas.map((p) => [String(p.id), p]))
  const resultados = await Promise.all(
    emLotes([...porId.keys()], 150).map((lote) =>
      supabase
        .from('prescricao_itens')
        .select('id,prescricao_id,produto_id,descricao,posologia')
        .in('prescricao_id', lote),
    ),
  )
  const itens: ItemPrescritoBruto[] = []
  for (const r of resultados) {
    if (r.error) return { itens: [], erro: r.error }
    for (const raw of r.data ?? []) {
      const presc = porId.get(String(raw.prescricao_id))
      if (!presc) continue
      itens.push({
        id: String(raw.id),
        prescricaoId: String(raw.prescricao_id),
        produtoId: raw.produto_id ? String(raw.produto_id) : null,
        descricao: String(raw.descricao ?? ''),
        posologia: raw.posologia ? String(raw.posologia) : null,
        dataPrescricao: String(presc.data_prescricao ?? '').slice(0, 10),
        criadoEm: String(presc.created_at ?? ''),
      })
    }
  }
  return { itens, erro: null }
}

interface AjusteSalvo {
  id: string
  data: string
  por: string
  observacoes: string
  itens: Array<{ tipo: TipoAjusteItem; produto: string; produtoAnterior: string | null; posologia: string }>
}

/** Ajustes salvos do paciente: os da janela (para a lista atual) e os 5 últimos (para o histórico). */
async function carregarAjustes(pacienteId: string, desde: string) {
  const supabase = getAppSupabase()
  const cabecalhos = await supabase
    .from('posologia_ajustes')
    .select('id,usuario_id,observacoes,created_at')
    .eq('paciente_id', pacienteId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (cabecalhos.error) return { registros: [], historico: [], erro: cabecalhos.error }
  const linhas = cabecalhos.data ?? []
  const ids = linhas.map((a) => String(a.id))
  const usuarioIds = [...new Set(linhas.slice(0, 5).map((a) => String(a.usuario_id ?? '')).filter(Boolean))]
  const [itensRes, usuariosRes] = await Promise.all([
    ids.length
      ? supabase
          .from('posologia_ajuste_itens')
          .select('ajuste_id,tipo,chave_alvo,produto_id,produto_nome,produto_anterior_nome,posologia,posicao')
          .in('ajuste_id', ids)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null }),
    usuarioIds.length
      ? supabase.from('usuarios').select('id,nome').in('id', usuarioIds)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>>, error: null }),
  ])
  if (itensRes.error) return { registros: [], historico: [], erro: itensRes.error }
  const nomes = new Map((usuariosRes.data ?? []).map((u) => [String(u.id), String(u.nome ?? '')]))
  const porAjuste = new Map<string, Array<Record<string, unknown>>>()
  for (const it of itensRes.data ?? []) {
    const k = String(it.ajuste_id)
    porAjuste.set(k, [...(porAjuste.get(k) ?? []), it])
  }
  const registros: RegistroAjusteItem[] = []
  const historico: AjusteSalvo[] = []
  linhas.forEach((a, indice) => {
    const criadoEm = String(a.created_at ?? '')
    const data = criadoEm ? hojeIsoClinica(new Date(criadoEm)) : ''
    const itens = (porAjuste.get(String(a.id)) ?? []).sort((x, y) => Number(x.posicao) - Number(y.posicao))
    if (data >= desde) {
      for (const it of itens) {
        registros.push({
          tipo: String(it.tipo) as TipoAjusteItem,
          chaveAlvo: it.chave_alvo ? String(it.chave_alvo) : null,
          produtoId: it.produto_id ? String(it.produto_id) : null,
          produto: String(it.produto_nome ?? ''),
          produtoAnterior: it.produto_anterior_nome ? String(it.produto_anterior_nome) : null,
          posologia: String(it.posologia ?? ''),
          data,
          criadoEm,
          posicao: Number(it.posicao ?? 0),
        })
      }
    }
    if (indice < 5) {
      historico.push({
        id: String(a.id),
        data: criadoEm,
        por: nomes.get(String(a.usuario_id ?? '')) ?? '',
        observacoes: String(a.observacoes ?? ''),
        itens: itens.map((it) => ({
          tipo: String(it.tipo) as TipoAjusteItem,
          produto: String(it.produto_nome ?? ''),
          produtoAnterior: it.produto_anterior_nome ? String(it.produto_anterior_nome) : null,
          posologia: String(it.posologia ?? ''),
        })),
      })
    }
  })
  return { registros, historico, erro: null }
}

/** Produtos do Estoque (os que o Estoque mostra) da unidade do paciente, para incluir ou trocar. */
async function carregarProdutos(pacienteId: string) {
  const supabase = getAppSupabase()
  const paciente = await supabase.from('pacientes').select('unidade_id').eq('id', pacienteId).maybeSingle()
  if (paciente.error) return { produtos: [], erro: paciente.error }
  let query = supabase
    .from('produtos_estoque')
    .select('id,nome,categoria')
    .eq('controla_estoque', true)
    .order('nome', { ascending: true })
    .limit(500)
  if (paciente.data?.unidade_id) query = query.eq('unidade_id', paciente.data.unidade_id)
  const { data, error } = await query
  if (error) return { produtos: [], erro: error }
  return {
    produtos: (data ?? []).map((p) => ({ id: String(p.id), nome: String(p.nome), categoria: String(p.categoria ?? '') })),
    erro: null,
  }
}

async function carregarEstado(pacienteId: string) {
  const desde = inicioJanelaPosologia(hojeIsoClinica())
  const [base, ajustes, produtos] = await Promise.all([
    carregarItens(pacienteId),
    carregarAjustes(pacienteId, desde),
    carregarProdutos(pacienteId),
  ])
  const erro = base.erro ?? ajustes.erro ?? produtos.erro
  const itens: ItemAjustavel[] = erro ? [] : aplicarAjustes(itensMaisRecentesPorProduto(base.itens), ajustes.registros)
  return { itens, historico: ajustes.historico, produtos: produtos.produtos, erro }
}

/** GET /api/pacientes/posologia?pacienteId= — lista atual (prescrições dos últimos 30 dias + ajustes), produtos do Estoque e últimos ajustes. */
export async function GET(request: NextRequest) {
  const session = await getRequestAuth(request)
  if (!session) return authErrorResponse()
  const denied = await requirePermission(session.userId, 'prescricoes', 'read')
  if (denied) return denied
  const pacienteId = request.nextUrl.searchParams.get('pacienteId')
  if (!pacienteId) return serverErrorResponse('Paciente não informado', 'INVALID_PATIENT', 400)
  const fora = await assertPacienteInUnitScope({ session, pacienteId })
  if (fora) return fora

  const estado = await carregarEstado(pacienteId)
  if (estado.erro) return supabaseErrorResponse(estado.erro, 'Falha ao carregar os produtos prescritos')
  return NextResponse.json({ data: estado.itens, produtos: estado.produtos, historico: estado.historico })
}

function lista<T>(valor: unknown): T[] {
  return Array.isArray(valor) ? (valor as T[]) : []
}

const texto = (v: unknown) => (typeof v === 'string' ? v : '')

/**
 * PUT /api/pacientes/posologia — { pacienteId, ajustes: [{ chave|itemId, posologia }], substituicoes: [{ chave, produtoId, posologia }],
 * inclusoes: [{ produtoId, posologia }], observacoes }: grava tudo num ajuste só.
 */
export async function PUT(request: NextRequest) {
  const session = await getRequestAuth(request)
  if (!session) return authErrorResponse()
  const denied = await requirePermission(session.userId, 'prescricoes', 'update')
  if (denied) return denied
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const pacienteId = texto(body?.pacienteId)
  if (!pacienteId) return serverErrorResponse('Ajuste inválido', 'INVALID_ADJUSTMENT', 400)
  const fora = await assertPacienteInUnitScope({ session, pacienteId })
  if (fora) return fora

  const estado = await carregarEstado(pacienteId)
  if (estado.erro) return supabaseErrorResponse(estado.erro, 'Falha ao carregar os produtos prescritos')
  const chavePorItemId = new Map(estado.itens.filter((i) => i.itemId).map((i) => [String(i.itemId), i.chave]))

  const pedido: PedidoAjuste = {
    alteracoes: lista<Record<string, unknown>>(body?.ajustes).map((a) => ({
      chave: texto(a.chave) || chavePorItemId.get(texto(a.itemId)) || texto(a.itemId),
      posologia: texto(a.posologia),
    })),
    substituicoes: lista<Record<string, unknown>>(body?.substituicoes).map((s) => ({
      chave: texto(s.chave),
      produtoId: texto(s.produtoId),
      posologia: texto(s.posologia),
    })),
    inclusoes: lista<Record<string, unknown>>(body?.inclusoes).map((i) => ({
      produtoId: texto(i.produtoId),
      posologia: texto(i.posologia),
    })),
    observacoes: texto(body?.observacoes),
  }
  const total = pedido.alteracoes.length + pedido.substituicoes.length + pedido.inclusoes.length
  if (total > 100) return serverErrorResponse('Ajuste inválido', 'INVALID_ADJUSTMENT', 400)

  const produtos = new Map(estado.produtos.map((p) => [p.id, p.nome]))
  const validado = validarAjuste(pedido, estado.itens, produtos)
  if ('erro' in validado) return serverErrorResponse(validado.erro, 'INVALID_ADJUSTMENT', 400)

  const { data, error } = await getAppSupabase().rpc('posologia_ajuste_salvar', {
    p_paciente_id: pacienteId,
    p_usuario_id: session.userId,
    p_observacoes: validado.observacoes,
    p_itens: validado.itens,
  })
  if (error) return supabaseErrorResponse(error, 'Falha ao salvar o ajuste')
  return NextResponse.json({ data: { ajusteId: String(data ?? ''), alterados: validado.itens.length } })
}

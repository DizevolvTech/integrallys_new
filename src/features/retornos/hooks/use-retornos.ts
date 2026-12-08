'use client'

import { useCallback, useEffect, useState } from 'react'
import { useApi } from '@/hooks/use-api'
import type { RetornoItem, RetornosListaMeta } from '@/types/retorno'

export interface RetornosFiltros {
  situacao: string
  q: string
  profissionalId: string
  procedimentoId: string
  de: string
  ate: string
  page: number
  pageSize: number
}

interface RetornosResponse {
  data: RetornoItem[]
  meta: RetornosListaMeta
}

export function buildRetornosQuery(filtros: RetornosFiltros): string {
  const params = new URLSearchParams()
  params.set('page', String(filtros.page))
  params.set('pageSize', String(filtros.pageSize))
  if (filtros.situacao) params.set('situacao', filtros.situacao)
  if (filtros.q.trim().length >= 2) params.set('q', filtros.q.trim())
  if (filtros.profissionalId) params.set('profissionalId', filtros.profissionalId)
  if (filtros.procedimentoId) params.set('procedimentoId', filtros.procedimentoId)
  if (filtros.de) params.set('de', filtros.de)
  if (filtros.ate) params.set('ate', filtros.ate)
  return params.toString()
}

export function useRetornos(filtros: RetornosFiltros) {
  const api = useApi()
  const [data, setData] = useState<RetornoItem[]>([])
  const [meta, setMeta] = useState<RetornosListaMeta | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const query = buildRetornosQuery(filtros)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const response = await api.get<RetornosResponse>(`/api/retornos?${query}`)
      setData(response.data)
      setMeta(response.meta)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar retornos')
    } finally {
      setIsLoading(false)
    }
  }, [api, query])

  useEffect(() => {
    void load()
  }, [load])

  return { data, meta, isLoading, error, reload: load }
}

/** Ids dos pacientes com retorno em aberto (tag "Retorno pendente" persistente). */
export function useRetornoPendentePacientes() {
  const api = useApi()
  const [ids, setIds] = useState<Set<string>>(new Set())

  const reload = useCallback(async () => {
    try {
      const response = await api.get<{ data: string[] }>('/api/retornos/pendentes')
      setIds(new Set(response.data))
    } catch {
      // sem permissão ou offline: a tag simplesmente não aparece
    }
  }, [api])

  useEffect(() => {
    void reload()
  }, [reload])

  return { pacientesComRetornoPendente: ids, reload }
}

export interface RetornoPendenteDetalhe {
  pacienteId: string
  prescricaoId: string | null
  profissionalId: string | null
  procedimentoId: string | null
  /** aaaa-mm-dd: data do retorno definida pelo especialista (#2624). */
  dataPrevista?: string | null
}

/** Retorno já marcado na Agenda e ainda não realizado (#2563): selo "Retorno agendado" com a data. */
export interface RetornoAgendadoDetalhe {
  pacienteId: string
  prescricaoId: string | null
  agendamentoId: string
  /** aaaa-mm-dd */
  data: string
  /** hh:mm */
  horario: string
  profissional: string
}

/** Retornos em aberto com especialista/procedimento do retorno (mais recente primeiro) — selo da lista de Prescrição/Vendas. */
export function useRetornosPendentesDetalhe() {
  const api = useApi()
  const [itens, setItens] = useState<RetornoPendenteDetalhe[]>([])
  const [agendados, setAgendados] = useState<RetornoAgendadoDetalhe[]>([])

  const reload = useCallback(async () => {
    try {
      const response = await api.get<{ data: RetornoPendenteDetalhe[]; agendados?: RetornoAgendadoDetalhe[] }>(
        '/api/retornos/pendentes?detalhe=1',
      )
      setItens(response.data ?? [])
      setAgendados(response.agendados ?? [])
    } catch {
      // sem permissão ou offline: a tag simplesmente não aparece
    }
  }, [api])

  useEffect(() => {
    void reload()
  }, [reload])

  return { retornosPendentes: itens, retornosAgendados: agendados, reload }
}

export async function registrarRetornoMaisTarde(
  post: <T>(url: string, body?: unknown) => Promise<T>,
  params: { pacienteId: string; prescricaoId?: string },
) {
  return post('/api/retornos', { origem: 'prescricao', ...params })
}

export interface RetornosResumo {
  pendentes: number
  agendados: number
  concluidos: number
}

/** Resumo do demonstrativo (Relatórios > Retornos): pendentes, agendados e concluídos com os filtros da tela. */
export function useRetornosResumo(filtros: RetornosFiltros, ativo: boolean) {
  const api = useApi()
  const [resumo, setResumo] = useState<RetornosResumo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const params = new URLSearchParams(buildRetornosQuery(filtros))
  for (const chave of ['page', 'pageSize', 'situacao']) params.delete(chave)
  const query = params.toString()

  useEffect(() => {
    if (!ativo) return
    let atual = true
    setError(null)
    api
      .get<RetornosResumo>(`/api/retornos/resumo?${query}`)
      .then((r) => atual && setResumo(r))
      .catch((err) => atual && setError(err instanceof Error ? err.message : 'Erro ao carregar o resumo'))
    return () => {
      atual = false
    }
  }, [api, query, ativo])

  return { resumo, error }
}

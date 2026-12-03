import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const estado = vi.hoisted(() => ({ role: 'especialista', filtros: [] as string[] }))

vi.mock('@/lib/request-auth', () => ({
  getRequestAuth: async () => ({ userId: 'adelmo', role: estado.role, user: { name: 'Dr' } }),
  getScopedUnitId: async () => ({ unidadeId: null, error: null }),
  authErrorResponse: () => new Response(null, { status: 401 }),
}))
vi.mock('@/lib/authz', () => ({ requirePermission: async () => null }))
vi.mock('@/lib/app-api', async () => {
  const resposta = (message: string, code: string, status: number) => Response.json({ error: message, code }, { status })
  const consulta = (tabela: string) => {
    const api: Record<string, unknown> = {}
    for (const metodo of ['select', 'neq', 'in']) api[metodo] = () => api
    api.eq = (coluna: string, valor: string) => {
      if (coluna === 'profissional_id') estado.filtros.push(`${tabela}:${valor}`)
      return api
    }
    // biome-ignore lint/suspicious/noThenProperty: imita a consulta do Supabase, que é "thenable"
    api.then = (ok: (v: unknown) => unknown) => ok({ data: [], error: null })
    return api
  }
  return {
    getAppSupabase: () => ({ from: consulta }),
    getEntityNameMap: async () => ({ map: {}, error: null }),
    supabaseErrorResponse: (e: { message: string }) => resposta(e.message, 'SUPABASE', 500),
    serverErrorResponse: resposta,
  }
})

import { GET } from './route'

const pedir = () => GET(new NextRequest('http://localhost/api/atendimento/historico?pacienteId=carlos'))

describe('/api/atendimento/historico (#2242)', () => {
  beforeEach(() => {
    estado.filtros.length = 0
  })

  it('especialista vê só as próprias consultas em todas as fontes do histórico', async () => {
    estado.role = 'especialista'
    expect((await pedir()).status).toBe(200)
    expect(estado.filtros.sort()).toEqual(
      ['anamneses', 'documentos_gerados', 'evolucoes', 'prescricoes', 'prontuarios'].map((t) => `${t}:adelmo`),
    )
  })

  it('admin continua vendo o histórico completo', async () => {
    estado.role = 'admin'
    expect((await pedir()).status).toBe(200)
    expect(estado.filtros).toEqual([])
  })
})

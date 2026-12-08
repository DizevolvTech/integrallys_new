import { NextResponse, type NextRequest } from 'next/server'
import { getAppSupabase, serverErrorResponse, supabaseErrorResponse } from '@/lib/app-api'
import { requirePermission } from '@/lib/authz'
import { calcularImc, CAMPOS_BIOIMPEDANCIA, type Bioimpedancia } from '@/lib/bioimpedancia'
import { authErrorResponse, assertPacienteInUnitScope, getRequestAuth } from '@/lib/request-auth'

export interface MedicaoBioimpedancia {
  anamneseId: string
  data: string
  profissional: string | null
  peso: number | null
  altura: number | null
  imc: number | null
  valores: Bioimpedancia
}

type Row = {
  id: string
  data_anamnese: string
  peso: number | string | null
  altura: number | string | null
  imc: number | string | null
  campos_extras: Record<string, unknown> | null
  profissional: { nome?: string | null } | null
}

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null)

/**
 * GET /api/pacientes/bioimpedancia?pacienteId=… (#2555): histórico das medições da balança do paciente (peso, altura,
 * IMC e os números do app), da mais nova para a mais antiga. Mesmo acesso dos exames do paciente.
 */
export async function GET(request: NextRequest) {
  const session = await getRequestAuth(request)
  if (!session) return authErrorResponse()
  const pacienteId = new URL(request.url).searchParams.get('pacienteId') ?? ''
  if (!pacienteId) return serverErrorResponse('pacienteId obrigatório', 'PACIENTE_REQUIRED', 400)
  const denied = await requirePermission(session.userId, 'pacientes', 'read')
  if (denied) return denied
  const fora = await assertPacienteInUnitScope({ session, pacienteId })
  if (fora) return fora

  const { data, error } = await getAppSupabase()
    .from('anamneses')
    .select('id,data_anamnese,peso,altura,imc,campos_extras,profissional:usuarios!anamneses_profissional_id_fkey(nome)')
    .eq('paciente_id', pacienteId)
    .order('data_anamnese', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) return supabaseErrorResponse(error, 'Falha ao carregar a bioimpedância do paciente')

  const medicoes: MedicaoBioimpedancia[] = []
  for (const row of (data ?? []) as unknown as Row[]) {
    const bruto = (row.campos_extras?.bioimpedancia ?? {}) as Record<string, unknown>
    const valores: Bioimpedancia = {}
    for (const campo of CAMPOS_BIOIMPEDANCIA) {
      const n = num(bruto[campo.id])
      if (n !== null) valores[campo.id] = n
    }
    const peso = num(row.peso)
    const altura = num(row.altura)
    if (peso === null && Object.keys(valores).length === 0) continue
    medicoes.push({
      anamneseId: String(row.id),
      data: String(row.data_anamnese),
      profissional: row.profissional?.nome ?? null,
      peso,
      altura,
      imc: num(row.imc) ?? num(bruto.imc) ?? calcularImc(peso, altura),
      valores,
    })
  }
  return NextResponse.json({ data: medicoes })
}

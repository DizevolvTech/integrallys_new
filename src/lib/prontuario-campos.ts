const STATUS_PRONTUARIO: Record<string, string> = {
  Aberto: 'Aberto',
  'Em revisão': 'Em revisão',
  Fechado: 'Fechado',
  Arquivado: 'Arquivado',
  // Nomes que a tela usava antes: o banco só aceita os de cima.
  'Em Andamento': 'Aberto',
  Finalizado: 'Fechado',
}

export function statusProntuario(valor: unknown): string | null {
  return STATUS_PRONTUARIO[String(valor ?? '').trim()] ?? null
}

/** Queixa principal e diagnóstico digitados nos pop-ups entram no conteúdo, sem apagar o resto do atendimento. */
export function conteudoComTextos(atual: unknown, body: Record<string, unknown>): Record<string, unknown> | null {
  const temQueixa = typeof body.queixa === 'string'
  const temDiagnostico = typeof body.diagnostico === 'string'
  if (!temQueixa && !temDiagnostico) return null
  const base = atual && typeof atual === 'object' && !Array.isArray(atual) ? { ...(atual as Record<string, unknown>) } : {}
  if (temQueixa) base.queixaPrincipal = String(body.queixa).trim()
  if (temDiagnostico) base.diagnose = String(body.diagnostico).trim()
  return base
}

/** #2623: documentos que só se visualizam no histórico, sem observação do especialista. */
export const SLUGS_SEM_OBSERVACAO = new Set(['declaracao_comparecimento'])

export const OBSERVACAO_MAX = 2000

export function aceitaObservacao(slug: string | null | undefined): boolean {
  return !SLUGS_SEM_OBSERVACAO.has(String(slug ?? ''))
}

/** Texto da observação pronto para gravar: sem espaços nas pontas; vazio vira null (apaga). */
export function normalizarObservacao(valor: unknown): string | null {
  if (typeof valor !== 'string') return null
  const texto = valor.trim()
  return texto ? texto.slice(0, OBSERVACAO_MAX) : null
}

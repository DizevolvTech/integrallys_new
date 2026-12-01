/** Título padrão do bloco do Manual de Serviços (Config. da Clínica > Identidade). */
export const MANUAL_TITULO_PADRAO = 'Manual de serviços e termos'
export const MANUAL_TITULO_MAX = 120

/** Título que aparece na tela do paciente, no PDF e na impressão: o salvo pela clínica ou o padrão. */
export function tituloManual(salvo?: string | null): string {
  const texto = (salvo ?? '').trim()
  return texto === '' ? MANUAL_TITULO_PADRAO : texto
}

/** O que gravar: vazio ou igual ao padrão vira null (segue o padrão). */
export function normalizarTituloManual(valor: string | null | undefined): string | null {
  const texto = (valor ?? '').replace(/\s+/g, ' ').trim().slice(0, MANUAL_TITULO_MAX)
  return texto === '' || texto === MANUAL_TITULO_PADRAO ? null : texto
}

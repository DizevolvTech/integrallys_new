import { addDaysIso } from './procedimento-retorno'

/** Prazo de um orçamento/prescrição para o paciente adquirir: 7 dias corridos (#2241); reativar dá mais 7 (#2239). */
export const PRAZO_ORCAMENTO_DIAS = 7

export function validadePadraoOrcamento(hojeIso: string): string {
  return addDaysIso(hojeIso, PRAZO_ORCAMENTO_DIAS) ?? hojeIso
}

/** A validade do orçamento é uma data aaaa-mm-dd de hoje em diante. */
export function validadeOrcamentoValida(validade: string | null | undefined, hojeIso: string): boolean {
  return typeof validade === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(validade) && validade >= hojeIso
}

/** Nova validade ao reativar uma prescrição vencida: hoje + 7 dias corridos. */
export function validadeReativacao(hojeIso: string): string {
  return validadePadraoOrcamento(hojeIso)
}

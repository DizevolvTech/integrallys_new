export type TipoAtendimento = 'presencial' | 'online' | 'hibrido'

// Valores do enum public.modalidade_atendimento (migration 013):
// 'Presencial' | 'Online' | 'Hibrido'  — atenção: 'Hibrido' é SEM acento.
const MODALIDADE_POR_TIPO: Record<TipoAtendimento, string> = {
  presencial: 'Presencial',
  online: 'Online',
  hibrido: 'Hibrido',
}

/**
 * Converte a escolha do modal (tipoAtendimento minúsculo) no valor do enum +
 * a plataforma. Presencial não carrega plataforma (evita lixo de seleção anterior).
 */
export function resolveModalidade(
  tipoAtendimento: TipoAtendimento,
  plataformaOnline: string,
): { modalidade: string; plataformaOnline?: string } {
  const comOnline = tipoAtendimento === 'online' || tipoAtendimento === 'hibrido'
  return {
    modalidade: MODALIDADE_POR_TIPO[tipoAtendimento],
    plataformaOnline: comOnline ? plataformaOnline : undefined,
  }
}

/** Mensagem quando o agendamento não tem horário utilizável (data passada, grade vazia ou horário já passado). */
export function mensagemSemHorario(params: {
  data: string
  hoje: string
  encaixe: boolean
  temHorarios: boolean
  horarioPassado?: boolean
}): string {
  const dataPassada = params.data < params.hoje
  if (params.horarioPassado || dataPassada || (params.data === params.hoje && !params.temHorarios)) {
    return params.encaixe
      ? 'Esse horário já passou. Informe um horário futuro para o encaixe.'
      : 'Esse horário já passou. Escolha uma data ou horário futuro — ou ative "Encaixe fora do horário padrão" e informe um horário futuro fora da grade.'
  }
  return params.encaixe
    ? 'Informe o horário do encaixe.'
    : 'Selecione um horário disponível. Se não houver, gere a agenda do profissional ou ative "Encaixe fora do horário padrão".'
}

/** Prazo padrão do retorno quando o procedimento não informa (dias). */
export const PRAZO_RETORNO_PADRAO = 35

/**
 * #2624: o Novo Agendamento aberto como retorno vira Consulta (valor cheio) quando a data passa do prazo de
 * retorno do procedimento, contado a partir de hoje (dia do atendimento/venda). Dentro do prazo, segue Retorno.
 */
export function tipoPeloPrazoDoRetorno(dataIso: string, hojeIso: string, prazoDias?: number | null): 'retorno' | 'consulta' {
  const prazo = prazoDias && prazoDias > 0 ? prazoDias : PRAZO_RETORNO_PADRAO
  const [a1, m1, d1] = hojeIso.split('-').map(Number)
  const [a2, m2, d2] = dataIso.split('-').map(Number)
  if (!a1 || !a2) return 'retorno'
  const dias = Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000)
  return dias > prazo ? 'consulta' : 'retorno'
}

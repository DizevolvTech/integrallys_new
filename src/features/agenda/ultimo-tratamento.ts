import type { HistoricoItem } from '@/contexts/atendimento-context'

/**
 * Último tratamento do paciente para o alto da etapa Prescrição (#3156): a consulta anterior mais recente
 * (a de hoje fica fora) que teve produtos prescritos. O histórico chega do mais novo para o mais antigo
 * (/api/atendimento/historico) e, para o especialista, só com as consultas dele.
 */
export function ultimoTratamento(historico: HistoricoItem[], hojeBR: string): HistoricoItem | null {
  const chave = (data: string) => data.split('/').reverse().join('-')
  const anteriores = historico
    .filter((c) => c.date !== hojeBR && c.prescricoes.length > 0)
    .sort((a, b) => (chave(a.date) < chave(b.date) ? 1 : chave(a.date) > chave(b.date) ? -1 : 0))
  return anteriores[0] ?? null
}

/** Dias entre a data do tratamento (dd/mm/aaaa) e hoje (dd/mm/aaaa), para o "há N dias". */
export function diasDesde(dataBR: string, hojeBR: string): number | null {
  const ms = (d: string) => {
    const [dia, mes, ano] = d.split('/').map(Number)
    if (!dia || !mes || !ano) return Number.NaN
    return Date.UTC(ano, mes - 1, dia)
  }
  const dif = Math.round((ms(hojeBR) - ms(dataBR)) / 86_400_000)
  return Number.isFinite(dif) && dif >= 0 ? dif : null
}

/**
 * Pular de etapa pelo número do indicador (#3156). Voltar é sempre livre; sair da Prescrição para a frente
 * pede a posologia de cada produto, igual ao botão Próximo (ela vai para a etiqueta da recepção).
 * Devolve a mensagem que impede o pulo, ou null.
 */
export function bloqueioDoPulo(
  atual: number,
  alvo: number,
  prescritos: { nome: string; posologia: string }[],
): string | null {
  if (alvo <= atual || atual > 3 || alvo <= 3) return null
  const semPosologia = prescritos.find((item) => !item.posologia.trim())
  return semPosologia ? `Preencha a posologia de ${semPosologia.nome}.` : null
}

// #2194 — conteúdo do chamado da recepção ao especialista (notificação no sininho e tarefa).

export interface ChamadoDados {
  agendamentoId: string
  paciente: string
  data: string | null
  horario: string | null
  procedimento: string | null
  mensagem: string
  chamadoPor: string
  especialista: string
}

const MENSAGEM_MAX = 500

export function normalizarMensagemChamado(valor: unknown): string {
  if (typeof valor !== 'string') return ''
  return valor.trim().slice(0, MENSAGEM_MAX)
}

/** "2026-12-02" -> "02/12/2026"; "14:00:00" -> "14:00". */
export function formatarDataBr(data: string | null): string {
  const m = data ? /^(\d{4})-(\d{2})-(\d{2})/.exec(data) : null
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

export function formatarHora(horario: string | null): string {
  return horario ? horario.slice(0, 5) : ''
}

export function horarioDoChamado(dados: Pick<ChamadoDados, 'data' | 'horario' | 'procedimento'>): string {
  return [formatarHora(dados.horario), formatarDataBr(dados.data), dados.procedimento ?? '']
    .filter(Boolean)
    .join(' • ')
}

export function tituloChamado(dados: Pick<ChamadoDados, 'paciente'>): string {
  return `Chamado da recepção: ${dados.paciente}`
}

/** Texto curto do card do sininho: a mensagem da recepção primeiro, depois o horário. */
export function descricaoChamado(dados: ChamadoDados): string {
  const mensagem = dados.mensagem || 'A recepção está chamando você.'
  const horario = horarioDoChamado(dados)
  return horario ? `${mensagem}\n${horario}` : mensagem
}

/** Descrição da tarefa criada junto (mantém o histórico em Tarefas). */
export function descricaoTarefaChamado(dados: ChamadoDados): string {
  const horario = horarioDoChamado(dados)
  const detalhes = [`Paciente: ${dados.paciente}`]
  if (horario) detalhes.push(`Horário: ${horario}`)
  detalhes.push(`Chamado por: ${dados.chamadoPor}`)
  return `${dados.mensagem || 'A recepção está chamando você.'}\n\n${detalhes.join('\n')}`
}

export function lerDadosChamado(valor: unknown): ChamadoDados | null {
  if (!valor || typeof valor !== 'object') return null
  const v = valor as Record<string, unknown>
  const texto = (k: string) => (typeof v[k] === 'string' ? (v[k] as string) : null)
  if (!texto('paciente')) return null
  return {
    agendamentoId: texto('agendamentoId') ?? '',
    paciente: texto('paciente') ?? '',
    data: texto('data'),
    horario: texto('horario'),
    procedimento: texto('procedimento'),
    mensagem: texto('mensagem') ?? '',
    chamadoPor: texto('chamadoPor') ?? '',
    especialista: texto('especialista') ?? '',
  }
}

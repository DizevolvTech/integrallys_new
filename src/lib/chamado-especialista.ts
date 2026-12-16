// #2194 — conteúdo do chamado da Agenda (notificação no sininho e tarefa).
// #3173 — quem chama e quem é chamado podem ser qualquer usuário da equipe, não só recepção e especialista.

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

/** Texto padrão quando quem chamou não escreveu mensagem. */
export function mensagemPadraoChamado(chamadoPor: string | null | undefined): string {
  const quem = (chamadoPor ?? '').trim()
  return quem ? `${quem} está chamando você.` : 'Você recebeu um chamado da equipe.'
}

export function tituloChamado(dados: Pick<ChamadoDados, 'paciente' | 'chamadoPor'>): string {
  const quem = (dados.chamadoPor ?? '').trim()
  return quem ? `Chamado de ${quem}: ${dados.paciente}` : `Chamado: ${dados.paciente}`
}

/** Texto curto do card do sininho: a mensagem de quem chamou primeiro, depois o horário. */
export function descricaoChamado(dados: ChamadoDados): string {
  const mensagem = dados.mensagem || mensagemPadraoChamado(dados.chamadoPor)
  const horario = horarioDoChamado(dados)
  return horario ? `${mensagem}\n${horario}` : mensagem
}

/** Descrição da tarefa criada junto (mantém o histórico em Tarefas). */
export function descricaoTarefaChamado(dados: ChamadoDados): string {
  const horario = horarioDoChamado(dados)
  const detalhes = [`Paciente: ${dados.paciente}`]
  if (horario) detalhes.push(`Horário: ${horario}`)
  detalhes.push(`Chamado por: ${dados.chamadoPor}`)
  return `${dados.mensagem || mensagemPadraoChamado(dados.chamadoPor)}\n\n${detalhes.join('\n')}`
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

export interface DestinatarioChamado {
  id: string
  nome: string
  perfil: string
}

const PERFIL_CHAMADO_ROTULO: Record<string, string> = {
  especialista: 'Especialista',
  recepcao: 'Recepção',
  gestor: 'Gestor',
  admin: 'Administrador',
  master: 'Master',
}
const PERFIL_CHAMADO_ORDEM = ['especialista', 'recepcao', 'gestor', 'admin', 'master']

export function rotuloPerfilChamado(perfil: string): string {
  return PERFIL_CHAMADO_ROTULO[perfil] ?? (perfil ? perfil[0].toUpperCase() + perfil.slice(1) : 'Equipe')
}

/** #3173 — especialistas primeiro (o uso mais comum), depois recepção, gestor e administrativo; nome em ordem alfabética. */
export function ordenarDestinatariosChamado(itens: DestinatarioChamado[]): DestinatarioChamado[] {
  const posicao = (perfil: string) => {
    const i = PERFIL_CHAMADO_ORDEM.indexOf(perfil)
    return i === -1 ? PERFIL_CHAMADO_ORDEM.length : i
  }
  return itens
    .filter((item) => item.perfil !== 'paciente' && item.nome)
    .sort((a, b) => posicao(a.perfil) - posicao(b.perfil) || a.nome.localeCompare(b.nome, 'pt-BR'))
}

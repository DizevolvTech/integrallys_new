// Blocos de atenção do dashboard (administrador, gestor e recepção — #3174/#3175):
// prescrições vencidas e no limite e aniversariantes da semana.

import { classificarPrescricao } from '@/lib/prescricao-status'

/**
 * Prescrições vencidas e no limite: mesma regra dos cards do relatório de Prescrições (/api/relatorios/prescricoes):
 * vencida = classe 'vencida' (status Vencida ou Ativa/Pendente com validade passada; Convertida e Cancelada não contam);
 * no limite = ainda ativa e vence nos próximos 10 dias.
 */
export function contarPrescricoesPendentes(
  rows: Array<{ profissional_id?: unknown; validade?: unknown; status?: unknown }>,
  hojeIso: string,
  opcoes: { profissionalVisivel?: (profissionalId: string) => boolean } = {},
) {
  const limite = new Date(`${hojeIso}T12:00:00`)
  limite.setDate(limite.getDate() + 10)
  const limiteIso = limite.toISOString().slice(0, 10)
  const contagem = { limitePrazo: 0, vencidos: 0 }
  for (const row of rows) {
    if (opcoes.profissionalVisivel && !opcoes.profissionalVisivel(String(row.profissional_id ?? ''))) continue
    const validade = row.validade ? String(row.validade).slice(0, 10) : null
    const classe = classificarPrescricao(row.status == null ? null : String(row.status), validade, hojeIso)
    if (classe === 'vencida') contagem.vencidos += 1
    else if (classe === 'ativa' && validade && validade <= limiteIso) contagem.limitePrazo += 1
  }
  return contagem
}

export interface AniversarianteSemana {
  id: string
  nome: string
  dataNascimento: string
  diaAniversario: string
}

/** Aniversariantes de hoje até os próximos 6 dias (vira o ano entre dezembro e janeiro). Até 10. */
export function aniversariantesDaSemana(
  pacientes: Array<{ id?: unknown; nome?: unknown; data_nascimento?: unknown }>,
  hoje: Date,
): AniversarianteSemana[] {
  const proxima7 = new Date(hoje)
  proxima7.setDate(proxima7.getDate() + 6)
  const hojeMd = hoje.getMonth() * 100 + hoje.getDate()
  const proxMd = proxima7.getMonth() * 100 + proxima7.getDate()
  const lista: AniversarianteSemana[] = []
  for (const row of pacientes) {
    if (!row.data_nascimento) continue
    const raw = String(row.data_nascimento).slice(0, 10)
    const date = new Date(`${raw}T12:00:00`)
    if (Number.isNaN(date.getTime())) continue
    const md = date.getMonth() * 100 + date.getDate()
    const dentro = hojeMd <= proxMd ? md >= hojeMd && md <= proxMd : md >= hojeMd || md <= proxMd
    if (!dentro) continue
    lista.push({
      id: String(row.id),
      nome: String(row.nome ?? 'Paciente'),
      dataNascimento: String(row.data_nascimento),
      diaAniversario: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
    })
    if (lista.length >= 10) break
  }
  return lista
}

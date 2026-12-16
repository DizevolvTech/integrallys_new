// Blocos de atenção do dashboard (administrador, gestor e recepção — #3174/#3175):
// prescrições vencidas e no limite e aniversariantes da semana.

/** Prescrições limite/vencidas: mesma regra de /api/relatorios/prescricoes (limite = vence nos próximos 10 dias). */
export function contarPrescricoesPendentes(
  rows: Array<{ paciente_id?: unknown; validade?: unknown }>,
  hojeIso: string,
  opcoes: { pacienteVisivel?: (pacienteId: string) => boolean } = {},
) {
  const limite = new Date(`${hojeIso}T12:00:00`)
  limite.setDate(limite.getDate() + 10)
  const limiteIso = limite.toISOString().slice(0, 10)
  const contagem = { limitePrazo: 0, vencidos: 0 }
  for (const row of rows) {
    if (
      opcoes.pacienteVisivel &&
      row.paciente_id &&
      !opcoes.pacienteVisivel(String(row.paciente_id))
    )
      continue
    const validade = row.validade ? String(row.validade).slice(0, 10) : null
    if (!validade) continue
    if (validade < hojeIso) contagem.vencidos += 1
    else if (validade <= limiteIso) contagem.limitePrazo += 1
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

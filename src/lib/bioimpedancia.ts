/**
 * Bioimpedância (#2555): os números que o app da balança (OKOK International) mostra. O app não deixa outro sistema
 * buscar os dados, então o especialista digita no atendimento; ficam em anamneses.campos_extras.bioimpedancia
 * (as colunas imc/gordura/massa_muscular/... da anamnese são preenchidas pelo banco, migração 254).
 */
export const CAMPOS_BIOIMPEDANCIA = [
  { id: 'gordura', label: 'Gordura corporal', unidade: '%' },
  { id: 'massa_muscular', label: 'Massa muscular', unidade: 'kg' },
  { id: 'musculo_esqueletico', label: 'Músculo esquelético', unidade: '%' },
  { id: 'agua_corporal', label: 'Água corporal', unidade: '%' },
  { id: 'gordura_visceral', label: 'Gordura visceral', unidade: 'nível' },
  { id: 'gordura_subcutanea', label: 'Gordura subcutânea', unidade: '%' },
  { id: 'massa_ossea', label: 'Massa óssea', unidade: 'kg' },
  { id: 'proteina', label: 'Proteína', unidade: '%' },
  { id: 'massa_livre_gordura', label: 'Massa livre de gordura', unidade: 'kg' },
  { id: 'metabolismo_basal', label: 'Metabolismo basal', unidade: 'kcal' },
  { id: 'idade_corporal', label: 'Idade corporal', unidade: 'anos' },
] as const

export type CampoBioimpedanciaId = (typeof CAMPOS_BIOIMPEDANCIA)[number]['id']
export type Bioimpedancia = Partial<Record<CampoBioimpedanciaId, number>>

export function numeroDigitado(raw: string | undefined | null): number | null {
  const t = (raw ?? '').trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** IMC = peso (kg) / altura (m)²; altura digitada em cm (ou em m, se menor que 3). */
export function calcularImc(peso: string | number | null | undefined, altura: string | number | null | undefined): number | null {
  const p = typeof peso === 'number' ? peso : numeroDigitado(peso)
  const a0 = typeof altura === 'number' ? altura : numeroDigitado(altura)
  if (!p || !a0) return null
  const m = a0 < 3 ? a0 : a0 / 100
  const imc = p / (m * m)
  return Number.isFinite(imc) && imc > 5 && imc < 100 ? Math.round(imc * 10) / 10 : null
}

/** Valores digitados → só os números válidos (vazio fica de fora). */
export function bioimpedanciaDoFormulario(valores: Record<string, string> | undefined): Bioimpedancia {
  const saida: Bioimpedancia = {}
  for (const campo of CAMPOS_BIOIMPEDANCIA) {
    const n = numeroDigitado(valores?.[campo.id])
    if (n !== null) saida[campo.id] = n
  }
  return saida
}

export function formatarMedida(valor: number | null | undefined, unidade: string): string {
  if (valor === null || valor === undefined) return '—'
  const n = valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  return unidade === 'nível' ? n : `${n} ${unidade}`
}

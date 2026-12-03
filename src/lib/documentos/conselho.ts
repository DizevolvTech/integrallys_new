/** Conselho de classe com o nº de registro (cadastro em Profissionais: "Conselho de classe" + "Nº de registro"). */
export function conselhoComRegistro(conselho: unknown, registro: unknown): string | null {
  const c = typeof conselho === 'string' ? conselho.trim() : ''
  const r = typeof registro === 'string' ? registro.trim() : ''
  if (!r) return c || null
  if (!c) return r
  // Cadastro antigo com o número já dentro do conselho: não repetir.
  if (c.replace(/\s+/g, '').toUpperCase().includes(r.replace(/\s+/g, '').toUpperCase())) return c
  return `${c} ${r}`
}

/** #2325: o carrinho da Agenda abre Prescrição/Vendas já na venda da prescrição do atendimento. */
export const PARAM_VENDA = 'vender'

export function rotaVendaPrescricao(prescricaoId: string): string {
  return `/prescricoes?${PARAM_VENDA}=${encodeURIComponent(prescricaoId)}`
}

export function prescricaoDaRota(search: string): string | null {
  const id = new URLSearchParams(search).get(PARAM_VENDA)
  return id && id.trim() ? id.trim() : null
}

/** Regras puras do Ajuste de posologia: janela de 30 dias e um item por produto (o mais recente). */
export const DIAS_AJUSTE_POSOLOGIA = 30
export const MAX_POSOLOGIA = 500

export interface ItemPrescritoBruto {
  id: string
  prescricaoId: string
  produtoId: string | null
  descricao: string
  posologia: string | null
  dataPrescricao: string
  criadoEm: string
}

export const MAX_OBSERVACOES = 2000

export type OrigemItem = 'prescricao' | 'incluido' | 'substituido'

export interface ItemAjustavel {
  /** Identifica o produto na lista: id do produto ou "desc:<nome>". */
  chave: string
  /** Item da prescrição (só quando veio da prescrição). */
  itemId: string | null
  prescricaoId: string | null
  produtoId: string | null
  produto: string
  posologia: string
  /** Data da prescrição ou do ajuste que trouxe o produto (YYYY-MM-DD). */
  dataPrescricao: string
  origem: OrigemItem
  /** Nome do produto que este substituiu. */
  substituiu?: string
}

export type TipoAjusteItem = 'alterado' | 'incluido' | 'substituido'

/** Item de um ajuste já salvo, como fica gravado (posologia_ajuste_itens). */
export interface RegistroAjusteItem {
  tipo: TipoAjusteItem
  chaveAlvo: string | null
  produtoId: string | null
  produto: string
  produtoAnterior: string | null
  posologia: string
  data: string
  criadoEm: string
  posicao: number
}

/** Primeiro dia da janela (YYYY-MM-DD), contando `dias` para trás a partir de `hojeIso`. */
export function inicioJanelaPosologia(hojeIso: string, dias = DIAS_AJUSTE_POSOLOGIA): string {
  const data = new Date(`${hojeIso}T00:00:00Z`)
  data.setUTCDate(data.getUTCDate() - dias)
  return data.toISOString().slice(0, 10)
}

export function chaveDoProduto(produtoId: string | null, nome: string): string {
  return produtoId ?? `desc:${nome.trim().toLowerCase()}`
}

function chaveProduto(item: ItemPrescritoBruto): string {
  return chaveDoProduto(item.produtoId, item.descricao)
}

/** Um item por produto, o da prescrição mais recente; ordem por produto (nome). */
export function itensMaisRecentesPorProduto(itens: ItemPrescritoBruto[]): ItemAjustavel[] {
  const maisRecente = new Map<string, ItemPrescritoBruto>()
  for (const item of itens) {
    const chave = chaveProduto(item)
    const atual = maisRecente.get(chave)
    const mais =
      !atual ||
      item.dataPrescricao > atual.dataPrescricao ||
      (item.dataPrescricao === atual.dataPrescricao && item.criadoEm > atual.criadoEm)
    if (mais) maisRecente.set(chave, item)
  }
  return [...maisRecente.values()]
    .map<ItemAjustavel>((item) => ({
      chave: chaveProduto(item),
      itemId: item.id,
      prescricaoId: item.prescricaoId,
      produtoId: item.produtoId,
      produto: item.descricao,
      posologia: (item.posologia ?? '').trim(),
      dataPrescricao: item.dataPrescricao,
      origem: 'prescricao',
    }))
    .sort(porNome)
}

function porNome(a: ItemAjustavel, b: ItemAjustavel) {
  return a.produto.localeCompare(b.produto, 'pt-BR')
}

/**
 * Lista atual do tratamento: produtos das prescrições com os ajustes salvos aplicados em ordem
 * (forma de tomar alterada, produto incluído, produto trocado por outro).
 */
export function aplicarAjustes(base: ItemAjustavel[], registros: RegistroAjusteItem[]): ItemAjustavel[] {
  const lista = new Map(base.map((item) => [item.chave, { ...item }]))
  const ordenados = [...registros].sort(
    (a, b) => a.criadoEm.localeCompare(b.criadoEm) || a.posicao - b.posicao,
  )
  for (const r of ordenados) {
    const chaveNova = chaveDoProduto(r.produtoId, r.produto)
    if (r.tipo === 'alterado') {
      const atual = lista.get(r.chaveAlvo ?? chaveNova)
      if (atual) atual.posologia = r.posologia
      continue
    }
    if (r.tipo === 'substituido' && r.chaveAlvo) lista.delete(r.chaveAlvo)
    lista.set(chaveNova, {
      chave: chaveNova,
      itemId: null,
      prescricaoId: null,
      produtoId: r.produtoId,
      produto: r.produto,
      posologia: r.posologia,
      dataPrescricao: r.data,
      origem: r.tipo,
      substituiu: r.tipo === 'substituido' ? (r.produtoAnterior ?? undefined) : undefined,
    })
  }
  return [...lista.values()].sort(porNome)
}

export interface PedidoAjuste {
  alteracoes: Array<{ chave: string; posologia: string }>
  substituicoes: Array<{ chave: string; produtoId: string; posologia: string }>
  inclusoes: Array<{ produtoId: string; posologia: string }>
  observacoes: string
}

export interface ItemParaGravar {
  tipo: TipoAjusteItem
  chave_alvo: string | null
  prescricao_item_id: string | null
  produto_id: string | null
  produto_nome: string
  produto_anterior_nome: string | null
  posologia_anterior: string | null
  posologia: string
}

/** Confere o pedido contra a lista atual e os produtos do Estoque; devolve o erro para a pessoa ou os itens a gravar. */
export function validarAjuste(
  pedido: PedidoAjuste,
  atuais: ItemAjustavel[],
  produtos: Map<string, string>,
): { erro: string } | { itens: ItemParaGravar[]; observacoes: string } {
  const porChave = new Map(atuais.map((i) => [i.chave, i]))
  const observacoes = pedido.observacoes.trim()
  if (observacoes.length > MAX_OBSERVACOES) return { erro: 'Observações com até 2000 letras.' }
  const forma = (v: string) => v.trim()
  const formaInvalida = (v: string) => !forma(v) || forma(v).length > MAX_POSOLOGIA
  const itens: ItemParaGravar[] = []
  const tocadas = new Set<string>()
  // Produtos que ficam na lista depois do ajuste (para não repetir o mesmo produto).
  const naLista = new Set(atuais.map((i) => i.chave))

  for (const s of pedido.substituicoes) {
    const alvo = porChave.get(s.chave)
    if (!alvo || tocadas.has(s.chave)) return { erro: 'Produto para trocar não está mais na lista. Reabra o ajuste.' }
    const nome = produtos.get(s.produtoId)
    if (!nome) return { erro: 'Escolha o novo produto na lista do Estoque.' }
    if (formaInvalida(s.posologia)) return { erro: `Informe a forma de uso de ${nome} (até 500 letras).` }
    if (s.produtoId !== s.chave && naLista.has(s.produtoId)) {
      return { erro: `${nome} já está na lista: ajuste a forma de tomar dele.` }
    }
    tocadas.add(s.chave)
    naLista.delete(s.chave)
    naLista.add(s.produtoId)
    itens.push({
      tipo: 'substituido',
      chave_alvo: s.chave,
      prescricao_item_id: alvo.itemId,
      produto_id: s.produtoId,
      produto_nome: nome,
      produto_anterior_nome: alvo.produto,
      posologia_anterior: alvo.posologia || null,
      posologia: forma(s.posologia),
    })
  }

  for (const a of pedido.alteracoes) {
    const alvo = porChave.get(a.chave)
    if (!alvo || tocadas.has(a.chave)) return { erro: 'Produto fora dos últimos 30 dias. Reabra o ajuste.' }
    if (formaInvalida(a.posologia)) return { erro: 'Informe a nova forma de tomar (até 500 letras).' }
    if (forma(a.posologia) === alvo.posologia) continue
    tocadas.add(a.chave)
    itens.push({
      tipo: 'alterado',
      chave_alvo: a.chave,
      prescricao_item_id: alvo.origem === 'prescricao' ? alvo.itemId : null,
      produto_id: alvo.produtoId,
      produto_nome: alvo.produto,
      produto_anterior_nome: null,
      posologia_anterior: alvo.posologia || null,
      posologia: forma(a.posologia),
    })
  }

  for (const inc of pedido.inclusoes) {
    const nome = produtos.get(inc.produtoId)
    if (!nome) return { erro: 'Escolha o produto a incluir na lista do Estoque.' }
    if (naLista.has(inc.produtoId)) return { erro: `${nome} já está na lista: ajuste a forma de tomar dele.` }
    if (formaInvalida(inc.posologia)) return { erro: `Informe a forma de uso de ${nome} (até 500 letras).` }
    naLista.add(inc.produtoId)
    itens.push({
      tipo: 'incluido',
      chave_alvo: null,
      prescricao_item_id: null,
      produto_id: inc.produtoId,
      produto_nome: nome,
      produto_anterior_nome: null,
      posologia_anterior: null,
      posologia: forma(inc.posologia),
    })
  }

  if (itens.length === 0 && !observacoes) return { erro: 'Nenhuma alteração para salvar.' }
  return { itens, observacoes }
}

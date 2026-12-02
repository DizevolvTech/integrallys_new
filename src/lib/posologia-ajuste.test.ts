import { describe, expect, it } from 'vitest'
import {
  aplicarAjustes,
  type ItemPrescritoBruto,
  inicioJanelaPosologia,
  itensMaisRecentesPorProduto,
  type RegistroAjusteItem,
  validarAjuste,
} from './posologia-ajuste'

const item = (o: Partial<ItemPrescritoBruto>): ItemPrescritoBruto => ({
  id: 'i',
  prescricaoId: 'p',
  produtoId: null,
  descricao: 'Vitamina D',
  posologia: null,
  dataPrescricao: '2026-11-25',
  criadoEm: '2026-11-25T10:00:00Z',
  ...o,
})

describe('posologia-ajuste', () => {
  it('janela de 30 dias a partir de hoje (virada de mês e de ano)', () => {
    expect(inicioJanelaPosologia('2026-11-25')).toBe('2026-10-26')
    expect(inicioJanelaPosologia('2026-01-10')).toBe('2025-12-11')
  })

  it('um item por produto: o da prescrição mais recente', () => {
    const lista = itensMaisRecentesPorProduto([
      item({ id: 'a', posologia: 'antiga', dataPrescricao: '2026-11-20' }),
      item({ id: 'b', posologia: ' 1 cap. após café ', dataPrescricao: '2026-11-25' }),
      item({ id: 'c', descricao: 'Ômega 3', dataPrescricao: '2026-11-22' }),
    ])
    // ordem por nome do produto (Ômega antes de Vitamina)
    expect(lista.map((i) => [i.itemId, i.posologia])).toEqual([
      ['c', ''],
      ['b', '1 cap. após café'],
    ])
  })

  it('mesmo dia: vale a prescrição criada por último; produto pelo id quando houver', () => {
    const lista = itensMaisRecentesPorProduto([
      item({ id: 'a', produtoId: 'x', descricao: 'Nome velho', criadoEm: '2026-11-25T08:00:00Z' }),
      item({ id: 'b', produtoId: 'x', descricao: 'Nome novo', criadoEm: '2026-11-25T09:00:00Z' }),
    ])
    expect(lista).toHaveLength(1)
    expect(lista[0].itemId).toBe('b')
  })
})

describe('ajuste com troca, inclusão e observações (#2236)', () => {
  const base = itensMaisRecentesPorProduto([
    item({ id: 'vd', produtoId: 'p-vd', descricao: 'Vitamina D', posologia: '1 ao dia' }),
    item({ id: 'mg', produtoId: 'p-mg', descricao: 'Magnésio', posologia: '2 à noite' }),
  ])
  const produtos = new Map([
    ['p-vd', 'Vitamina D'],
    ['p-mg', 'Magnésio'],
    ['p-om', 'Ômega 3'],
    ['p-zn', 'Zinco'],
  ])
  const reg = (o: Partial<RegistroAjusteItem>): RegistroAjusteItem => ({
    tipo: 'incluido',
    chaveAlvo: null,
    produtoId: 'p-om',
    produto: 'Ômega 3',
    produtoAnterior: null,
    posologia: '1 no almoço',
    data: '2026-12-02',
    criadoEm: '2026-12-02T15:00:00Z',
    posicao: 1,
    ...o,
  })

  it('aplica inclusão, troca e alteração na ordem em que foram salvas', () => {
    const lista = aplicarAjustes(base, [
      reg({}),
      reg({ tipo: 'substituido', chaveAlvo: 'p-mg', produtoId: 'p-zn', produto: 'Zinco', produtoAnterior: 'Magnésio', posologia: '1 à noite', posicao: 2 }),
      reg({ tipo: 'alterado', chaveAlvo: 'p-vd', produtoId: 'p-vd', produto: 'Vitamina D', posologia: '2 ao dia', criadoEm: '2026-12-02T16:00:00Z' }),
    ])
    expect(lista.map((i) => [i.produto, i.posologia, i.origem, i.substituiu ?? ''])).toEqual([
      ['Ômega 3', '1 no almoço', 'incluido', ''],
      ['Vitamina D', '2 ao dia', 'prescricao', ''],
      ['Zinco', '1 à noite', 'substituido', 'Magnésio'],
    ])
  })

  it('valida e monta os itens a gravar', () => {
    const r = validarAjuste(
      {
        alteracoes: [{ chave: 'p-vd', posologia: ' 2 ao dia ' }],
        substituicoes: [{ chave: 'p-mg', produtoId: 'p-zn', posologia: '1 à noite' }],
        inclusoes: [{ produtoId: 'p-om', posologia: '1 no almoço' }],
        observacoes: ' reavaliar em 15 dias ',
      },
      base,
      produtos,
    )
    if ('erro' in r) throw new Error(r.erro)
    expect(r.observacoes).toBe('reavaliar em 15 dias')
    expect(r.itens.map((i) => [i.tipo, i.produto_nome, i.produto_anterior_nome, i.posologia, i.prescricao_item_id])).toEqual([
      ['substituido', 'Zinco', 'Magnésio', '1 à noite', 'mg'],
      ['alterado', 'Vitamina D', null, '2 ao dia', 'vd'],
      ['incluido', 'Ômega 3', null, '1 no almoço', null],
    ])
  })

  it('só observações já é um ajuste; nada preenchido não é', () => {
    const vazio = { alteracoes: [], substituicoes: [], inclusoes: [] }
    expect(validarAjuste({ ...vazio, observacoes: 'oi' }, base, produtos)).toEqual({ itens: [], observacoes: 'oi' })
    expect(validarAjuste({ ...vazio, observacoes: '  ' }, base, produtos)).toEqual({ erro: 'Nenhuma alteração para salvar.' })
  })

  it('recusa produto repetido, sem forma de uso, fora do Estoque e troca + alteração do mesmo produto', () => {
    const v = (o: object) => validarAjuste({ alteracoes: [], substituicoes: [], inclusoes: [], observacoes: '', ...o }, base, produtos)
    expect(v({ inclusoes: [{ produtoId: 'p-vd', posologia: 'x' }] })).toEqual({ erro: 'Vitamina D já está na lista: ajuste a forma de tomar dele.' })
    expect(v({ inclusoes: [{ produtoId: 'p-om', posologia: ' ' }] })).toEqual({ erro: 'Informe a forma de uso de Ômega 3 (até 500 letras).' })
    expect(v({ inclusoes: [{ produtoId: 'zz', posologia: 'x' }] })).toEqual({ erro: 'Escolha o produto a incluir na lista do Estoque.' })
    expect(v({ substituicoes: [{ chave: 'p-mg', produtoId: 'p-vd', posologia: 'x' }] })).toEqual({ erro: 'Vitamina D já está na lista: ajuste a forma de tomar dele.' })
    expect(
      'erro' in v({ substituicoes: [{ chave: 'p-mg', produtoId: 'p-zn', posologia: 'x' }], alteracoes: [{ chave: 'p-mg', posologia: 'y' }] }),
    ).toBe(true)
  })
})

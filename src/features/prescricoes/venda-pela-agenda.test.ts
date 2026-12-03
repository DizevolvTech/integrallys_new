import { describe, expect, it } from 'vitest'
import { prescricaoDaRota, rotaVendaPrescricao } from './venda-pela-agenda'

describe('carrinho da Agenda → venda da prescrição (#2325)', () => {
  it('a rota leva o id da prescrição e volta igual', () => {
    const rota = rotaVendaPrescricao('b622c581-aaaa')
    expect(rota).toBe('/prescricoes?vender=b622c581-aaaa')
    expect(prescricaoDaRota(rota.slice(rota.indexOf('?')))).toBe('b622c581-aaaa')
  })
  it('sem parâmetro não abre venda', () => {
    expect(prescricaoDaRota('')).toBeNull()
    expect(prescricaoDaRota('?vender=')).toBeNull()
  })
})

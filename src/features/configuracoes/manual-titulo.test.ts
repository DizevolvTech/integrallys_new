import { describe, expect, it } from 'vitest'
import { MANUAL_TITULO_PADRAO, normalizarTituloManual, tituloManual } from './manual-titulo'

describe('título do Manual de Serviços', () => {
  it('sem título salvo usa o padrão', () => {
    expect(tituloManual(null)).toBe(MANUAL_TITULO_PADRAO)
    expect(tituloManual('   ')).toBe(MANUAL_TITULO_PADRAO)
  })
  it('título salvo aparece como a clínica escreveu', () => {
    expect(tituloManual('Contrato de Prestação de Serviços')).toBe(
      'Contrato de Prestação de Serviços',
    )
  })
  it('grava null quando vazio ou igual ao padrão e limpa espaços', () => {
    expect(normalizarTituloManual('')).toBeNull()
    expect(normalizarTituloManual(MANUAL_TITULO_PADRAO)).toBeNull()
    expect(normalizarTituloManual('  Termos   da  Clínica ')).toBe('Termos da Clínica')
    expect(normalizarTituloManual('x'.repeat(200))?.length).toBe(120)
  })
})

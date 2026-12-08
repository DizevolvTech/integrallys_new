import { describe, expect, it } from 'vitest'
import { aceitaObservacao, normalizarObservacao, OBSERVACAO_MAX } from './observacao'

describe('observação de documento emitido (#2623)', () => {
  it('declaração de comparecimento não aceita; os demais aceitam', () => {
    expect(aceitaObservacao('declaracao_comparecimento')).toBe(false)
    for (const slug of [
      'dieta',
      'encaminhamento',
      'procedimento_fototerapy',
      'procedimento_biomodulador',
    ]) {
      expect(aceitaObservacao(slug)).toBe(true)
    }
  })
  it('limpa espaços, vazio vira null e corta no máximo', () => {
    expect(normalizarObservacao('  seguiu a dieta  ')).toBe('seguiu a dieta')
    expect(normalizarObservacao('   ')).toBeNull()
    expect(normalizarObservacao(3)).toBeNull()
    expect(normalizarObservacao('x'.repeat(OBSERVACAO_MAX + 5))?.length).toBe(OBSERVACAO_MAX)
  })
})

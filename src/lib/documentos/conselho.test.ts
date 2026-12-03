import { describe, expect, it } from 'vitest'
import { conselhoComRegistro } from './conselho'

describe('conselhoComRegistro (#2250)', () => {
  it('junta o conselho e o número', () => {
    expect(conselhoComRegistro('CRTHE - BR', '168873BR')).toBe('CRTHE - BR 168873BR')
  })
  it('não repete o número que já está no conselho', () => {
    expect(conselhoComRegistro('CRM-SP 123456', '123456')).toBe('CRM-SP 123456')
  })
  it('sem número mantém o conselho; sem nada devolve null', () => {
    expect(conselhoComRegistro('CRM-SP 123456', null)).toBe('CRM-SP 123456')
    expect(conselhoComRegistro('', '')).toBeNull()
    expect(conselhoComRegistro(null, '999')).toBe('999')
  })
})

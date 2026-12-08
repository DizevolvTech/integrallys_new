import { describe, expect, it } from 'vitest'
import { bioimpedanciaDoFormulario, calcularImc, formatarMedida } from './bioimpedancia'

describe('bioimpedância (#2555)', () => {
  it('IMC pelo peso e altura em cm ou m', () => {
    expect(calcularImc('70', '175')).toBe(22.9)
    expect(calcularImc('70,5', '1,75')).toBe(23)
    expect(calcularImc('', '175')).toBeNull()
  })
  it('guarda só os números digitados, com vírgula ou ponto', () => {
    expect(bioimpedanciaDoFormulario({ gordura: '28,4', massa_muscular: '45.2', agua_corporal: '', proteina: 'abc' })).toEqual({
      gordura: 28.4,
      massa_muscular: 45.2,
    })
  })
  it('formata com a unidade', () => {
    expect(formatarMedida(28.4, '%')).toBe('28,4 %')
    expect(formatarMedida(9, 'nível')).toBe('9')
    expect(formatarMedida(null, 'kg')).toBe('—')
  })
})

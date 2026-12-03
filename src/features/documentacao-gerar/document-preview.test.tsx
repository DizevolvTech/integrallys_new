import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { DocumentPreview } from './document-preview'

const contexto = { cliente: null, agendamento: null, profissional: null, clinica: null } as never

function paragrafo(layout?: 'pagina_centrada') {
  const { container } = render(
    <DocumentPreview
      template={{
        conteudo: {
          ...(layout ? { layout } : {}),
          cabecalho: { titulo: 'DECLARAÇÃO DE COMPARECIMENTO', logo: false },
          secoes: [{ tipo: 'paragrafo', conteudo: '\n\n\n\n\n\n\n\n\n\n\n\n\n\nDeclaro, para os devidos fins...\n\n' }],
          rodape: { assinatura: true },
        },
      }}
      valores={{}}
      contexto={contexto}
    />,
  )
  return container.querySelector('main p')?.textContent ?? ''
}

describe('DocumentPreview (#2326)', () => {
  it('com layout de página, as linhas em branco do começo do modelo não empurram o texto', () => {
    expect(paragrafo('pagina_centrada')).toBe('Declaro, para os devidos fins...')
  })
  it('sem layout, o texto fica como a clínica digitou', () => {
    expect(paragrafo().startsWith('\n')).toBe(true)
  })
})

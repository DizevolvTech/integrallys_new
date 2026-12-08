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
  it('no formato da declaração (#2546), documento longo não é cortado no fim da folha', () => {
    const { container } = render(
      <DocumentPreview
        template={{ conteudo: { layout: 'pagina_centrada', cabecalho: { titulo: 'ANAMNESE', logo: false }, secoes: [{ tipo: 'paragrafo', conteudo: 'x' }], rodape: {} } }}
        valores={{}}
        contexto={contexto}
      />,
    )
    const folha = container.firstElementChild as HTMLElement
    expect(folha.style.overflow).toBe('')
    expect(folha.style.fontSize).toBe('15pt')
  })
  it('o protocolo continua numa folha só', () => {
    const { container } = render(
      <DocumentPreview
        template={{ conteudo: { layout: 'pagina_cheia', cabecalho: { titulo: 'PROTOCOLO', logo: false }, secoes: [], rodape: {} } }}
        valores={{}}
        contexto={contexto}
      />,
    )
    expect((container.firstElementChild as HTMLElement).style.overflow).toBe('hidden')
  })
})

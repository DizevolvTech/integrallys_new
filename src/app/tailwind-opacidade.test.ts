// @vitest-environment node
import postcss from 'postcss'
import tailwind from 'tailwindcss'
import { describe, expect, it } from 'vitest'
import config from '../../tailwind.config'

/**
 * #3037: com as cores do app como "var(--x)" o Tailwind não gerava as classes com opacidade
 * (dark:bg-app-bg-dark/30, border-app-border/70...) e o modo escuro ficava com o bg-white da
 * classe vizinha: caixas brancas com texto branco. Este teste falha se alguma cor do app voltar
 * a ser declarada sem suporte a opacidade.
 */
async function gerar(classes: string) {
  const result = await postcss([
    tailwind({ ...config, content: [{ raw: `<div class="${classes}"></div>`, extension: 'html' }] }),
  ]).process('@tailwind utilities;', { from: undefined })
  return result.css
}

describe('cores do app com opacidade', () => {
  it('gera as classes com /N usadas no modo escuro', async () => {
    const classes = [
      'dark:bg-app-bg-dark/30',
      'dark:bg-app-bg-dark/20',
      'dark:bg-app-card/5',
      'border-app-border/70',
      'dark:border-app-border-dark/70',
      'bg-app-primary/10',
      'text-app-danger-text/80',
    ]
    const css = await gerar(classes.join(' '))
    for (const classe of classes) {
      const seletor = classe.replace(/[:/]/g, (c) => `\\${c}`)
      expect(css, classe).toContain(seletor)
    }
    expect(css).toContain('color-mix(in srgb, var(--app-bg-dark)')
  })

  it('toda cor app-* do tema aceita opacidade', () => {
    const cores = (config.theme?.extend?.colors ?? {}) as Record<string, unknown>
    const doApp = Object.entries(cores).filter(([nome]) => nome.startsWith('app-'))
    expect(doApp.length).toBeGreaterThan(20)
    for (const [nome, valor] of doApp) expect(String(valor), nome).toContain('<alpha-value>')
  })

  it('texto na cor da marca usa a variável própria (clara no modo escuro)', async () => {
    const css = await gerar('text-app-primary')
    expect(css).toContain('var(--app-primary-text)')
  })
})

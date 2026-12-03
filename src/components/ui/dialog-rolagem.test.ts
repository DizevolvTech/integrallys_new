import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// #2237: pop-up mais alto que a tela precisa rolar com o mouse. A janela base (DialogContent) já rola;
// um className com overflow-hidden desliga isso, então só vale quando o corpo tem a própria rolagem
// (flex-1 + min-h-0 + overflow-y-auto), como no Ajuste de posologia.
function arquivosTsx(pasta: string): string[] {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((e) => {
    const caminho = join(pasta, e.name)
    if (e.isDirectory()) return arquivosTsx(caminho)
    return e.name.endsWith('.tsx') ? [caminho] : []
  })
}

function semRolagem(): string[] {
  const achados: string[] = []
  for (const arquivo of arquivosTsx('src')) {
    const fonte = readFileSync(arquivo, 'utf8')
    for (const m of fonte.matchAll(/<DialogContent\b([^>]*?)>/g)) {
      if (!/overflow-(y-)?hidden/.test(m[1])) continue
      const fim = fonte.indexOf('</DialogContent>', (m.index ?? 0) + m[0].length)
      const corpo = fonte.slice((m.index ?? 0) + m[0].length, fim)
      const corpoRola = [...corpo.matchAll(/className="([^"]*)"/g)].some(
        ([, c]) => /overflow-y-auto/.test(c) && /\bflex-1\b/.test(c) && /\bmin-h-0\b/.test(c),
      )
      if (!corpoRola) achados.push(arquivo)
    }
  }
  return achados
}

describe('pop-ups com barra de rolagem (#2237)', () => {
  it('nenhum DialogContent esconde a rolagem sem um corpo que role', () => {
    expect(semRolagem()).toEqual([])
  })
})

// #2325: o corpo do pop-up é filho de grid; sem min-w-0 ele cresce até a tabela mais larga e passa da tela a 390 px.
describe('pop-up no celular (#2325)', () => {
  it('a janela base deixa os filhos encolherem até a largura da tela', () => {
    expect(readFileSync('src/components/ui/dialog.tsx', 'utf8')).toMatch(/\[&>\*\]:min-w-0/)
  })
})

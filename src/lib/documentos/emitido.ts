import { conteudoDeTexto, LAYOUT_POR_DOCUMENTO, normalizarConteudo, SLUG_MODELO_POR_DOCUMENTO } from './atendimento'
import type { LayoutDocumento, TemplateConteudo } from './types'

/**
 * Diagramação A4 do modelo de onde o documento saiu (#2326): o texto gravado pelo atendimento não guarda o `layout`,
 * então a impressão pela recepção usa o do modelo (ou o padrão do tipo de documento, pelo slug).
 */
export function layoutDoModelo(modeloConteudo: unknown, slug?: string | null): LayoutDocumento | undefined {
  const doModelo = normalizarConteudo(modeloConteudo)?.layout
  if (doModelo) return doModelo
  if (!slug) return undefined
  const docId = Object.keys(SLUG_MODELO_POR_DOCUMENTO).find((id) => SLUG_MODELO_POR_DOCUMENTO[id].includes(slug))
  return docId ? LAYOUT_POR_DOCUMENTO[docId] : undefined
}

/**
 * Documento emitido → estrutura para o mesmo renderizador do preview. Há dois formatos gravados:
 * o do modelo preenchido (cabecalho/secoes/rodape) e o do atendimento ({ texto, cabecalho.titulo }).
 */
export function conteudoDoEmitido(raw: unknown, layoutModelo?: LayoutDocumento): TemplateConteudo | null {
  if (!raw || typeof raw !== 'object') return null
  const { texto } = raw as { texto?: unknown }
  const conteudo = normalizarConteudo(raw) ?? (typeof texto === 'string' && texto.trim() ? conteudoDeTexto(texto) : null)
  if (!conteudo || conteudo.layout || !layoutModelo) return conteudo
  return { ...conteudo, layout: layoutModelo }
}

/** Valores preenchidos (chave `valor` de cada seção gravada) indexados pela posição da seção. */
export function valoresDoEmitido(raw: unknown): Record<number, unknown> {
  const secoes = (raw as { secoes?: unknown })?.secoes
  const valores: Record<number, unknown> = {}
  if (!Array.isArray(secoes)) return valores
  secoes.forEach((secao, i) => {
    if (secao && typeof secao === 'object' && 'valor' in secao && secao.valor !== undefined) valores[i] = secao.valor
  })
  return valores
}

/** 'Encaminhamento - NAYADE ... - 23-11-2026.pdf': sem caracteres que o sistema de arquivos não aceita. */
export function nomeArquivoDocumento(titulo: string, paciente: string, geradoEm: string | Date): string {
  const data = new Date(geradoEm)
  const dia = Number.isNaN(data.getTime())
    ? ''
    : new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' })
        .format(data)
        .replace(/\//g, '-')
  const limpar = (t: string) => [...t].filter((c) => c.charCodeAt(0) >= 32).join('').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  const partes = [limpar(titulo) || 'Documento', limpar(paciente), dia].filter(Boolean)
  return `${partes.join(' - ').slice(0, 150)}.pdf`
}

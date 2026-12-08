'use client'

import { forwardRef, useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type {
  DocumentoTemplate,
  LayoutDocumento,
  Secao,
  SecaoChecklist,
  SecaoCheckboxGrupo,
  SecaoCheckboxLista,
  SecaoCampoData,
  SecaoCampoNumero,
  SecaoCampoTexto,
  SecaoCampoTextoLongo,
  SecaoParagrafo,
} from '@/lib/documentos'
import { resolverVariaveisEmTexto } from '@/lib/documentos'
import type {
  PreenchimentoContexto,
  ValoresForm,
  ValorChecklist,
  ValorCheckboxGrupo,
  ValorCheckboxLista,
} from './types'

interface Props {
  template: Pick<DocumentoTemplate, 'conteudo'>
  valores: ValoresForm
  contexto: PreenchimentoContexto
  /** Imagem da assinatura manuscrita (atendimento): aparece acima da linha do profissional. */
  assinaturaUrl?: string | null
}

export const DocumentPreview = forwardRef<HTMLDivElement, Props>(function DocumentPreview(
  { template, valores, contexto, assinaturaUrl },
  ref,
) {
  const corPrimaria = contexto.clinica?.cor_primaria ?? '#111827'

  const resolve = useMemo(
    () =>
      (text: string) =>
        resolverVariaveisEmTexto(text, {
          cliente: contexto.cliente,
          agendamento: contexto.agendamento,
          profissional: contexto.profissional,
          clinica: contexto.clinica,
          agora: new Date(),
        }),
    [contexto],
  )

  const layout = template.conteudo.layout
  // No formato da declaração (#2546), documento que passa de uma folha (anamnese com muitas perguntas) diminui a letra
  // aos poucos até caber na A4, mantendo o mesmo desenho; abaixo do mínimo, continua na folha seguinte.
  const [escala, setEscala] = useState(1)
  const pagina = useMemo(() => (layout ? escalarLayout(ESTILO_LAYOUT[layout], escala) : null), [layout, escala])
  const folha = useRef<HTMLDivElement | null>(null)
  const ligarRef = useCallback(
    (el: HTMLDivElement | null) => {
      folha.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [ref],
  )
  // biome-ignore lint/correctness/useExhaustiveDependencies: volta ao tamanho cheio quando o conteúdo muda e mede de novo.
  useLayoutEffect(() => setEscala(1), [template, valores, contexto])
  useLayoutEffect(() => {
    const el = folha.current
    if (!el || !pagina || pagina.folhaUnica || escala <= ESCALA_MINIMA) return
    if (el.scrollHeight > ALTURA_A4_PX + 1) setEscala((e) => Math.max(ESCALA_MINIMA, Math.round((e - 0.05) * 100) / 100))
  })

  return (
    <div
      ref={ligarRef}
      className="document-preview bg-white text-black mx-auto"
      style={{
        width: '210mm',
        minHeight: '297mm',
        boxSizing: 'border-box',
        padding: '18mm',
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: '11pt',
        lineHeight: 1.5,
        color: '#1f2937',
        // #2326: sem layout próprio, a assinatura vai para o pé da folha (o documento não fica todo no terço de cima).
        display: 'flex',
        flexDirection: 'column',
        ...(pagina ? { fontSize: pagina.fonte, lineHeight: pagina.altura } : {}),
        // Folha única só no layout que cabe numa página; no da declaração (#2546), documento longo continua na folha seguinte.
        ...(pagina?.folhaUnica ? { height: '297mm', overflow: 'hidden' } : {}),
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          paddingBottom: '12px',
          borderBottom: `2px solid ${corPrimaria}`,
          marginBottom: '18px',
        }}
      >
        {template.conteudo.cabecalho.logo && contexto.clinica?.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={contexto.clinica.logo_url}
            alt="Logo"
            style={{ height: '56px', width: 'auto', objectFit: 'contain' }}
          />
        )}
        <div>
          <h1 style={{ color: corPrimaria, fontSize: pagina ? pagina.titulo : '16pt', fontWeight: 700, margin: 0 }}>
            {resolve(template.conteudo.cabecalho.titulo)}
          </h1>
          {contexto.clinica?.nome && (
            <div style={{ fontSize: '10pt', color: '#6b7280' }}>{contexto.clinica.nome}</div>
          )}
        </div>
      </header>

      <main style={pagina?.corpo ?? { marginBottom: '28px' }}>
        {template.conteudo.secoes.map((secao, index) => (
          <SecaoRenderer key={index} secao={secao} valor={valores[index]} resolve={resolve} pagina={pagina} ultimo={index === template.conteudo.secoes.length - 1} />
        ))}
      </main>

      <footer style={{ marginTop: pagina ? 0 : 'auto', paddingTop: '16px', borderTop: '1px solid #e5e7eb' }}>
        {template.conteudo.rodape.assinatura && (
          <div style={{ margin: '32px 0', textAlign: 'center' }}>
            {assinaturaUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={assinaturaUrl}
                alt="Assinatura"
                style={{ height: '56px', width: 'auto', objectFit: 'contain', margin: '0 auto', filter: 'grayscale(1)' }}
              />
            )}
            <div
              style={{
                borderTop: '1px solid #374151',
                width: '240px',
                margin: '0 auto 6px',
              }}
            />
            <div style={{ fontSize: '10pt' }}>
              {resolve('#PROFISSIONAL_NOME#') || 'Profissional responsável'}
            </div>
            {template.conteudo.rodape.conselho && resolve('#PROFISSIONAL_CONSELHO#') && (
              <div style={{ fontSize: '9pt', color: '#6b7280' }}>
                {resolve('#PROFISSIONAL_CONSELHO#')}
              </div>
            )}
          </div>
        )}

        {template.conteudo.rodape.texto_fixo && (
          <p style={{ fontSize: '9pt', color: '#6b7280', fontStyle: 'italic', marginBottom: '10px' }}>
            {resolve(template.conteudo.rodape.texto_fixo)}
          </p>
        )}

        {template.conteudo.rodape.dados_clinica && (
          <div style={{ fontSize: '8pt', color: '#6b7280', textAlign: 'center' }}>
            {[
              contexto.clinica?.endereco,
              contexto.clinica?.cep,
              contexto.clinica?.cidade_uf,
              contexto.clinica?.telefone,
            ]
              .filter((entry): entry is string => Boolean(entry && entry.trim()))
              .join(' · ')}
          </div>
        )}
      </footer>
    </div>
  )
})

type EstiloLayout = {
  titulo: string
  fonte: string
  altura: number
  espaco: string
  /** Tamanho do rótulo e do valor dos campos. */
  rotulo: string
  campo: string
  /** Corta o que passar de uma folha (o protocolo é feito para caber numa página só). */
  folhaUnica: boolean
  corpo: CSSProperties
}

const ESTILO_LAYOUT: Record<LayoutDocumento, EstiloLayout> = {
  // Formato da Declaração de Comparecimento, usado em todo documento impresso pela recepção (#2546): corpo no meio da
  // folha, entre o título e a assinatura; rótulos e valores no mesmo tamanho do texto.
  pagina_centrada: { titulo: '20pt', fonte: '15pt', altura: 2, espaco: '16mm', rotulo: '15pt', campo: '15pt', folhaUnica: false, corpo: { flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' } },
  pagina_cheia: { titulo: '20pt', fonte: '16pt', altura: 1.7, espaco: '10mm', rotulo: '17pt', campo: '16pt', folhaUnica: true, corpo: { flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', padding: '6mm 0' } },
}

/** 297 mm em px de tela (96 dpi). */
const ALTURA_A4_PX = (297 / 25.4) * 96
const ESCALA_MINIMA = 0.6

function escalarLayout(base: EstiloLayout, escala: number): EstiloLayout {
  if (escala >= 1) return base
  const t = (v: string, f = escala) => v.replace(/^([\d.]+)/, (n) => String(Math.round(Number(n) * f * 10) / 10))
  return {
    ...base,
    titulo: t(base.titulo),
    fonte: t(base.fonte),
    rotulo: t(base.rotulo),
    campo: t(base.campo),
    // O espaço entre os blocos encolhe antes (e mais) que a letra: é ele que mais ocupa a folha num formulário longo.
    espaco: t(base.espaco, escala ** 4),
    altura: Math.max(1.4, Math.round(base.altura * escala * 100) / 100),
  }
}

function SecaoRenderer({
  secao,
  valor,
  resolve,
  pagina,
  ultimo,
}: {
  secao: Secao
  valor: unknown
  resolve: (text: string) => string
  /** Documento com layout de página: tamanhos maiores e espaçamento fixo entre os blocos. */
  pagina: EstiloLayout | null
  ultimo: boolean
}) {
  const compacto = pagina !== null
  const labelStyle = { fontSize: pagina ? pagina.rotulo : '10pt', fontWeight: 600, color: '#374151', marginBottom: compacto ? '8px' : '4px' }
  const blockStyle = { marginBottom: pagina && !ultimo ? pagina.espaco : '14px' }
  const campoPt = pagina ? pagina.campo : '11pt'

  switch (secao.tipo) {
    case 'paragrafo': {
      const s = secao as SecaoParagrafo
      // Com layout de página, as linhas em branco que a cliente digitava antes ou depois do texto não contam (#2326:
      // as 14 do começo da declaração empurravam o texto para baixo e cortavam o endereço no pé da folha).
      const texto = compacto ? resolve(s.conteudo).replace(/^\s*\n/, '').trimEnd() : resolve(s.conteudo)
      return <p style={{ ...(compacto ? { margin: 0 } : {}), ...blockStyle, textAlign: 'justify', whiteSpace: 'pre-wrap' }}>{texto}</p>
    }

    case 'campo_data':
    case 'campo_texto':
    case 'campo_numero': {
      const s = secao as SecaoCampoData | SecaoCampoTexto | SecaoCampoNumero
      const valorFinal = (typeof valor === 'string' && valor.trim() !== '')
        ? valor
        : 'valor_padrao' in s && s.valor_padrao
        ? resolve(s.valor_padrao)
        : '____________'
      return (
        <div style={blockStyle}>
          <div style={labelStyle}>{s.label}</div>
          <div style={{ fontSize: campoPt }}>{valorFinal}</div>
        </div>
      )
    }

    case 'campo_texto_longo': {
      const s = secao as SecaoCampoTextoLongo
      const valorFinal =
        (typeof valor === 'string' && valor.trim() !== '')
          ? valor
          : s.valor_padrao
          ? resolve(s.valor_padrao)
          : ''
      return (
        <div style={blockStyle}>
          <div style={labelStyle}>{s.label}</div>
          <div style={{ fontSize: campoPt, whiteSpace: 'pre-wrap', minHeight: '1.5em' }}>
            {valorFinal || '____________________________________________'}
          </div>
        </div>
      )
    }

    case 'checklist': {
      const s = secao as SecaoChecklist
      const respostas = (valor as ValorChecklist | undefined) ?? {}
      return (
        <div style={blockStyle}>
          <div style={labelStyle}>{s.label}</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: compacto ? campoPt : '10pt' }}>
            <tbody>
              {s.itens.map((item, idx) => {
                const resp = respostas[idx]
                return (
                  <tr key={idx}>
                    <td style={{ padding: '2px 6px 2px 0', width: '60%' }}>{item.label}</td>
                    <td style={{ padding: '2px 6px' }}>
                      {resp?.sim ? '☒ Sim' : '☐ Sim'} &nbsp; {resp?.sim === false ? '☒ Não' : '☐ Não'}
                    </td>
                    <td style={{ padding: '2px 0', fontStyle: 'italic', color: '#4b5563' }}>
                      {item.com_obs && resp?.obs ? `${item.obs_label ?? 'Obs.:'} ${resp.obs}` : ''}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )
    }

    case 'checkbox_lista': {
      const s = secao as SecaoCheckboxLista
      const marcados = new Set<number>((valor as ValorCheckboxLista | undefined) ?? [])
      return (
        <div style={blockStyle}>
          <div style={labelStyle}>{s.label}</div>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: campoPt }}>
            {s.itens.map((item, idx) => (
              <li key={idx} style={{ padding: '2px 0' }}>
                {marcados.has(idx) ? '☒' : '☐'} {item}
              </li>
            ))}
          </ul>
        </div>
      )
    }

    case 'checkbox_grupo': {
      const s = secao as SecaoCheckboxGrupo
      const selecionados = new Set<number>((valor as ValorCheckboxGrupo | undefined) ?? [])
      return (
        <div style={blockStyle}>
          <div style={labelStyle}>{s.label}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: compacto ? '10px 24px' : '8px 16px', fontSize: campoPt }}>
            {s.opcoes.map((opcao, idx) => (
              <span key={idx}>
                {selecionados.has(idx) ? '☒' : '☐'} {opcao}
              </span>
            ))}
          </div>
        </div>
      )
    }
  }
}

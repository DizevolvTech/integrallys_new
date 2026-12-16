import { gerarParcelas, isIsoDate, type ParcelaGerada } from './financeiro-parcelas'

export type NovoLancamentoValidado = {
  emissao: string
  vencimento: string
  parcelas: ParcelaGerada[]
  numeroDocumento: string | null
  categoriaDreId: string | null
  vinculos: { pacienteId: string | null; profissionalId: string | null; procedimentoId: string | null }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function uuidOuNulo(valor: unknown): string | null {
  return typeof valor === 'string' && UUID.test(valor) ? valor : null
}

/**
 * Campos do "Novo recebimento" / "Nova despesa": emissão (hoje se vazia), vencimento
 * (igual à emissão se vazio), nº do documento, categoria de DRE, vínculos e parcelamento.
 * Quando há `numeroParcelas` > 1 o valor informado é o TOTAL e é dividido em parcelas mensais.
 */
export function validarNovoLancamento(
  body: Record<string, unknown>,
  hoje: string,
): { ok: true; data: NovoLancamentoValidado } | { ok: false; error: string; code: string } {
  const emissao = body.dataEmissao ? body.dataEmissao : hoje
  if (!isIsoDate(emissao)) return { ok: false, error: 'Data de emissão inválida', code: 'INVALID_EMISSAO' }
  const vencimento = body.vencimento ? body.vencimento : emissao
  if (!isIsoDate(vencimento)) return { ok: false, error: 'Data de vencimento inválida', code: 'INVALID_VENCIMENTO' }

  const solicitadas = body.numeroParcelas == null ? 1 : Number(body.numeroParcelas)
  if (!Number.isInteger(solicitadas) || solicitadas < 1 || solicitadas > 60) {
    return { ok: false, error: 'Número de parcelas inválido (1 a 60)', code: 'INVALID_PARCELAS' }
  }
  const valor = Number(body.valor)
  if (!Number.isFinite(valor) || valor <= 0) {
    return { ok: false, error: 'Valor inválido para lançamento', code: 'INVALID_FINANCEIRO_VALUE' }
  }

  const numeroDocumento =
    typeof body.numeroDocumento === 'string' && body.numeroDocumento.trim()
      ? body.numeroDocumento.trim().slice(0, 60)
      : null

  const parcelas = gerarParcelas({ valorTotal: valor, parcelas: solicitadas, primeiroVencimento: vencimento })
  // #3170: "Gerar parcelas" deixa ajustar o vencimento de cada parcela antes de salvar.
  if (body.vencimentosParcelas != null) {
    const lista = body.vencimentosParcelas
    if (!Array.isArray(lista) || lista.length !== parcelas.length || !lista.every(isIsoDate)) {
      return { ok: false, error: 'Vencimento de parcela inválido', code: 'INVALID_VENCIMENTO_PARCELA' }
    }
    lista.forEach((data, index) => {
      parcelas[index].vencimento = data
    })
  }

  return {
    ok: true,
    data: {
      emissao,
      vencimento: parcelas[0].vencimento,
      parcelas,
      numeroDocumento,
      categoriaDreId: uuidOuNulo(body.categoriaDreId),
      vinculos: {
        pacienteId: uuidOuNulo(body.pacienteId),
        profissionalId: uuidOuNulo(body.profissionalId),
        procedimentoId: uuidOuNulo(body.procedimentoId),
      },
    },
  }
}

/**
 * Data do lançamento vinda da tela (#3170): ISO, aaaa-mm-dd ou dd/mm/aaaa [hh:mm] (formato que a lista
 * mostra). Data que não dá para ler devolve undefined, e a gravação mantém a data que já está no banco;
 * antes, new Date('15/11/2026 10:00').toISOString() lançava erro e o Marcar como pago dava Erro 500.
 */
export function dataLancamentoDoCorpo(valor: unknown): string | undefined {
  if (typeof valor !== 'string' || !valor.trim()) return undefined
  const texto = valor.trim()
  const br = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[ ,T]+(\d{2}):(\d{2}))?/)
  if (br) {
    const [, dia, mes, ano, hora = '12', minuto = '00'] = br
    if (!isIsoDate(`${ano}-${mes}-${dia}`)) return undefined
    return new Date(`${ano}-${mes}-${dia}T${hora}:${minuto}:00-03:00`).toISOString()
  }
  if (isIsoDate(texto)) return new Date(`${texto}T12:00:00-03:00`).toISOString()
  const data = new Date(texto)
  return Number.isNaN(data.getTime()) ? undefined : data.toISOString()
}

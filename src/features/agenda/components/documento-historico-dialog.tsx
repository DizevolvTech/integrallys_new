'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import type { HistoricoDocumentoItem } from '@/contexts/atendimento-context'
import { DocumentPreview } from '@/features/documentacao-gerar/document-preview'
import type { PreenchimentoContexto, ValoresForm } from '@/features/documentacao-gerar/types'
import { useApi } from '@/hooks/use-api'
import type { TemplateConteudo } from '@/lib/documentos'
import { OBSERVACAO_MAX } from '@/lib/documentos/observacao'
import { formatarDataHoraClinica } from '@/lib/fuso-clinica'

const A4_LARGURA_PX = 794

interface DocumentoPronto {
  titulo: string
  conteudo: TemplateConteudo
  valores: ValoresForm
  contexto: PreenchimentoContexto
  assinaturaUrl: string | null
}

interface Props {
  documento: HistoricoDocumentoItem | null
  onClose: () => void
  onObservacaoSalva: (id: string, observacao: string | null) => void
}

/**
 * #2623: no Histórico de Consultas Anteriores, o olho abre o documento emitido como ele saiu para o paciente e,
 * abaixo, a observação do especialista (exceto na declaração de comparecimento, que é só para ver).
 */
export function DocumentoHistoricoDialog({ documento, onClose, onObservacaoSalva }: Props) {
  const api = useApi()
  const [pronto, setPronto] = useState<DocumentoPronto | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [areaEl, setAreaEl] = useState<HTMLDivElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const id = documento?.id ?? null

  useEffect(() => {
    if (!id) return
    let ativo = true
    setPronto(null)
    setErro(null)
    api
      .get<{ data: DocumentoPronto }>(`/api/documentos/emitidos/${id}`)
      .then((res) => ativo && setPronto(res.data))
      .catch(
        (err) =>
          ativo &&
          setErro(err instanceof Error ? err.message : 'Não foi possível abrir o documento'),
      )
    return () => {
      ativo = false
    }
  }, [api, id])

  useEffect(() => {
    setTexto(documento?.observacao ?? '')
  }, [documento?.id, documento?.observacao])

  // A folha A4 tem largura fixa; no celular ela aparece reduzida para caber, sem rolagem lateral.
  useEffect(() => {
    if (!areaEl) return
    const ajustar = () => setZoom(Math.min(1, (areaEl.clientWidth - 24) / A4_LARGURA_PX))
    ajustar()
    const obs = new ResizeObserver(ajustar)
    obs.observe(areaEl)
    return () => obs.disconnect()
  }, [areaEl])

  const salvar = async () => {
    if (!documento || salvando) return
    setSalvando(true)
    try {
      const res = await api.put<{ data: { observacao: string | null } }>(
        `/api/documentos/emitidos/${documento.id}/observacao`,
        { observacao: texto },
      )
      onObservacaoSalva(documento.id, res.data.observacao)
      toast.success(res.data.observacao ? 'Observação salva' : 'Observação removida')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível salvar a observação')
    } finally {
      setSalvando(false)
    }
  }

  const mudou = texto.trim() !== (documento?.observacao ?? '').trim()

  return (
    <Dialog open={!!documento} onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent
        size="xl"
        className="flex max-h-[92vh] flex-col gap-0 p-0 border-none bg-app-bg dark:bg-app-card-dark"
      >
        <div className="border-b border-app-border bg-app-card p-4 dark:border-app-border-dark dark:bg-app-card-dark">
          <DialogTitle className="text-lg font-normal text-app-text-primary dark:text-white">
            {documento?.titulo}
          </DialogTitle>
          <DialogDescription className="text-xs text-app-text-muted">
            {documento ? `Emitido em ${formatarDataHoraClinica(documento.geradoEm)}` : ''}
          </DialogDescription>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div ref={setAreaEl} className="bg-app-bg-secondary p-3 dark:bg-app-hover/20 sm:p-6">
            {!pronto && !erro && (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-app-text-muted">
                <Loader2 className="h-4 w-4 animate-spin" /> Abrindo documento…
              </div>
            )}
            {erro && <p className="py-16 text-center text-sm text-red-600">{erro}</p>}
            {pronto && (
              <div
                className="mx-auto w-fit"
                style={{ zoom }}
                data-testid="documento-historico-folha"
              >
                <DocumentPreview
                  template={{ conteudo: pronto.conteudo }}
                  valores={pronto.valores}
                  contexto={pronto.contexto}
                  assinaturaUrl={pronto.assinaturaUrl}
                />
              </div>
            )}
          </div>
          {documento?.aceitaObservacao !== false && (
            <div className="space-y-2 border-t border-app-border bg-app-card p-4 dark:border-app-border-dark dark:bg-app-card-dark">
              <label
                htmlFor="observacao-documento"
                className="text-sm text-app-text-primary dark:text-white"
              >
                Observação do especialista
              </label>
              <Textarea
                id="observacao-documento"
                value={texto}
                maxLength={OBSERVACAO_MAX}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Ex.: paciente conseguiu seguir o plano? O que mudar?"
                className="min-h-[96px]"
              />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-app-border bg-app-card p-4 dark:border-app-border-dark dark:bg-app-card-dark">
          <Button
            variant="outline"
            onClick={onClose}
            className="h-11 rounded-full px-6 font-normal"
          >
            Fechar
          </Button>
          {documento?.aceitaObservacao !== false && (
            <Button
              onClick={() => void salvar()}
              disabled={!mudou || salvando}
              className="h-11 rounded-full bg-app-primary px-6 font-normal text-white hover:bg-app-primary-hover"
            >
              {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar observação
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

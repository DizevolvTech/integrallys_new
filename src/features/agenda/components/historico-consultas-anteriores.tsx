'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp, ClipboardList, Eye, FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAtendimento } from '@/contexts/atendimento-context'
import type { HistoricoDocumentoItem, HistoricoItem } from '@/contexts/atendimento-context'
import { DocumentoHistoricoDialog } from './documento-historico-dialog'
import { formatarDataHoraClinica, hojeIsoClinica } from '@/lib/fuso-clinica'

/**
 * Histórico de Consultas Anteriores do atendimento (#2242): fica na etapa Anamnese, logo depois de
 * Data, Peso e Altura. O especialista vê só as consultas dele (filtro no /api/atendimento/historico).
 */
export function HistoricoConsultasAnteriores() {
  const { historicoAtendimentos: todas } = useAtendimento()
  // A consulta de hoje é a que está sendo feita: não entra entre as anteriores.
  const hoje = hojeIsoClinica().split('-').reverse().join('/')
  const historicoAtendimentos = todas.filter((c) => c.date !== hoje)
  const [expandedDate, setExpandedDate] = useState<string | null>(null)
  const [documentoAberto, setDocumentoAberto] = useState<HistoricoDocumentoItem | null>(null)
  // Observação salva no pop-up aparece na lista sem recarregar o atendimento.
  const [observacoes, setObservacoes] = useState<Record<string, string | null>>({})
  const comObservacao = (doc: HistoricoDocumentoItem): HistoricoDocumentoItem =>
    doc.id in observacoes ? { ...doc, observacao: observacoes[doc.id] } : doc

  return (
    <>
      {/* Historical consultations */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-normal text-app-text-primary dark:text-white">Histórico de Consultas Anteriores</h3>
          <Badge className="bg-app-primary dark:bg-blue-900/40 dark:text-[var(--app-info-text)] text-white border-0 font-normal px-3 py-1 rounded-full">
            {historicoAtendimentos.length} consultas
          </Badge>
        </div>
        <div className="space-y-4">
          {historicoAtendimentos.length === 0 && (
            <div className="rounded-[12px] border border-dashed border-app-border dark:border-app-border-dark p-8 text-center text-sm text-app-text-muted">
              Nenhuma consulta anterior registrada
            </div>
          )}
          {historicoAtendimentos.map((consulta: HistoricoItem) => (
            <div
              key={consulta.date}
              className="bg-app-card dark:bg-app-card-dark border border-app-border dark:border-app-border-dark rounded-integrallys-lg overflow-hidden"
            >
              <div
                className="p-6 flex items-center justify-between cursor-pointer hover:bg-app-bg-secondary dark:hover:bg-app-hover"
                onClick={() => setExpandedDate(expandedDate === consulta.date ? null : consulta.date)}
              >
                <div>
                  <p className="font-normal text-app-text-primary dark:text-white text-lg">
                    {consulta.anamneseType === 'reconsulta' ? 'Reconsulta' : 'Consulta'} — {consulta.date}
                  </p>
                  <p className="text-app-text-muted text-sm">{consulta.doctor}</p>
                  {consulta.prescricoes.length > 0 && (
                    <p className="text-app-text-muted text-xs mt-1">
                      Produtos:{' '}
                      {consulta.prescricoes
                        .map((item) => (item.posologia ? `${item.produto} (${item.posologia.replace(/\s*\n\s*/g, ' / ')})` : item.produto))
                        .join(' · ')}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 text-app-text-muted text-sm">
                  Ver detalhes
                  {expandedDate === consulta.date ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
              </div>
              {expandedDate === consulta.date && (
                <div className="px-6 pb-6 pt-0 space-y-6 border-t border-app-border dark:border-app-border-dark">
                  <div className="mt-6">
                    <div className="flex items-center gap-2 mb-4">
                      <ClipboardList className="h-4 w-4 text-app-text-muted" />
                      <h4 className="font-normal text-app-text-primary dark:text-white/80">
                        Anamnese — {consulta.anamneseType === 'reconsulta' ? 'Reconsulta' : 'Consulta (Primeira Vez)'}
                      </h4>
                    </div>
                    <div className="pl-6 space-y-4">
                      <div className="flex gap-12 text-app-text-secondary dark:text-white/60">
                        <span>Peso: <span className="text-app-text-primary dark:text-white font-normal">{consulta.anamnese.weight ? `${consulta.anamnese.weight} kg` : '-'}</span></span>
                        <span>Altura: <span className="text-app-text-primary dark:text-white font-normal">{consulta.anamnese.height ? `${consulta.anamnese.height} cm` : '-'}</span></span>
                      </div>
                      <div>
                        <p className="text-app-text-muted text-sm mb-1">Queixa Principal:</p>
                        <p className="text-app-text-primary dark:text-white">{consulta.anamnese.queixa || 'Não registrada'}</p>
                      </div>
                      {consulta.anamnese.historicos.length > 0 && (
                        <div>
                          <p className="text-app-text-muted text-sm mb-2">Históricos:</p>
                          <div className="space-y-2">
                            {consulta.anamnese.historicos.map((hist, idx) => (
                              <div key={idx} className="flex items-start gap-2">
                                <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-app-primary shrink-0" />
                                <span className="text-app-text-primary dark:text-white">
                                  {hist.label}: <span className="font-normal">{hist.value}</span>
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      <div>
                        <p className="text-app-text-muted text-sm mb-1">Diagnose:</p>
                        <p className="text-app-text-primary dark:text-white">{consulta.anamnese.diagnose || 'Não registrada'}</p>
                      </div>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-normal text-app-text-primary dark:text-white/80 mb-3">Prontuário / Evolução</h4>
                    <div className="bg-app-bg-secondary/50 dark:bg-app-card-dark/50 p-4 rounded-integrallys text-app-text-primary dark:text-white">
                      {consulta.evolucao || 'Sem evolução registrada'}
                    </div>
                  </div>
                  {consulta.prescricoes.length > 0 && (
                    <div>
                      <h4 className="font-normal text-app-text-primary dark:text-white/80 mb-3">Prescrições ({consulta.prescricoes.length})</h4>
                      <div className="space-y-2">
                        {consulta.prescricoes.map((item, idx) => {
                          const titulo = item.quantidade > 1
                            ? `${item.quantidade}× ${item.produto}`
                            : item.produto
                          return (
                            <div key={idx} className="bg-app-card dark:bg-app-card-dark border border-app-border dark:border-app-border-dark p-4 rounded-integrallys">
                              <div className="flex items-start justify-between gap-3">
                                <p className="font-normal text-app-text-primary dark:text-white">{titulo}</p>
                                {item.valorUnitario != null && (
                                  <span className="text-xs text-app-text-muted whitespace-nowrap">
                                    {item.valorUnitario.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-app-text-muted mt-1">
                                <span className="font-medium">Forma de uso:</span>
                                <span className="block whitespace-pre-line">
                                  {item.posologia || 'Não informada nesta consulta'}
                                </span>
                              </p>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                  {consulta.documentos && consulta.documentos.length > 0 && (
                    <div>
                      <h4 className="font-normal text-app-text-primary dark:text-white/80 mb-3">
                        Documentos emitidos ({consulta.documentos.length})
                      </h4>
                      <div className="space-y-2">
                        {consulta.documentos.map((original) => {
                          const doc = comObservacao(original)
                          return (
                            <div
                              key={doc.id}
                              className="bg-app-card dark:bg-app-card-dark border border-app-border dark:border-app-border-dark p-4 rounded-integrallys"
                            >
                              <div className="flex items-center gap-3">
                                <FileText className="h-4 w-4 shrink-0 text-app-text-secondary dark:text-white/70" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-app-text-primary dark:text-white break-words">{doc.titulo}</p>
                                  <p className="text-xs text-app-text-muted">{formatarDataHoraClinica(doc.geradoEm)}</p>
                                </div>
                                {doc.pdfUrl && (
                                  <a
                                    href={doc.pdfUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-app-primary hover:underline"
                                  >
                                    Abrir PDF
                                  </a>
                                )}
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-11 w-11 shrink-0 sm:h-9 sm:w-9"
                                  title="Visualizar documento"
                                  aria-label={`Visualizar ${doc.titulo}`}
                                  onClick={() => setDocumentoAberto(doc)}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </div>
                              {doc.observacao && (
                                <p className="mt-2 whitespace-pre-line break-words pl-7 text-xs text-app-text-secondary dark:text-white/70">
                                  <span className="font-medium">Observação:</span> {doc.observacao}
                                </p>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <DocumentoHistoricoDialog
        documento={documentoAberto ? comObservacao(documentoAberto) : null}
        onClose={() => setDocumentoAberto(null)}
        onObservacaoSalva={(id, observacao) => setObservacoes((atual) => ({ ...atual, [id]: observacao }))}
      />
    </>
  )
}

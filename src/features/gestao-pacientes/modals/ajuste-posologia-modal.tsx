'use client'

import { ArrowLeftRight, Pill, Plus, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useApi } from '@/hooks/use-api'
import { formatarDataHoraClinica } from '@/lib/fuso-clinica'
import { type ItemAjustavel, MAX_OBSERVACOES, MAX_POSOLOGIA, type TipoAjusteItem } from '@/lib/posologia-ajuste'
import type { Patient } from '@/types/patient'

interface AjustePosologiaModalProps {
  isOpen: boolean
  onClose: () => void
  paciente: Patient | null
}

interface ProdutoEstoque {
  id: string
  nome: string
  categoria: string
}

interface AjusteSalvo {
  id: string
  data: string
  por: string
  observacoes: string
  itens: Array<{ tipo: TipoAjusteItem; produto: string; produtoAnterior: string | null; posologia: string }>
}

interface RespostaPosologia {
  data: ItemAjustavel[]
  produtos?: ProdutoEstoque[]
  historico?: AjusteSalvo[]
}

interface Troca {
  produtoId: string
  posologia: string
}

interface Inclusao extends Troca {
  id: number
}

const PLACEHOLDER_FORMA = 'Ex.: 1 cápsula 2x ao dia'

function dataBr(iso: string): string {
  const [ano, mes, dia] = iso.split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : '—'
}

function origemTexto(item: ItemAjustavel): string {
  if (item.origem === 'incluido') return `Incluído no ajuste de ${dataBr(item.dataPrescricao)}`
  if (item.origem === 'substituido') {
    return `No lugar de ${item.substituiu ?? 'outro produto'} desde ${dataBr(item.dataPrescricao)}`
  }
  return `Prescrito em ${dataBr(item.dataPrescricao)}`
}

function linhaHistorico(it: AjusteSalvo['itens'][number]): string {
  if (it.tipo === 'incluido') return `Incluído: ${it.produto} — ${it.posologia}`
  if (it.tipo === 'substituido') return `Trocado: ${it.produtoAnterior ?? '—'} por ${it.produto} — ${it.posologia}`
  return `${it.produto}: ${it.posologia}`
}

export function AjustePosologiaModal({ isOpen, onClose, paciente }: AjustePosologiaModalProps) {
  const api = useApi()
  const [itens, setItens] = useState<ItemAjustavel[]>([])
  const [produtos, setProdutos] = useState<ProdutoEstoque[]>([])
  const [historico, setHistorico] = useState<AjusteSalvo[]>([])
  const [novas, setNovas] = useState<Record<string, string>>({})
  const [trocas, setTrocas] = useState<Record<string, Troca>>({})
  const [inclusoes, setInclusoes] = useState<Inclusao[]>([])
  const [observacoes, setObservacoes] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const pacienteId = paciente?.id ? String(paciente.id) : null

  useEffect(() => {
    if (!isOpen || !pacienteId) return
    let ativo = true
    setIsLoading(true)
    setErro(null)
    setNovas({})
    setTrocas({})
    setInclusoes([])
    setObservacoes('')
    api
      .get<RespostaPosologia>(`/api/pacientes/posologia?pacienteId=${encodeURIComponent(pacienteId)}`)
      .then((res) => {
        if (!ativo) return
        setItens(res.data)
        setProdutos(res.produtos ?? [])
        setHistorico(res.historico ?? [])
      })
      .catch((err) => {
        if (!ativo) return
        setItens([])
        setErro(err instanceof Error ? err.message : 'Não foi possível carregar os produtos.')
      })
      .finally(() => ativo && setIsLoading(false))
    return () => {
      ativo = false
    }
  }, [api, isOpen, pacienteId])

  const opcoesProduto = useMemo(() => produtos.map((p) => ({ value: p.id, label: p.nome })), [produtos])
  // Produtos que já estão (ou vão ficar) na lista não aparecem para incluir ou trocar.
  const ocupados = useMemo(() => {
    const ids = new Set(itens.filter((i) => !trocas[i.chave]).map((i) => i.produtoId ?? i.chave))
    for (const t of Object.values(trocas)) if (t.produtoId) ids.add(t.produtoId)
    for (const i of inclusoes) if (i.produtoId) ids.add(i.produtoId)
    return ids
  }, [itens, trocas, inclusoes])
  const opcoesLivres = (atual: string) => opcoesProduto.filter((o) => o.value === atual || !ocupados.has(o.value))

  const alterados = itens.filter((item) => {
    if (trocas[item.chave]) return false
    const nova = (novas[item.chave] ?? '').trim()
    return nova !== '' && nova !== item.posologia
  })
  const trocasPreenchidas = Object.entries(trocas).filter(([, t]) => t.produtoId && t.posologia.trim())
  const inclusoesPreenchidas = inclusoes.filter((i) => i.produtoId && i.posologia.trim())
  const incompletas =
    Object.values(trocas).some((t) => !t.produtoId || !t.posologia.trim()) ||
    inclusoes.some((i) => !i.produtoId || !i.posologia.trim())
  // Troca ou inclusão começada conta como alteração: o Salvar fica ativo e explica o que falta.
  const comecadas = Object.values(trocas).some((t) => t.produtoId || t.posologia.trim()) || inclusoes.some((i) => i.produtoId || i.posologia.trim())
  const temAlteracao =
    alterados.length + trocasPreenchidas.length + inclusoesPreenchidas.length > 0 || observacoes.trim() !== '' || comecadas

  const iniciarTroca = (chave: string) => setTrocas((atual) => ({ ...atual, [chave]: { produtoId: '', posologia: '' } }))
  const cancelarTroca = (chave: string) =>
    setTrocas((atual) => {
      const resto = { ...atual }
      delete resto[chave]
      return resto
    })
  const mudarTroca = (chave: string, campo: keyof Troca, valor: string) =>
    setTrocas((atual) => ({ ...atual, [chave]: { ...atual[chave], [campo]: valor } }))
  const incluir = () => setInclusoes((atual) => [...atual, { id: Date.now(), produtoId: '', posologia: '' }])
  const mudarInclusao = (id: number, campo: keyof Troca, valor: string) =>
    setInclusoes((atual) => atual.map((i) => (i.id === id ? { ...i, [campo]: valor } : i)))

  const salvar = async () => {
    if (!pacienteId || !temAlteracao || isSaving) return
    if (incompletas) {
      toast.error('Falta a forma de uso: escolha o produto e informe a forma de uso em cada troca ou inclusão.')
      return
    }
    setIsSaving(true)
    try {
      await api.put('/api/pacientes/posologia', {
        pacienteId,
        ajustes: alterados.map((item) => ({ chave: item.chave, posologia: novas[item.chave].trim() })),
        substituicoes: trocasPreenchidas.map(([chave, t]) => ({
          chave,
          produtoId: t.produtoId,
          posologia: t.posologia.trim(),
        })),
        inclusoes: inclusoesPreenchidas.map((i) => ({ produtoId: i.produtoId, posologia: i.posologia.trim() })),
        observacoes: observacoes.trim(),
      })
      toast.success('Ajuste de posologia salvo.')
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível salvar o ajuste.')
    } finally {
      setIsSaving(false)
    }
  }

  if (!paciente) return null

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        hideCloseButton
        size="lg"
        className="flex flex-col gap-0 overflow-y-hidden rounded-[16px] border-none p-0 shadow-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-app-border px-5 pb-4 pt-6 dark:border-app-border-dark sm:px-8">
          <div className="space-y-1">
            <DialogTitle className="flex items-center gap-2 text-2xl leading-tight">
              <Pill className="h-5 w-5 text-app-primary" />
              Ajuste de posologia
            </DialogTitle>
            <DialogDescription className="text-base text-app-text-muted">
              Produtos prescritos para{' '}
              <span className="font-medium text-app-text-primary dark:text-white">{paciente.name}</span> nos
              últimos 30 dias.
            </DialogDescription>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-app-border bg-white hover:bg-app-bg-secondary dark:border-app-border-dark dark:bg-transparent dark:hover:bg-app-hover"
          >
            <X className="h-4 w-4 text-app-text-muted" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto custom-scrollbar px-5 py-5 sm:px-8">
          {isLoading && <p className="text-sm text-app-text-muted">Carregando produtos…</p>}
          {erro && <p className="text-sm text-[var(--app-danger-text)]">{erro}</p>}
          {!isLoading && !erro && itens.length === 0 && (
            <p className="rounded-[12px] border border-dashed border-app-border p-5 text-sm text-app-text-secondary dark:border-app-border-dark dark:text-white/70">
              Este paciente não tem produtos prescritos nos últimos 30 dias. Você pode incluir um produto abaixo.
            </p>
          )}
          {itens.map((item) => {
            const troca = trocas[item.chave]
            return (
              <div
                key={item.chave}
                className="space-y-3 rounded-[12px] border border-app-border p-4 dark:border-app-border-dark"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-base text-app-text-primary dark:text-white">{item.produto}</h4>
                    <p className="text-xs text-app-text-muted">{origemTexto(item)}</p>
                  </div>
                  {troca ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => cancelarTroca(item.chave)}
                      className="h-9 rounded-integrallys px-3 text-xs font-normal"
                    >
                      Cancelar troca
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => iniciarTroca(item.chave)}
                      disabled={produtos.length === 0}
                      className="h-9 gap-1.5 rounded-integrallys px-3 text-xs font-normal"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      Substituir produto
                    </Button>
                  )}
                </div>
                <div className="rounded-[8px] border border-dashed border-app-border bg-app-bg-secondary px-3 py-2 dark:border-app-border-dark dark:bg-app-table-header-dark">
                  <span className="text-xs text-app-text-muted">Forma atual: </span>
                  <span className="text-sm text-app-text-secondary dark:text-white/80">
                    {item.posologia || 'Não informada'}
                  </span>
                </div>
                {troca ? (
                  <div className="space-y-3 rounded-[8px] border border-app-primary/30 bg-app-primary/5 p-3">
                    <div className="space-y-2">
                      <Label htmlFor={`troca-produto-${item.chave}`} className="text-sm font-normal">
                        Substituir por
                      </Label>
                      <Combobox
                        id={`troca-produto-${item.chave}`}
                        value={troca.produtoId}
                        onChange={(v) => mudarTroca(item.chave, 'produtoId', v)}
                        options={opcoesLivres(troca.produtoId).filter((o) => o.value !== item.produtoId)}
                        placeholder="Escolha o novo produto"
                        searchPlaceholder="Buscar produto…"
                        emptyText="Nenhum produto encontrado"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`troca-forma-${item.chave}`} className="text-sm font-normal">
                        Forma de uso do novo produto
                      </Label>
                      <Input
                        id={`troca-forma-${item.chave}`}
                        placeholder={PLACEHOLDER_FORMA}
                        maxLength={MAX_POSOLOGIA}
                        value={troca.posologia}
                        onChange={(e) => mudarTroca(item.chave, 'posologia', e.target.value)}
                        className="h-11 rounded-integrallys font-normal"
                      />
                      {troca.produtoId && !troca.posologia.trim() && (
                        <p className="text-xs text-[var(--app-danger-text)]">Informe a forma de uso do novo produto.</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor={`nova-${item.chave}`} className="text-sm font-normal">
                      Nova forma de tomar
                    </Label>
                    <Input
                      id={`nova-${item.chave}`}
                      placeholder={PLACEHOLDER_FORMA}
                      maxLength={MAX_POSOLOGIA}
                      value={novas[item.chave] ?? ''}
                      onChange={(e) => setNovas((atual) => ({ ...atual, [item.chave]: e.target.value }))}
                      className="h-11 rounded-integrallys font-normal"
                    />
                  </div>
                )}
              </div>
            )
          })}

          {!isLoading && !erro && (
            <>
              {inclusoes.map((inc, indice) => (
                <div
                  key={inc.id}
                  className="space-y-3 rounded-[12px] border border-app-primary/30 bg-app-primary/5 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-base text-app-text-primary dark:text-white">Novo produto {indice + 1}</h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Remover novo produto ${indice + 1}`}
                      onClick={() => setInclusoes((atual) => atual.filter((i) => i.id !== inc.id))}
                      className="h-9 w-9 rounded-integrallys p-0"
                    >
                      <Trash2 className="h-4 w-4 text-app-text-muted" />
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`inc-produto-${inc.id}`} className="text-sm font-normal">
                      Produto
                    </Label>
                    <Combobox
                      id={`inc-produto-${inc.id}`}
                      value={inc.produtoId}
                      onChange={(v) => mudarInclusao(inc.id, 'produtoId', v)}
                      options={opcoesLivres(inc.produtoId)}
                      placeholder="Escolha o produto"
                      searchPlaceholder="Buscar produto…"
                      emptyText="Nenhum produto encontrado"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`inc-forma-${inc.id}`} className="text-sm font-normal">
                      Forma de uso
                    </Label>
                    <Input
                      id={`inc-forma-${inc.id}`}
                      placeholder={PLACEHOLDER_FORMA}
                      maxLength={MAX_POSOLOGIA}
                      value={inc.posologia}
                      onChange={(e) => mudarInclusao(inc.id, 'posologia', e.target.value)}
                      className="h-11 rounded-integrallys font-normal"
                    />
                    {inc.produtoId && !inc.posologia.trim() && (
                      <p className="text-xs text-[var(--app-danger-text)]">Informe a forma de uso deste produto.</p>
                    )}
                  </div>
                </div>
              ))}

              <Button
                variant="outline"
                onClick={incluir}
                disabled={produtos.length === 0}
                className="h-11 w-full gap-2 rounded-integrallys border-dashed font-normal"
              >
                <Plus className="h-4 w-4" />
                Incluir produto
              </Button>

              <div className="space-y-2">
                <Label htmlFor="ajuste-observacoes" className="text-sm font-normal">
                  Observações
                </Label>
                <Textarea
                  id="ajuste-observacoes"
                  placeholder="Ex.: reavaliar em 15 dias; tomar longe do café"
                  maxLength={MAX_OBSERVACOES}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  className="min-h-[96px] resize-y rounded-integrallys font-normal"
                />
              </div>

              {historico.length > 0 && (
                <div className="space-y-2 border-t border-app-border pt-4 dark:border-app-border-dark">
                  <h4 className="text-sm text-app-text-primary dark:text-white">Últimos ajustes</h4>
                  {historico.map((aj) => (
                    <div
                      key={aj.id}
                      className="space-y-1 rounded-[8px] bg-app-bg-secondary px-3 py-2 text-sm dark:bg-app-table-header-dark"
                    >
                      <p className="text-xs text-app-text-muted">
                        {formatarDataHoraClinica(aj.data)}
                        {aj.por ? ` • ${aj.por}` : ''}
                      </p>
                      {aj.itens.map((it, i) => (
                        <p key={`${aj.id}-${i}`} className="text-app-text-secondary dark:text-white/80">
                          {linhaHistorico(it)}
                        </p>
                      ))}
                      {aj.observacoes && (
                        <p className="whitespace-pre-line text-app-text-secondary dark:text-white/80">
                          <span className="text-app-text-muted">Observações: </span>
                          {aj.observacoes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-app-border bg-app-bg-secondary/30 px-5 py-4 dark:border-app-border-dark sm:px-8">
          <span className="text-sm text-app-text-muted">
            {temAlteracao ? 'Alterações pendentes para salvar' : 'Nenhuma alteração feita'}
          </span>
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={onClose} className="h-11 rounded-integrallys px-6 font-normal">
              Cancelar
            </Button>
            <Button
              onClick={() => void salvar()}
              disabled={!temAlteracao || isSaving}
              className="h-11 rounded-integrallys bg-app-primary px-8 font-normal text-white hover:bg-app-primary-hover disabled:opacity-50"
            >
              {isSaving ? 'Salvando…' : 'Salvar ajuste'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

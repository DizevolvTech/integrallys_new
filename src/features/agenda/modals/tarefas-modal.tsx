'use client'

import { useMemo, useState } from 'react'
import {
  daEquipeFiltrada,
  naSituacao,
  perfisDasTarefas,
  pessoasDasTarefas,
  resumoPorPessoa,
  rotuloPerfilTarefa,
  SITUACOES_TAREFA,
  type SituacaoTarefa,
} from '@/features/tarefas/monitoramento'
import { ResumoEquipe } from '@/features/tarefas/components/resumo-equipe'
import { useAuth } from '@/hooks/use-auth'
import { dentroDoPeriodo, filtrarPorCard, shiftPeriodo, type CardTarefa } from '@/features/tarefas/planner-utils'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Edit2,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Repeat,
  Trash2,
  Type,
  User,
  X,
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { DateInput } from '@/components/shared/date-input'
import { useTarefas, type TarefaItem } from '@/hooks/use-tarefas'
import { useUsuarios } from '@/hooks/use-usuarios'
import {
  formatDiasSemanaLabel,
  TAREFA_RECORRENCIA_LABELS,
  TAREFA_RECORRENCIA_VALUES,
  type TarefaRecorrencia,
} from '@/lib/tarefa-recorrencia'
import { TAREFA_STATUS_VALUES, tarefaStatusLabel } from '@/lib/tarefa-status'
import { DiasSemanaPicker } from '@/features/tarefas/components/dias-semana-picker'
import { CategoriaTarefaField } from '@/features/tarefas/components/categoria-tarefa-field'
import { GerenciarCategoriasDialog } from '@/features/tarefas/components/gerenciar-categorias-dialog'
import { PeriodoStepper } from '@/features/tarefas/components/periodo-stepper'
import { TarefaResumoCards } from '@/features/tarefas/components/tarefa-resumo-cards'
import { useTarefaCategorias } from '@/hooks/use-tarefa-categorias'

interface TarefasModalProps {
  isOpen: boolean
  onClose: () => void
}

type FormData = {
  titulo: string
  descricao: string
  data: string
  horario: string
  prioridade: 'Alta' | 'Média' | 'Baixa'
  categoria: string
  responsavelId: string
  recorrencia: TarefaRecorrencia
  diasSemana: number[]
  alerta: boolean
  status: string
  motivoCancelamento: string
}

const emptyForm: FormData = {
  titulo: '',
  descricao: '',
  data: '',
  horario: '',
  prioridade: 'Média',
  categoria: '',
  responsavelId: '',
  recorrencia: 'nenhuma',
  diasSemana: [],
  alerta: false,
  status: 'Pendente',
  motivoCancelamento: '',
}

function hojeLocalIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function toPayload(formData: FormData) {
  return {
    titulo: formData.titulo.trim(),
    descricao: formData.descricao || undefined,
    data: formData.data || undefined,
    horario: formData.horario || undefined,
    prioridade: formData.prioridade,
    categoria: formData.categoria || undefined,
    responsavelId: formData.responsavelId || undefined,
    recorrencia: formData.recorrencia,
    diasSemana: formData.recorrencia === 'dias_especificos' ? formData.diasSemana : [],
    alerta: formData.alerta,
    status: formData.status,
    motivoCancelamento: formData.status === 'Cancelada' ? formData.motivoCancelamento.trim() : undefined,
  }
}

export function TarefasModal({ isOpen, onClose }: TarefasModalProps) {
  const { data: tarefas, isLoading, error, createTarefa, updateTarefa, deleteTarefa } = useTarefas()
  const { data: usuarios } = useUsuarios()
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [tarefaEditando, setTarefaEditando] = useState<TarefaItem | null>(null)
  const [formData, setFormData] = useState<FormData>(emptyForm)
  const [isSaving, setIsSaving] = useState(false)
  // Abre sempre filtrado em hoje (data local do navegador).
  const user = useAuth((state) => state.user)
  const isGestao = ['master', 'admin', 'gestor'].includes(String(user?.role))
  // #3172 — administrador e gestor abrem no monitoramento da equipe (perfil, pessoa e situação).
  const [escopoEscolhido, setEscopo] = useState<'minhas' | 'time' | null>(null)
  const escopo = escopoEscolhido ?? (isGestao ? 'time' : 'minhas')
  const [filtroPessoa, setFiltroPessoa] = useState('todos')
  const [filtroPerfil, setFiltroPerfil] = useState('todos')
  const [situacao, setSituacao] = useState<SituacaoTarefa>('nao_feitas')
  const [filtroDe, setFiltroDe] = useState(hojeLocalIso)
  const [filtroAte, setFiltroAte] = useState(hojeLocalIso)
  const [cardAtivo, setCardAtivo] = useState<CardTarefa | null>(null)
  const categoriasApi = useTarefaCategorias()
  const [gerenciarAberto, setGerenciarAberto] = useState(false)

  const resetForm = () => {
    setFormData(emptyForm)
    setTarefaEditando(null)
  }

  const handleClose = () => {
    resetForm()
    setFiltroDe(hojeLocalIso())
    setFiltroAte(hojeLocalIso())
    setCardAtivo(null)
    setEscopo(null)
    setFiltroPessoa('todos')
    setFiltroPerfil('todos')
    setSituacao('nao_feitas')
    setMostrarFormulario(false)
    onClose()
  }

  const handleCloseFormulario = () => {
    resetForm()
    setMostrarFormulario(false)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!formData.titulo.trim()) {
      toast.error('Título é obrigatório.')
      return
    }
    if (formData.recorrencia === 'dias_especificos' && formData.diasSemana.length === 0) {
      toast.error('Selecione ao menos um dia da semana.')
      return
    }
    if (formData.status === 'Cancelada' && !formData.motivoCancelamento.trim()) {
      toast.error('Informe o motivo do cancelamento.')
      return
    }

    setIsSaving(true)
    try {
      const payload = toPayload(formData)
      if (tarefaEditando) {
        await updateTarefa({ ...payload, id: tarefaEditando.id })
        toast.success('Tarefa atualizada.')
      } else {
        await createTarefa(payload)
        toast.success('Tarefa criada.')
      }
      resetForm()
      setMostrarFormulario(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar tarefa.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = (tarefa: TarefaItem) => {
    setTarefaEditando(tarefa)
    setFormData({
      titulo: tarefa.titulo,
      descricao: tarefa.descricao || '',
      data: tarefa.data || '',
      horario: tarefa.horario || '',
      prioridade: (tarefa.prioridade as FormData['prioridade']) || 'Média',
      categoria: tarefa.categoria || '',
      responsavelId: tarefa.responsavelId || '',
      recorrencia: (tarefa.recorrencia as TarefaRecorrencia) || 'nenhuma',
      diasSemana: tarefa.diasSemana || [],
      alerta: Boolean(tarefa.alerta),
      status: tarefa.status || 'Pendente',
      motivoCancelamento: tarefa.motivoCancelamento || '',
    })
    setMostrarFormulario(true)
  }

  const handleMarcarFazendo = async (tarefa: TarefaItem) => {
    try {
      await updateTarefa({
        id: tarefa.id,
        titulo: tarefa.titulo,
        descricao: tarefa.descricao || undefined,
        responsavelId: tarefa.responsavelId || undefined,
        responsavelNome: tarefa.responsavel || undefined,
        status: 'Em andamento',
        data: tarefa.data || undefined,
        horario: tarefa.horario || undefined,
        recorrencia: tarefa.recorrencia || 'nenhuma',
        diasSemana: tarefa.diasSemana || [],
        alerta: Boolean(tarefa.alerta),
        prioridade: tarefa.prioridade || undefined,
        categoria: tarefa.categoria || undefined,
      })
      toast.success('Tarefa marcada como "Fazendo".')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao atualizar status.')
    }
  }

  const handleToggleConcluir = async (tarefa: TarefaItem) => {
    try {
      const nextStatus = tarefa.status === 'Concluída' ? 'Pendente' : 'Concluída'
      await updateTarefa({
        id: tarefa.id,
        titulo: tarefa.titulo,
        descricao: tarefa.descricao || undefined,
        responsavelId: tarefa.responsavelId || undefined,
        responsavelNome: tarefa.responsavel || undefined,
        status: nextStatus,
        vencimentoEm: tarefa.vencimentoEm || undefined,
        data: tarefa.data || undefined,
        horario: tarefa.horario || undefined,
        recorrencia: tarefa.recorrencia || 'nenhuma',
        diasSemana: tarefa.diasSemana || [],
        alerta: Boolean(tarefa.alerta),
        prioridade: tarefa.prioridade || undefined,
        categoria: tarefa.categoria || undefined,
      })
      if (nextStatus === 'Concluída') {
        toast.success(
          tarefa.recorrencia && tarefa.recorrencia !== 'nenhuma'
            ? 'Tarefa concluída. As próximas ocorrências seguem na agenda.'
            : 'Tarefa concluída.',
        )
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao atualizar status.')
    }
  }

  const handleDelete = async (tarefa: TarefaItem) => {
    try {
      await deleteTarefa(tarefa.id)
      toast.success('Tarefa excluída.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir tarefa.')
    }
  }

  const monitorando = isGestao && escopo === 'time'
  // Período + quem (minhas, ou o perfil e a pessoa da equipe); a situação entra depois.
  const tarefasDoFiltro = useMemo(
    () =>
      tarefas.filter(
        (item) =>
          dentroDoPeriodo(item.data, filtroDe, filtroAte) &&
          (!isGestao ||
            (escopo === 'time'
              ? daEquipeFiltrada(item, { perfil: filtroPerfil, pessoa: filtroPessoa })
              : item.responsavelId === user?.id)),
      ),
    [tarefas, filtroDe, filtroAte, isGestao, escopo, filtroPerfil, filtroPessoa, user?.id],
  )
  const tarefasAbertas = useMemo(() => tarefasDoFiltro.filter((item) => naSituacao(item, 'nao_feitas')), [tarefasDoFiltro])
  const tarefasDaSituacao = useMemo(
    () => (monitorando ? tarefasDoFiltro.filter((item) => naSituacao(item, situacao)) : tarefasAbertas),
    [monitorando, tarefasDoFiltro, situacao, tarefasAbertas],
  )
  const resumoEquipe = useMemo(
    () => (monitorando ? resumoPorPessoa(tarefasDoFiltro, hojeLocalIso()) : []),
    [monitorando, tarefasDoFiltro],
  )
  const perfisEquipe = useMemo(() => perfisDasTarefas(tarefas), [tarefas])
  const pessoasEquipe = useMemo(() => pessoasDasTarefas(tarefas, filtroPerfil), [tarefas, filtroPerfil])

  const tarefasPendentes = filtrarPorCard(tarefasAbertas, 'pendentes').length
  const tarefasEmAndamento = filtrarPorCard(tarefasAbertas, 'fazendo').length
  const tarefasComAlerta = filtrarPorCard(tarefasAbertas, 'alerta').length
  const tarefasVisiveis = useMemo(() => filtrarPorCard(tarefasDaSituacao, cardAtivo), [tarefasDaSituacao, cardAtivo])

  const moverPeriodo = (direction: -1 | 1) => {
    const next = shiftPeriodo(filtroDe, filtroAte, direction, hojeLocalIso())
    setFiltroDe(next.de)
    setFiltroAte(next.ate)
  }

  const getPrioridadeBadge = (prioridade: string) => {
    switch (prioridade) {
      case 'Alta':
        return <Badge className="app-status-danger dark:bg-transparent text-[var(--app-danger-text)] dark:text-red-300 border-transparent dark:border-red-800 text-xs">Alta</Badge>
      case 'Média':
        return <Badge className="app-status-warning dark:bg-amber-900/30 text-[var(--app-warning-text)] dark:text-amber-300 border-transparent dark:border-amber-800 text-xs">Média</Badge>
      case 'Baixa':
        return <Badge className="app-status-info dark:bg-blue-900/30 text-[var(--app-info-text)] dark:text-[var(--app-info-text)] border-transparent text-xs">Baixa</Badge>
      default:
        return null
    }
  }

  return (
    <>
    <Dialog open={isOpen && !mostrarFormulario} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent size="xl" hideCloseButton className="flex flex-col rounded-[24px] border-none bg-app-card p-0 shadow-2xl dark:bg-app-card-dark">
        <DialogHeader className="shrink-0 border-b border-app-border/60 bg-[linear-gradient(180deg,rgba(22,78,187,0.08),rgba(22,78,187,0.02))] px-6 pb-5 pt-6 dark:border-app-border-dark/60 dark:bg-[linear-gradient(180deg,rgba(59,130,246,0.12),rgba(59,130,246,0.02))]">
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="hidden h-12 w-12 shrink-0 sm:flex items-center justify-center rounded-2xl border border-app-primary/15 bg-white/80 shadow-sm dark:bg-app-bg-dark/60">
                <CheckCircle2 className="h-6 w-6 text-app-primary" />
              </div>
              <div>
                <DialogTitle className="text-xl font-normal text-app-text-primary dark:text-white">
                  Tarefas
                </DialogTitle>
                <DialogDescription className="mt-0.5 text-sm text-app-text-secondary dark:text-white/65">
                  {monitorando
                    ? 'Acompanhe a equipe: feitas e não feitas de cada pessoa.'
                    : 'Concluídas somem daqui e ficam no relatório completo.'}
                </DialogDescription>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button asChild variant="outline" className="rounded-[12px]">
                <Link href="/tarefas/relatorio" onClick={handleClose}>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Relatório
                </Link>
              </Button>
              <Button variant="ghost" size="icon" onClick={handleClose} className="rounded-full text-app-text-secondary hover:bg-app-bg-secondary dark:text-white/75 dark:hover:bg-app-hover">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </DialogHeader>

        <TarefaResumoCards
          pendentes={tarefasPendentes}
          fazendo={tarefasEmAndamento}
          alerta={tarefasComAlerta}
          ativo={cardAtivo}
          onChange={setCardAtivo}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {isGestao && (
              <select
                value={escopo}
                onChange={(event) => setEscopo(event.target.value as 'minhas' | 'time')}
                aria-label="Escopo das tarefas"
                className="h-10 rounded-[12px] border border-app-border bg-white px-3 text-sm dark:border-app-border-dark dark:bg-transparent"
              >
                <option value="time">Equipe</option>
                <option value="minhas">Minhas tarefas</option>
              </select>
            )}
            {monitorando && (
              <>
                <select
                  value={filtroPerfil}
                  onChange={(event) => {
                    setFiltroPerfil(event.target.value)
                    setFiltroPessoa('todos')
                  }}
                  aria-label="Filtrar por perfil"
                  className="h-10 rounded-[12px] border border-app-border bg-white px-3 text-sm dark:border-app-border-dark dark:bg-transparent"
                >
                  <option value="todos">Todos os perfis</option>
                  {perfisEquipe.map((perfil) => (
                    <option key={perfil} value={perfil}>
                      {rotuloPerfilTarefa(perfil)}
                    </option>
                  ))}
                </select>
                <select
                  value={filtroPessoa}
                  onChange={(event) => setFiltroPessoa(event.target.value)}
                  aria-label="Filtrar por pessoa"
                  className="h-10 rounded-[12px] border border-app-border bg-white px-3 text-sm dark:border-app-border-dark dark:bg-transparent"
                >
                  <option value="todos">Todas as pessoas</option>
                  {pessoasEquipe.map((pessoa) => (
                    <option key={pessoa.id || 'sem-responsavel'} value={pessoa.id}>
                      {pessoa.nome}
                    </option>
                  ))}
                </select>
                <select
                  value={situacao}
                  onChange={(event) => setSituacao(event.target.value as SituacaoTarefa)}
                  aria-label="Filtrar por situação"
                  className="h-10 rounded-[12px] border border-app-border bg-white px-3 text-sm dark:border-app-border-dark dark:bg-transparent"
                >
                  {SITUACOES_TAREFA.map((item) => (
                    <option key={item.valor} value={item.valor}>
                      {item.rotulo}
                    </option>
                  ))}
                </select>
              </>
            )}
            <PeriodoStepper
              de={filtroDe}
              ate={filtroAte}
              onChange={(de, ate) => {
                setFiltroDe(de)
                setFiltroAte(ate)
              }}
              onShift={moverPeriodo}
            >
              {(filtroDe || filtroAte) && (
                <button type="button" className="underline" onClick={() => { setFiltroDe(''); setFiltroAte('') }}>
                  Ver todas
                </button>
              )}
            </PeriodoStepper>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="h-11 rounded-[12px]" onClick={() => setGerenciarAberto(true)}>
              Gerenciar categorias
            </Button>
            <Button className="h-11 rounded-[12px] bg-app-primary px-4 text-white shadow-sm hover:bg-app-primary-hover" onClick={() => setMostrarFormulario(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Nova tarefa
            </Button>
          </div>
        </div>

        {/* #3037: no celular a lista mantém a altura e a janela rola; no computador ela rola por dentro. */}
        <div className="shrink-0 px-6 pb-6 sm:min-h-0 sm:shrink sm:overflow-auto">
          {error && <p className="mb-3 text-sm text-[var(--app-danger-text)]">{error}</p>}
          {monitorando && !isLoading && (
            <div className="mb-4">
              <ResumoEquipe resumo={resumoEquipe} pessoaAtiva={filtroPessoa} onEscolherPessoa={setFiltroPessoa} />
            </div>
          )}
          <div className="overflow-hidden rounded-[18px] border border-app-border/70 bg-white shadow-sm dark:border-app-border-dark/70 dark:bg-app-bg-dark/20">
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 px-6 py-14 text-sm text-app-text-secondary">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando tarefas...
              </div>
            ) : tarefasVisiveis.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-app-bg-secondary dark:bg-app-hover">
                  <BarChart3 className="h-8 w-8 text-app-text-muted" />
                </div>
                <p className="mt-5 text-base text-app-text-primary dark:text-white">
                  {cardAtivo || (monitorando && situacao !== 'nao_feitas') ? 'Nenhuma tarefa neste filtro.' : 'Nenhuma tarefa aberta.'}
                </p>
                <p className="mt-1 text-sm text-app-text-secondary dark:text-white/60">
                  Concluídas ficam apenas no relatório.
                </p>
              </div>
            ) : (
              tarefasVisiveis.map((tarefa) => (
                <div key={tarefa.id} className="border-b border-app-border/70 px-5 py-4 last:border-b-0 dark:border-app-border-dark/70">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleConcluir(tarefa)}
                        className="mt-0.5 rounded-full"
                        title={tarefa.status === 'Concluída' ? 'Reabrir tarefa' : 'Marcar como concluída'}
                      >
                        {tarefa.status === 'Concluída' ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Circle className="h-5 w-5 text-app-text-muted" />
                        )}
                      </button>
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-normal text-app-text-primary dark:text-white">{tarefa.titulo}</p>
                          {getPrioridadeBadge(tarefa.prioridade)}
                          {tarefa.alerta && (
                            <Badge className="app-status-warning border-transparent text-xs">
                              <AlertTriangle className="mr-1 h-3 w-3" />
                              Alerta
                            </Badge>
                          )}
                          {tarefa.recorrencia && tarefa.recorrencia !== 'nenhuma' && (
                            <Badge variant="outline" className="rounded-full text-xs">
                              <Repeat className="mr-1 h-3 w-3" />
                              {TAREFA_RECORRENCIA_LABELS[tarefa.recorrencia as TarefaRecorrencia] ?? tarefa.recorrencia}
                              {tarefa.recorrencia === 'dias_especificos' && tarefa.diasSemana?.length
                                ? ` (${formatDiasSemanaLabel(tarefa.diasSemana)})`
                                : ''}
                            </Badge>
                          )}
                          <Badge variant="outline" className="rounded-full text-xs">
                            {tarefaStatusLabel(tarefa.status)}
                          </Badge>
                        </div>
                        {tarefa.descricao && (
                          <p className="text-xs text-app-text-secondary dark:text-white/70">{tarefa.descricao}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 text-xs text-app-text-muted">
                          <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{tarefa.data || '-'}</span>
                          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{tarefa.horario || '-'}</span>
                          <span className="inline-flex items-center gap-1"><User className="h-3.5 w-3.5" />{tarefa.responsavel || '-'}{monitorando && tarefa.responsavelPerfil ? ` · ${rotuloPerfilTarefa(tarefa.responsavelPerfil)}` : ''}</span>
                          <span className="inline-flex items-center gap-1"><FileText className="h-3.5 w-3.5" />{tarefa.categoria || '-'}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-1">
                      {tarefa.status !== 'Em andamento' && (
                        <Button variant="ghost" size="sm" className="rounded-full text-xs" onClick={() => void handleMarcarFazendo(tarefa)}>
                          Fazendo
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="rounded-full hover:bg-app-bg-secondary dark:hover:bg-app-hover" onClick={() => handleEdit(tarefa)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="rounded-full hover:bg-red-50 dark:hover:bg-red-950/20" onClick={() => void handleDelete(tarefa)}>
                        <Trash2 className="h-4 w-4 text-[var(--app-danger-text)]" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <Dialog open={isOpen && mostrarFormulario} onOpenChange={(open) => !open && handleCloseFormulario()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[24px] border-none bg-app-card p-0 shadow-2xl dark:bg-app-card-dark">
        <DialogHeader className="border-b border-app-border/60 bg-[linear-gradient(180deg,rgba(22,78,187,0.08),rgba(22,78,187,0.02))] px-6 pb-5 pt-6 dark:border-app-border-dark/60 dark:bg-[linear-gradient(180deg,rgba(59,130,246,0.12),rgba(59,130,246,0.02))]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <DialogTitle className="text-xl font-normal text-app-text-primary dark:text-white">
                {tarefaEditando ? 'Editar tarefa' : 'Nova tarefa'}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-app-text-secondary dark:text-white/60">
                Responsável, data, alerta e recorrência (semanal, diária, dias específicos…).
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-6">
          <div className="rounded-[16px] border border-app-border/60 bg-white/70 p-4 dark:border-app-border-dark/60 dark:bg-app-bg-dark/30">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-app-text-muted">
              <Type className="h-3.5 w-3.5" />
              Identificação
            </div>
            <div className="mt-4 grid gap-4">
              <div className="grid gap-2">
                <Label>Título</Label>
                <Input
                  value={formData.titulo}
                  onChange={(event) => setFormData({ ...formData, titulo: event.target.value })}
                  placeholder="Ex: Fazer café"
                  className="h-11 rounded-[12px] border-app-border/70 bg-white dark:border-app-border-dark/70 dark:bg-app-bg-dark/60"
                />
              </div>
              <div className="grid gap-2">
                <Label>Descrição</Label>
                <Textarea
                  value={formData.descricao}
                  onChange={(event) => setFormData({ ...formData, descricao: event.target.value })}
                  placeholder="Descrição opcional..."
                  className="min-h-[80px] rounded-[12px] border-app-border/70 bg-white dark:border-app-border-dark/70 dark:bg-app-bg-dark/60"
                />
              </div>
            </div>
          </div>

          <div className="rounded-[16px] border border-app-border/60 bg-white/70 p-4 dark:border-app-border-dark/60 dark:bg-app-bg-dark/30">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-app-text-muted">
              <Calendar className="h-3.5 w-3.5" />
              Agendamento
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <Label>Data</Label>
                <DateInput value={formData.data} onChange={(value) => setFormData({ ...formData, data: value })} className="h-11" />
              </div>
              <div className="grid gap-2">
                <Label>Horário</Label>
                <Input
                  type="time"
                  value={formData.horario}
                  onChange={(event) => setFormData({ ...formData, horario: event.target.value })}
                  className="h-11 rounded-[12px] border-app-border/70 bg-white dark:border-app-border-dark/70 dark:bg-app-bg-dark/60"
                />
              </div>
              <div className="grid gap-2 md:col-span-2">
                <Label>Recorrência</Label>
                <Select
                  value={formData.recorrencia}
                  onValueChange={(value) =>
                    setFormData({
                      ...formData,
                      recorrencia: value as TarefaRecorrencia,
                      diasSemana: value === 'dias_especificos' ? formData.diasSemana : [],
                    })
                  }
                >
                  <SelectTrigger className="h-11 rounded-[12px] border-app-border/70 bg-white dark:border-app-border-dark/70 dark:bg-app-bg-dark/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TAREFA_RECORRENCIA_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {TAREFA_RECORRENCIA_LABELS[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {formData.recorrencia === 'dias_especificos' && (
                <div className="grid gap-2 md:col-span-2">
                  <Label>Dias da semana</Label>
                  <DiasSemanaPicker
                    value={formData.diasSemana}
                    onChange={(diasSemana) => setFormData({ ...formData, diasSemana })}
                  />
                </div>
              )}
              <div className="flex items-center gap-2 md:col-span-2">
                <input
                  id="tarefa-alerta"
                  type="checkbox"
                  checked={formData.alerta}
                  onChange={(event) => setFormData({ ...formData, alerta: event.target.checked })}
                  className="h-4 w-4 rounded border-app-border"
                />
                <Label htmlFor="tarefa-alerta" className="font-normal">
                  Exibir alerta / notificação na lista
                </Label>
              </div>
            </div>
          </div>

          <div className="rounded-[16px] border border-app-border/60 bg-white/70 p-4 dark:border-app-border-dark/60 dark:bg-app-bg-dark/30">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-app-text-muted">
              <User className="h-3.5 w-3.5" />
              Classificação
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="grid gap-2 md:col-span-2">
                <Label>Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TAREFA_STATUS_VALUES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {tarefaStatusLabel(value)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formData.status === 'Cancelada' && (
                  <Textarea
                    value={formData.motivoCancelamento}
                    onChange={(event) => setFormData({ ...formData, motivoCancelamento: event.target.value })}
                    rows={2}
                    placeholder="Motivo do cancelamento (obrigatório)"
                  />
                )}
              </div>
              <div className="grid gap-2 md:col-span-2">
                <Label>Responsável</Label>
                <Select
                  value={formData.responsavelId || '__none__'}
                  onValueChange={(value) =>
                    setFormData({ ...formData, responsavelId: value === '__none__' ? '' : value })
                  }
                >
                  <SelectTrigger className="h-11 rounded-[12px] border-app-border/70 bg-white dark:border-app-border-dark/70 dark:bg-app-bg-dark/60">
                    <SelectValue placeholder="Selecione o responsável" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Sem responsável</SelectItem>
                    {usuarios.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Prioridade</Label>
                <Select value={formData.prioridade} onValueChange={(value) => setFormData({ ...formData, prioridade: value as FormData['prioridade'] })}>
                  <SelectTrigger className="h-11 rounded-[12px] border-app-border/70 bg-white dark:border-app-border-dark/70 dark:bg-app-bg-dark/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Alta">Alta</SelectItem>
                    <SelectItem value="Média">Média</SelectItem>
                    <SelectItem value="Baixa">Baixa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <CategoriaTarefaField
                value={formData.categoria}
                categorias={categoriasApi.categorias}
                onChange={(categoria) => setFormData({ ...formData, categoria })}
                onGerenciar={() => setGerenciarAberto(true)}
                triggerClassName="h-11 rounded-[12px] border-app-border/70 bg-white dark:border-app-border-dark/70 dark:bg-app-bg-dark/60"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-app-border/50 px-0 pt-2 dark:border-app-border-dark/50">
            <Button type="button" variant="outline" className="rounded-[12px]" onClick={handleCloseFormulario}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSaving} className="rounded-[12px] bg-app-primary text-white hover:bg-app-primary-hover">
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {tarefaEditando ? 'Salvar alterações' : 'Criar tarefa'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>

    <GerenciarCategoriasDialog open={isOpen && gerenciarAberto} onOpenChange={setGerenciarAberto} api={categoriasApi} />
    </>
  )
}

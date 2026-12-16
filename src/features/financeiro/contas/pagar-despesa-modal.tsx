'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { DateInput } from '@/components/shared/date-input'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useApi } from '@/hooks/use-api'
import { hojeIsoClinica } from '@/lib/fuso-clinica'
import { formatCurrency } from '../financeiro.utils'
import type { ContaItem, OpcoesContas } from './use-contas'

interface Props {
  conta: ContaItem | null
  opcoes: OpcoesContas
  onClose: () => void
  onPaid: () => void
}

/**
 * "Marcar como pago" de uma despesa (#3170): data, forma (cartão, boleto, dinheiro, Pix...) e de onde saiu o
 * dinheiro (conta bancária ou o caixa de hoje). Antes gravava direto e dava Erro 500.
 */
export function PagarDespesaModal({ conta, opcoes, onClose, onPaid }: Props) {
  const api = useApi()
  const [dataPagamento, setDataPagamento] = useState('')
  const [formaId, setFormaId] = useState('')
  const [pagoCom, setPagoCom] = useState('')
  const [observacao, setObservacao] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!conta) return
    setDataPagamento(hojeIsoClinica())
    // A forma escolhida na despesa já vem marcada; pode trocar.
    setFormaId(
      conta.formaPagamentoId && opcoes.formas.some((f) => f.id === conta.formaPagamentoId)
        ? conta.formaPagamentoId
        : '',
    )
    setPagoCom('')
    setObservacao('')
    setErro(null)
  }, [conta, opcoes.formas])

  const confirmar = async () => {
    if (!conta) return
    if (!formaId) return setErro('Escolha a forma de pagamento.')
    if (!pagoCom) return setErro('Escolha a conta ou o caixa de onde saiu o pagamento.')
    if (!dataPagamento) return setErro('Informe a data do pagamento.')
    setErro(null)
    setSalvando(true)
    try {
      await api.post('/api/financeiro/contas/pagar', {
        id: conta.id,
        dataPagamento,
        formaPagamentoId: formaId,
        pagoCom,
        observacao: observacao.trim() || undefined,
      })
      toast.success('Despesa marcada como paga.')
      onPaid()
      onClose()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível marcar como pago.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={conta !== null} onOpenChange={(aberto) => !aberto && !salvando && onClose()}>
      <DialogContent className="max-h-[92vh] w-[95%] overflow-y-auto rounded-[24px] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Marcar como pago</DialogTitle>
          <DialogDescription>Informe como e de onde a despesa foi paga.</DialogDescription>
        </DialogHeader>
        {conta && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-app-border bg-app-bg-secondary/50 p-3 text-sm dark:border-app-border-dark dark:bg-app-hover">
              <p className="break-words text-app-text-primary dark:text-white">{conta.descricao}</p>
              <p className="text-app-text-muted">
                {[conta.pessoa, conta.parcela ? `Parcela ${conta.parcela}` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <p className="mt-1 tabular-nums text-app-text-primary dark:text-white">
                {formatCurrency(conta.valor)}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Data do pagamento</Label>
              <DateInput
                value={dataPagamento}
                onChange={(v) => {
                  setDataPagamento(v)
                  setErro(null)
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>Forma de pagamento</Label>
              <Select
                value={formaId}
                onValueChange={(v) => {
                  setFormaId(v)
                  setErro(null)
                }}
              >
                <SelectTrigger
                  className="h-11 w-full min-w-0 rounded-xl"
                  aria-label="Forma de pagamento"
                >
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {opcoes.formas.map((forma) => (
                    <SelectItem key={forma.id} value={forma.id}>
                      {forma.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Pago com (de onde saiu)</Label>
              <Select
                value={pagoCom}
                onValueChange={(v) => {
                  setPagoCom(v)
                  setErro(null)
                }}
              >
                <SelectTrigger className="h-11 w-full min-w-0 rounded-xl" aria-label="Pago com">
                  <SelectValue placeholder="Selecione a conta ou o caixa" />
                </SelectTrigger>
                <SelectContent>
                  {opcoes.contasBancarias.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.banco && !item.nome.includes(item.banco)
                        ? `${item.nome} (${item.banco})`
                        : item.nome}
                    </SelectItem>
                  ))}
                  <SelectItem value="caixa">Caixa da clínica (sai do caixa de hoje)</SelectItem>
                </SelectContent>
              </Select>
              {pagoCom === 'caixa' && (
                <p className="text-xs text-app-text-muted">
                  A saída entra no caixa de hoje, que precisa estar aberto.
                </p>
              )}
              <p className="text-xs text-app-text-muted">Contas cadastradas em Gestão Bancária.</p>
            </div>
            <div className="space-y-2">
              <Label>Observação (opcional)</Label>
              <Textarea
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                className="min-h-[64px] rounded-xl"
              />
            </div>
            {erro && (
              <p
                role="alert"
                className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-sm text-[var(--app-danger-text)]"
              >
                {erro}
              </p>
            )}
          </div>
        )}
        <DialogFooter className="flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={salvando}
            className="h-11 rounded-xl"
          >
            Cancelar
          </Button>
          <Button
            onClick={() => void confirmar()}
            disabled={salvando}
            className="h-11 rounded-xl bg-app-primary px-6 text-white"
          >
            {salvando ? 'Salvando...' : 'Confirmar pagamento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

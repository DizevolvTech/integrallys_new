'use client'

import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ApiClientError } from '@/lib/api-client'

/** #2554: o servidor recusou o recebimento porque o caixa do dia está fechado. */
export function ehCaixaFechado(err: unknown): boolean {
  return err instanceof ApiClientError && err.code === 'CAIXA_NOT_OPEN'
}

/**
 * Pop-up "Caixa fechado" do recebimento na Agenda: nada foi gravado; abre o Caixa em outra aba para a recepção
 * abrir o caixa e voltar a este formulário, que continua preenchido.
 */
export function CaixaFechadoDialog({ open, onClose, acao }: { open: boolean; onClose: () => void; acao: string }) {
  return (
    <Dialog open={open} onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent className="max-w-md rounded-integrallys-lg bg-app-card p-6 dark:bg-app-card-dark">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-red-600" aria-hidden />
            Caixa fechado
          </DialogTitle>
          <DialogDescription className="text-sm">
            O caixa de hoje está fechado, então o pagamento não foi recebido e {acao} não foi salvo. Abra o caixa e
            depois clique de novo para receber: assim o valor entra no caixa.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={onClose}>
            Voltar
          </Button>
          <Button asChild>
            <a href="/caixa" target="_blank" rel="noopener" onClick={onClose}>
              Abrir o caixa (outra aba)
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

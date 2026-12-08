'use client'

import { Activity } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CAMPOS_BIOIMPEDANCIA, calcularImc, formatarMedida } from '@/lib/bioimpedancia'

interface Props {
  peso: string
  altura: string
  valores: Record<string, string>
  readOnly?: boolean
  onChange: (id: string, valor: string) => void
}

/**
 * Bloco Bioimpedância do atendimento (#2555): os números que o app da balança mostra, digitados pelo especialista.
 * O IMC sai do peso e da altura acima. Tudo opcional; o que for preenchido vai para o histórico do paciente.
 */
export function BioimpedanciaCampos({ peso, altura, valores, readOnly, onChange }: Props) {
  const imc = calcularImc(peso, altura)
  return (
    <section className="min-w-0 space-y-4" aria-label="Bioimpedância (balança)">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-2 font-normal text-app-text-primary dark:text-white">
          <Activity className="h-4 w-4" aria-hidden />
          Bioimpedância (balança)
        </h3>
        <p className="text-sm text-app-text-muted">
          IMC: <span className="text-app-text-primary dark:text-white">{formatarMedida(imc, 'nível')}</span>
        </p>
      </div>
      <p className="text-sm text-app-text-muted">Copie os números do app da balança. Os campos são opcionais.</p>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {CAMPOS_BIOIMPEDANCIA.map((campo) => (
          <div key={campo.id} className="flex min-w-0 flex-col justify-end gap-1.5">
            {/* Rótulo inteiro, quebrando em 2 linhas no celular (D76: com truncate, "Gordura visceral (nív…" a 390 px). */}
            <Label htmlFor={`bio-${campo.id}`} className="block break-words font-normal leading-tight text-app-text-primary dark:text-white">
              {campo.label} <span className="whitespace-nowrap text-app-text-muted">({campo.unidade})</span>
            </Label>
            <Input
              id={`bio-${campo.id}`}
              inputMode="decimal"
              value={valores[campo.id] ?? ''}
              onChange={(e) => onChange(campo.id, e.target.value.replace(/[^\d.,]/g, ''))}
              readOnly={readOnly}
              className="h-11 w-full min-w-0 rounded-integrallys border-app-border bg-app-bg-secondary/50 px-3 font-normal dark:border-app-border-dark dark:bg-app-card-dark/50"
            />
          </div>
        ))}
      </div>
    </section>
  )
}

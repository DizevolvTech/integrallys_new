'use client'

import { useEffect, useState } from 'react'
import { Activity } from 'lucide-react'
import type { MedicaoBioimpedancia } from '@/app/api/pacientes/bioimpedancia/route'
import { CAMPOS_BIOIMPEDANCIA, formatarMedida } from '@/lib/bioimpedancia'

function dataBr(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split('-')
  return a && m && d ? `${d}/${m}/${a}` : iso
}

/** Histórico das medições da balança de bioimpedância do paciente (#2555), da mais nova para a mais antiga. */
export function BioimpedanciaPacienteCard({ pacienteId, titulo = 'Bioimpedância (balança)' }: { pacienteId: string; titulo?: string }) {
  const [medicoes, setMedicoes] = useState<MedicaoBioimpedancia[] | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let ativo = true
    setMedicoes(null)
    setErro('')
    fetch(`/api/pacientes/bioimpedancia?pacienteId=${encodeURIComponent(pacienteId)}`, { credentials: 'include' })
      .then(async (res) => {
        const body = await res.json().catch(() => null)
        if (!res.ok) throw new Error(body?.error ?? 'Falha ao carregar a bioimpedância')
        if (ativo) setMedicoes((body?.data ?? []) as MedicaoBioimpedancia[])
      })
      .catch((e) => ativo && setErro(e instanceof Error ? e.message : 'Falha ao carregar a bioimpedância'))
    return () => {
      ativo = false
    }
  }, [pacienteId])

  return (
    <section className="min-w-0 space-y-3 rounded-integrallys-lg border border-app-border p-4 dark:border-app-border-dark" aria-label={titulo}>
      <h3 className="flex items-center gap-2 font-normal text-app-text-primary dark:text-white">
        <Activity className="h-4 w-4" aria-hidden />
        {titulo}
      </h3>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      {!erro && medicoes === null && <p className="text-sm text-app-text-muted">Carregando…</p>}
      {!erro && medicoes?.length === 0 && (
        <p className="text-sm text-app-text-muted">Nenhuma medição registrada. Os números da balança são lançados no atendimento.</p>
      )}
      {medicoes?.map((m) => {
        const linhas: [string, string][] = [
          ['Peso', formatarMedida(m.peso, 'kg')],
          ['IMC', formatarMedida(m.imc, 'nível')],
          ...CAMPOS_BIOIMPEDANCIA.filter((c) => m.valores[c.id] !== undefined).map(
            (c) => [c.label, formatarMedida(m.valores[c.id], c.unidade)] as [string, string],
          ),
        ]
        return (
          <div key={m.anamneseId} className="min-w-0 rounded-integrallys border border-app-border/70 p-3 dark:border-app-border-dark">
            <p className="text-sm text-app-text-primary dark:text-white">
              {dataBr(m.data)}
              {m.profissional ? <span className="text-app-text-muted"> · {m.profissional}</span> : null}
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
              {linhas.map(([rotulo, valor]) => (
                <div key={rotulo} className="flex min-w-0 justify-between gap-2">
                  <dt className="truncate text-app-text-muted">{rotulo}</dt>
                  <dd className="shrink-0 text-app-text-primary dark:text-white">{valor}</dd>
                </div>
              ))}
            </dl>
          </div>
        )
      })}
    </section>
  )
}

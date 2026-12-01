'use client'

import { useEffect } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAuth } from '@/hooks/use-auth'
import { useUnidades } from '@/hooks/use-unidades'

interface Props {
  value: string | null
  onChange: (unidadeId: string) => void
}

/** Admin/master com mais de uma unidade: escolhe de qual unidade é a identidade que vai nos documentos. */
export function UnidadeIdentidadeSelect({ value, onChange }: Props) {
  const { data: unidades, isLoading } = useUnidades()
  // Abre na unidade de quem está logado (a mesma da recepção e dos pacientes dela); sem unidade própria, na
  // primeira da lista. Abrir sempre na primeira levava o admin a salvar o manual em outra unidade (#2128).
  const unidadeDoUsuario = useAuth((s) => s.user?.unidadeId ?? null)
  const inicial =
    (unidadeDoUsuario && unidades.find((u) => u.id === unidadeDoUsuario)?.id) || unidades[0]?.id
  useEffect(() => {
    if (!value && inicial) onChange(inicial)
  }, [value, inicial, onChange])
  return (
    <div className="space-y-2 max-w-md">
      <label
        htmlFor="identidade-unidade"
        className="text-sm font-normal text-app-text-primary dark:text-white/70 ml-1"
      >
        Unidade
      </label>
      <Select value={value ?? undefined} onValueChange={onChange} disabled={isLoading}>
        <SelectTrigger
          id="identidade-unidade"
          className="h-12 bg-app-bg-secondary border-app-border dark:bg-app-hover dark:border-app-border-dark rounded-2xl"
        >
          <SelectValue placeholder={isLoading ? 'Carregando unidades…' : 'Escolha a unidade'} />
        </SelectTrigger>
        <SelectContent>
          {unidades.map((u) => (
            <SelectItem key={u.id} value={u.id}>
              {u.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-app-text-muted">
        Há mais de uma unidade: nome, cidade, logotipo e o manual de serviços valem só para a
        unidade escolhida aqui (os pacientes de cada unidade veem o dela).
      </p>
    </div>
  )
}

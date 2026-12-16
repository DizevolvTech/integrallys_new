import Link from 'next/link'
import { Cake } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

// Aniversariantes do dashboard (administrador, gestor e recepção — #3175).

export function AniversariantesSemanaCard({
  aniversariantes,
}: {
  aniversariantes: Array<{ id: string; nome: string; diaAniversario: string }>
}) {
  const aniversariantesSemana = aniversariantes
  return (
    <Link
      href="/pacientes"
      className="rounded-integrallys-lg border border-app-border bg-app-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-app-border-dark dark:bg-app-card-dark"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-app-text-muted">
            Aniversariantes da semana
          </p>
          <h3 className="text-2xl font-medium text-app-text-primary dark:text-white">
            {aniversariantesSemana.length}
          </h3>
          <p className="text-sm text-app-text-muted">
            {aniversariantesSemana.length === 0
              ? 'Sem aniversariantes nos próximos 7 dias'
              : aniversariantesSemana
                  .slice(0, 3)
                  .map((p) => `${p.nome.split(' ')[0]} (${p.diaAniversario})`)
                  .join(', ')}
          </p>
        </div>
        <Cake className="h-5 w-5 text-app-primary" />
      </div>
    </Link>
  )
}

export function AniversariantesDiaCard({
  aniversariantes,
  className,
}: {
  aniversariantes: Array<{ id: string; name: string; date: string }>
  className?: string
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Aniversariantes do Dia</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {aniversariantes.length === 0 && (
            <p className="text-sm text-app-text-secondary dark:text-app-text-muted">
              Sem aniversariantes hoje.
            </p>
          )}
          {aniversariantes.map((person) => (
            <div
              key={person.id}
              className="flex items-center justify-between rounded-sm p-1 transition-colors hover:bg-app-bg-secondary dark:hover:bg-app-hover"
            >
              <span className="text-sm text-app-text-primary dark:text-white/80">
                {person.name}
              </span>
              <Badge variant="outline">{person.date}</Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

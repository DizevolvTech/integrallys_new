import Link from 'next/link'
import { AlertTriangle, Clock, FileText, Users } from 'lucide-react'

interface AtencaoCardsProps {
  retornos: { noPrazo?: number; limitePrazo: number; vencidos: number }
  prescricoes: { limitePrazo: number; vencidos: number }
  listaEsperaCount: number
}

/**
 * Atenção do dashboard (administrador, gestor e recepção — #3175): retornos e prescrições no prazo,
 * no limite ou vencidos e a lista de espera. Cada card é atalho para a lista já filtrada.
 */
export function AtencaoCards({ retornos, prescricoes, listaEsperaCount }: AtencaoCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {[
        {
          href: '/retornos?situacao=no_prazo',
          titulo: 'Retornos no prazo',
          valor: retornos.noPrazo ?? 0,
          sub: 'Ainda dentro do prazo',
          tom: 'green',
          icon: Clock,
        },
        {
          href: '/retornos?situacao=vencido',
          titulo: 'Retornos vencidos',
          valor: retornos.vencidos,
          sub: 'Prazo expirado, sem agendamento',
          tom: 'red',
          icon: AlertTriangle,
        },
        {
          href: '/retornos?situacao=limite',
          titulo: 'Retornos no limite',
          valor: retornos.limitePrazo,
          sub: 'Vencem nos próximos 10 dias',
          tom: 'amber',
          icon: Clock,
        },
        {
          href: '/relatorios?aba=prescricoes&situacao=vencido',
          titulo: 'Prescrições vencidas',
          valor: prescricoes.vencidos,
          sub: 'Validade expirada',
          tom: 'red',
          icon: FileText,
        },
        {
          href: '/relatorios?aba=prescricoes&situacao=limite_prazo',
          titulo: 'Prescrições no limite',
          valor: prescricoes.limitePrazo,
          sub: 'Vencem nos próximos 10 dias',
          tom: 'amber',
          icon: FileText,
        },
      ].map((item) => {
        const Icon = item.icon
        const cor =
          item.tom === 'red'
            ? 'border-red-200 bg-red-50/60 dark:border-red-900/40 dark:bg-red-950/20'
            : item.tom === 'green'
              ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/40 dark:bg-emerald-950/20'
              : 'border-amber-200 bg-amber-50/60 dark:border-amber-900/40 dark:bg-amber-950/20'
        const texto =
          item.tom === 'red'
            ? 'text-red-700 dark:text-red-300'
            : item.tom === 'green'
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-amber-700 dark:text-amber-300'
        return (
          <Link
            key={item.titulo}
            href={item.href}
            className={`rounded-integrallys-lg border p-4 transition-all hover:-translate-y-0.5 hover:shadow-md ${cor}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${texto}`}>
                  {item.titulo}
                </p>
                <h3 className={`text-2xl font-medium ${texto}`}>{item.valor}</h3>
                <p className="text-sm text-app-text-muted">{item.sub}</p>
              </div>
              <Icon className={`h-5 w-5 ${texto}`} />
            </div>
          </Link>
        )
      })}

      <Link
        href="/lista-espera"
        className="rounded-integrallys-lg border border-app-border bg-app-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-app-border-dark dark:bg-app-card-dark"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-app-text-muted">
              Lista de espera
            </p>
            <h3 className="text-2xl font-medium text-app-text-primary dark:text-white">
              {listaEsperaCount}
            </h3>
            <p className="text-sm text-app-text-muted">Pacientes aguardando agendamento</p>
          </div>
          <Users className="h-5 w-5 text-app-primary" />
        </div>
      </Link>
    </div>
  )
}

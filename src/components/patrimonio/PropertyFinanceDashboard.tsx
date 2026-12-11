import { useMemo, useState } from 'react'
import { ProgressBar } from '../financeiro/ProgressBar'
import { formatCurrency, formatDate } from '../../lib/format'
import {
  getPropertyFinancialDashboard,
  resolveInstallmentStatus,
} from '../../services/assetsApi'

type Dashboard = Awaited<ReturnType<typeof getPropertyFinancialDashboard>>

type PropertyFinanceDashboardProps = {
  dashboard: Dashboard
  acquisitionValue: number
  marketValue: number
}

type Filter =
  | 'all'
  | 'entrada'
  | 'documentacao'
  | 'financiamento'
  | 'paga'
  | 'pendente'
  | 'atrasada'

export function PropertyFinanceDashboard({
  dashboard,
  acquisitionValue,
  marketValue,
}: PropertyFinanceDashboardProps) {
  const [filter, setFilter] = useState<Filter>('all')

  const cards = [
    { key: 'entrada', title: 'Entrada / Construtora', data: dashboard.downPayment },
    { key: 'documentacao', title: 'Documentação', data: dashboard.documentation },
    { key: 'financiamento', title: 'Financiamento bancário', data: dashboard.financing },
  ] as const

  const rows = useMemo(() => {
    const groupKind = new Map(
      dashboard.groups.map((group) => [group.id, group.kind] as const),
    )
    return dashboard.upcoming
      .concat(
        // include paid for filter completeness from all buckets
        [...dashboard.downPayment.installments, ...dashboard.documentation.installments, ...dashboard.financing.installments]
          .filter((item) => !dashboard.upcoming.some((row) => row.item.id === item.id))
          .map((item) => {
            const paid = dashboard.finance.payments
              .filter((payment) => payment.installment_id === item.id)
              .reduce((sum, payment) => sum + Number(payment.amount), 0)
            return { item, status: resolveInstallmentStatus(item, paid), paid }
          }),
      )
      .filter((row) => {
        const kind = groupKind.get(row.item.payment_group_id) ?? 'outro'
        if (filter === 'entrada') return ['entrada', 'mensal', 'intermediaria', 'anual'].includes(kind)
        if (filter === 'documentacao') return kind === 'documentacao'
        if (filter === 'financiamento') return kind === 'financiamento'
        if (filter === 'paga') return row.status === 'paga'
        if (filter === 'pendente') return row.status === 'pendente' || row.status === 'parcial'
        if (filter === 'atrasada') return row.status === 'atrasada'
        return true
      })
      .sort((a, b) => a.item.due_date.localeCompare(b.item.due_date))
  }, [dashboard, filter])

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Aquisição" value={formatCurrency(acquisitionValue)} />
        <Metric label="Mercado" value={formatCurrency(marketValue)} />
        <Metric label="Total desembolsado" value={formatCurrency(dashboard.totalDisbursed)} />
        <Metric label="Compromissos restantes" value={formatCurrency(dashboard.totalRemaining)} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        {cards.map((card) => (
          <div key={card.key} className="rounded-2xl border border-line-soft bg-elevated/40 p-4">
            <div className="mb-2 flex items-start justify-between gap-2">
              <p className="text-sm font-medium text-snow">{card.title}</p>
              <span className="text-xs text-baby">{card.data.percent.toFixed(0)}%</span>
            </div>
            <ProgressBar value={card.data.percent} tone="emerald" />
            <div className="mt-3 space-y-1 text-xs text-fog">
              <p>
                Contratado:{' '}
                <span className="text-cloud">{formatCurrency(card.data.contracted)}</span>
              </p>
              <p>
                Pago: <span className="text-cloud">{formatCurrency(card.data.paid)}</span>
              </p>
              <p>
                Saldo: <span className="text-cloud">{formatCurrency(card.data.remaining)}</span>
              </p>
              <p>
                Parcelas: {card.data.paidCount}/{card.data.totalCount} · pendentes{' '}
                {card.data.pendingCount}
              </p>
              {card.data.nextDue && (
                <p>
                  Próximo: {formatDate(card.data.nextDue.due_date)} ·{' '}
                  {formatCurrency(Number(card.data.nextDue.current_amount))}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3 rounded-2xl border border-line-soft bg-elevated/30 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-snow">Próximos vencimentos</p>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'Todas'],
                ['entrada', 'Entrada'],
                ['documentacao', 'Documentação'],
                ['financiamento', 'Financiamento'],
                ['pendente', 'Pendentes'],
                ['atrasada', 'Vencidas'],
                ['paga', 'Pagas'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`rounded-full px-2.5 py-1 text-[11px] ${
                  filter === id ? 'bg-sky/20 text-baby' : 'border border-line-soft text-fog'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="text-xs text-fog">Nenhuma obrigação neste filtro.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-fog">
                <tr>
                  <th className="px-2 py-2">Parcela</th>
                  <th className="px-2 py-2">Vencimento</th>
                  <th className="px-2 py-2">Atualizado</th>
                  <th className="px-2 py-2">Pago</th>
                  <th className="px-2 py-2">Saldo</th>
                  <th className="px-2 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 40).map((row) => {
                  const remaining = Math.max(0, Number(row.item.current_amount) - row.paid)
                  return (
                    <tr key={row.item.id} className="border-t border-line-soft">
                      <td className="px-2 py-2 text-snow">
                        #{row.item.installment_number} {row.item.description}
                      </td>
                      <td className="px-2 py-2 text-fog">{formatDate(row.item.due_date)}</td>
                      <td className="px-2 py-2 text-cloud">
                        {formatCurrency(Number(row.item.current_amount))}
                      </td>
                      <td className="px-2 py-2 text-cloud">{formatCurrency(row.paid)}</td>
                      <td className="px-2 py-2 text-cloud">{formatCurrency(remaining)}</td>
                      <td className="px-2 py-2 capitalize text-fog">{row.status}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line-soft bg-panel/55 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-fog">{label}</p>
      <p className="text-sm font-medium text-snow">{value}</p>
    </div>
  )
}

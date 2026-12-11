import { Building2, Car, Package, Sofa } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MetricCard } from '../../components/financeiro/MetricCard'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { StateBlock } from '../../components/financeiro/StateBlock'
import { SimpleBars } from '../../components/patrimonio/SimpleBars'
import { useAsyncData } from '../../hooks/useAsyncData'
import { formatCurrency, formatDate } from '../../lib/format'
import { getPatrimonioDashboard } from '../../services/assetsApi'
import { ASSET_KIND_LABEL, ASSET_KIND_PATH, type AssetKind } from '../../types/patrimonio'

type PeriodFilter = 'all' | '6m' | '12m'

function filterByMonths<T extends { month: string }>(rows: T[], filter: PeriodFilter) {
  if (filter === 'all') return rows
  const months = filter === '6m' ? 6 : 12
  return rows.slice(Math.max(0, rows.length - months))
}

export function PatrimonioDashboardPage() {
  const { data, error, loading } = useAsyncData(getPatrimonioDashboard, [])
  const [period, setPeriod] = useState<PeriodFilter>('12m')

  const paymentPoints = useMemo(
    () =>
      filterByMonths(data?.paymentEvolution ?? [], period).map((item) => ({
        label: item.month,
        value: item.cumulative,
        secondary: item.amount,
      })),
    [data, period],
  )

  const marketPoints = useMemo(
    () =>
      filterByMonths(data?.marketEvolution ?? [], period).map((item) => ({
        label: item.month,
        value: item.amount,
      })),
    [data, period],
  )

  const netWorthPoints = useMemo(
    () =>
      filterByMonths(data?.netWorthEvolution ?? [], period).map((item) => ({
        label: item.month,
        value: item.netWorth,
        secondary: item.paid,
      })),
    [data, period],
  )

  return (
    <section className="pb-16">
      <PageHeader
        eyebrow="Patrimônio"
        title="Visão consolidada"
        description="Patrimônio líquido, pagamentos, valorização e próximos vencimentos."
        showPeriodPicker={false}
      />

      <StateBlock loading={loading} error={error} />

      {!loading && !error && data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Patrimônio líquido"
              value={formatCurrency(data.netWorth)}
              hint="Mercado − saldos pendentes"
              icon={Building2}
              tone="accent"
            />
            <MetricCard
              label="Valor de mercado"
              value={formatCurrency(data.marketTotal)}
              hint={`Aquisição ${formatCurrency(data.acquisitionTotal)}`}
              icon={Package}
              tone="positive"
            />
            <MetricCard
              label="Já pago"
              value={formatCurrency(data.paidTotal)}
              hint="Pagamentos registrados"
              icon={Sofa}
              tone="accent"
            />
            <MetricCard
              label="Saldo a pagar"
              value={formatCurrency(data.remainingTotal)}
              hint="Obrigações vinculadas"
              icon={Car}
              tone="negative"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['6m', '6 meses'],
                ['12m', '12 meses'],
                ['all', 'Todo período'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setPeriod(value)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  period === value
                    ? 'bg-sky/20 text-baby'
                    : 'border border-line-soft bg-panel text-fog'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SimpleBars title="Evolução do patrimônio líquido" points={netWorthPoints} tone="emerald" />
            <SimpleBars title="Evolução do valor de mercado" points={marketPoints} tone="sky" />
            <SimpleBars
              title="Pagamentos (acumulado / mês)"
              points={paymentPoints}
              tone="amber"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-line-soft bg-elevated/40 p-4">
              <p className="mb-4 text-sm font-medium text-snow">Distribuição por categoria</p>
              <div className="space-y-3">
                {data.distribution.map((item) => (
                  <Link
                    key={item.kind}
                    to={`/patrimonio/${ASSET_KIND_PATH[item.kind]}`}
                    className="block rounded-xl border border-line-soft bg-panel/50 px-3 py-3 transition hover:border-sky/35"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="text-sm text-snow">{ASSET_KIND_LABEL[item.kind]}</p>
                      <p className="text-xs text-fog">{data.byKind[item.kind]} bens</p>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px]">
                      <span className="text-cloud">Mercado {formatCurrency(item.market)}</span>
                      <span className="text-emerald-300">Pago {formatCurrency(item.paid)}</span>
                      <span className="text-rose-300">Resta {formatCurrency(item.remaining)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-line-soft bg-elevated/40 p-4">
              <p className="mb-4 text-sm font-medium text-snow">Próximos vencimentos</p>
              {data.upcoming.length === 0 ? (
                <p className="text-sm text-fog">Nenhuma parcela pendente no momento.</p>
              ) : (
                <ul className="space-y-2">
                  {data.upcoming.map((item) => (
                    <li key={`${item.asset.id}-${item.due.id}`}>
                      <Link
                        to={`/patrimonio/${ASSET_KIND_PATH[item.asset.kind]}/${item.asset.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-line-soft bg-panel/50 px-3 py-2 transition hover:border-sky/35"
                      >
                        <div>
                          <p className="text-sm text-snow">{item.asset.name}</p>
                          <p className="text-[11px] text-fog">
                            {item.due.description} · {formatDate(item.due.due_date)}
                          </p>
                        </div>
                        <p className="text-sm text-cloud">
                          {formatCurrency(Number(item.due.current_amount))}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-line-soft bg-elevated/40 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-snow">Bens ativos</p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ASSET_KIND_PATH) as AssetKind[]).map((kind) => (
                  <Link
                    key={kind}
                    to={`/patrimonio/${ASSET_KIND_PATH[kind]}`}
                    className="rounded-full border border-line-soft px-2.5 py-1 text-[11px] text-fog hover:text-baby"
                  >
                    {ASSET_KIND_LABEL[kind]}
                  </Link>
                ))}
              </div>
            </div>
            {data.assets.length === 0 ? (
              <StateBlock
                empty
                emptyTitle="Nenhum bem cadastrado"
                emptyDescription="Cadastre imóveis, veículos ou outros bens para montar sua visão patrimonial."
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {data.assets.map((asset) => {
                  const summary = data.summaries.find((item) => item.asset.id === asset.id)?.finance
                  return (
                    <Link
                      key={asset.id}
                      to={`/patrimonio/${ASSET_KIND_PATH[asset.kind]}/${asset.id}`}
                      className="rounded-xl border border-line-soft bg-panel/55 px-4 py-3 transition hover:border-sky/35"
                    >
                      <p className="text-sm font-medium text-snow">{asset.name}</p>
                      <p className="text-xs text-fog">{ASSET_KIND_LABEL[asset.kind]}</p>
                      <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                        <span className="text-cloud">
                          Mercado {formatCurrency(Number(asset.market_value))}
                        </span>
                        <span className="text-fog">
                          Pago {formatCurrency(summary?.totalPaid ?? 0)}
                        </span>
                        <span className="text-rose-300">
                          Resta {formatCurrency(summary?.remaining ?? 0)}
                        </span>
                        <span className="text-baby">
                          {(summary?.percentPaid ?? 0).toFixed(0)}% quitado
                        </span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

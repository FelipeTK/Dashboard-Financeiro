import { motion } from 'framer-motion'
import { formatCurrency } from '../../lib/format'
import type { MonthlyBalanceItem } from '../../services/financeApi'

type MonthlyBalanceChartProps = {
  items: MonthlyBalanceItem[]
}

export function MonthlyBalanceChart({ items }: MonthlyBalanceChartProps) {
  const maxAbs = Math.max(
    1,
    ...items.flatMap((item) => [item.income, item.expense, Math.abs(item.balance)]),
  )

  return (
    <div className="rounded-2xl border border-line-soft bg-elevated/40 p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-snow">Balanço mensal</h2>
          <p className="text-xs text-fog">Receitas, despesas e saldo nos últimos 6 meses</p>
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] text-fog">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Receitas
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-400" /> Despesas
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky" /> Saldo
          </span>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-fog">Sem dados suficientes ainda.</p>
      ) : (
        <div className="overflow-x-auto">
          <div className="flex min-w-[28rem] items-end justify-between gap-3 pt-2">
            {items.map((item, index) => (
              <div key={item.label} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-40 w-full items-end justify-center gap-1">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${(item.income / maxAbs) * 100}%` }}
                    transition={{ delay: index * 0.04 }}
                    title={`Receitas: ${formatCurrency(item.income)}`}
                    className="w-2.5 rounded-t-md bg-emerald-400 sm:w-3"
                  />
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${(item.expense / maxAbs) * 100}%` }}
                    transition={{ delay: index * 0.04 + 0.03 }}
                    title={`Despesas: ${formatCurrency(item.expense)}`}
                    className="w-2.5 rounded-t-md bg-rose-400 sm:w-3"
                  />
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{
                      height: `${(Math.abs(item.balance) / maxAbs) * 100}%`,
                    }}
                    transition={{ delay: index * 0.04 + 0.06 }}
                    title={`Saldo: ${formatCurrency(item.balance)}`}
                    className={`w-2.5 rounded-t-md sm:w-3 ${
                      item.balance >= 0 ? 'bg-sky' : 'bg-amber-400'
                    }`}
                  />
                </div>
                <div className="text-center">
                  <p className="text-[11px] font-medium text-cloud">{item.shortLabel}</p>
                  <p
                    className={`text-[10px] ${
                      item.balance >= 0 ? 'text-emerald-300/90' : 'text-rose-300/90'
                    }`}
                  >
                    {formatCurrency(item.balance)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { StateBlock } from '../../components/financeiro/StateBlock'
import { useFinancePeriod } from '../../context/FinancePeriodContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { getAppCurrency } from '../../lib/currencyStore'
import { formatCurrency } from '../../lib/format'
import { formatPeriodLabel, periodMonthKey } from '../../lib/period'
import {
  listAccounts,
  listCategories,
  listCreditCardPurchases,
  listTransactions,
  type Transaction,
} from '../../services/financeApi'

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

type DayItem = {
  id: string
  description: string
  amount: number
  category: string
  source: string
}

type DayBucket = {
  total: number
  items: DayItem[]
}

function buildMonthCells(year: number, month: number) {
  const daysInMonth = new Date(year, month, 0).getDate()
  // getDay(): 0=Dom ... 6=Sáb → deslocar para semana começando na segunda
  const firstWeekday = (new Date(year, month - 1, 1).getDay() + 6) % 7
  const cells: Array<{ day: number | null; date: string | null }> = []

  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push({ day: null, date: null })
  }

  const monthKey = periodMonthKey({ year, month })
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      day,
      date: `${monthKey}-${String(day).padStart(2, '0')}`,
    })
  }

  while (cells.length % 7 !== 0) {
    cells.push({ day: null, date: null })
  }

  return cells
}

function compactCurrency(value: number) {
  if (value >= 1000) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: getAppCurrency(),
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value)
  }
  return formatCurrency(value)
}

export function CalendarioPage() {
  const { period } = useFinancePeriod()
  const [hoveredDate, setHoveredDate] = useState<string | null>(null)

  const { data, error, loading } = useAsyncData(async () => {
    const [transactions, categories, accounts, purchases] = await Promise.all([
      listTransactions(period),
      listCategories(),
      listAccounts(),
      listCreditCardPurchases(period),
    ])
    return { transactions, categories, accounts, purchases }
  }, [period.year, period.month])

  const cells = useMemo(
    () => buildMonthCells(period.year, period.month),
    [period.year, period.month],
  )

  const byDay = useMemo(() => {
    const map = new Map<string, DayBucket>()
    const categories = data?.categories ?? []
    const accounts = data?.accounts ?? []

    const push = (date: string, item: DayItem) => {
      const current = map.get(date) ?? { total: 0, items: [] }
      current.total += item.amount
      current.items.push(item)
      map.set(date, current)
    }

    for (const tx of (data?.transactions ?? []) as Transaction[]) {
      if (tx.type !== 'expense') continue
      const category = categories.find((item) => item.id === tx.category_id)?.name ?? 'Sem categoria'
      const account = accounts.find((item) => item.id === tx.account_id)?.name ?? 'Conta'
      push(tx.occurred_on, {
        id: tx.id,
        description: tx.description,
        amount: Number(tx.amount),
        category,
        source: account,
      })
    }

    for (const purchase of data?.purchases ?? []) {
      const category =
        categories.find((item) => item.id === purchase.category_id)?.name ?? 'Cartão'
      push(purchase.purchased_on, {
        id: purchase.id,
        description: purchase.description,
        amount: Number(purchase.amount),
        category,
        source: 'Cartão de crédito',
      })
    }

    for (const bucket of map.values()) {
      bucket.items.sort((a, b) => b.amount - a.amount)
    }

    return map
  }, [data])

  const monthExpenseTotal = useMemo(() => {
    let total = 0
    for (const bucket of byDay.values()) total += bucket.total
    return total
  }, [byDay])

  const todayKey = useMemo(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  }, [])

  return (
    <section className="pb-16 sm:pb-20">
      <PageHeader
        title="Calendário"
        description={`Gastos diários de ${formatPeriodLabel(period)}. Passe o mouse no dia para ver o detalhe.`}
      />

      <StateBlock loading={loading} error={error} />

      {!loading && !error && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 pb-4">
          <div className="flex flex-wrap items-end justify-between gap-2 rounded-2xl border border-line-soft bg-elevated/40 px-4 py-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-fog">Total de gastos no mês</p>
              <p className="text-xl font-semibold text-snow">{formatCurrency(monthExpenseTotal)}</p>
            </div>
            <p className="text-xs text-fog">
              {byDay.size} dia{byDay.size === 1 ? '' : 's'} com lançamentos
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-line-soft bg-elevated/35 p-3 sm:p-4">
            <div className="mb-2 grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((label) => (
                <div
                  key={label}
                  className="px-1 py-1 text-center text-[11px] font-medium uppercase tracking-wide text-fog"
                >
                  {label}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((cell, index) => {
                if (!cell.date || cell.day === null) {
                  return (
                    <div
                      key={`empty-${index}`}
                      className="min-h-[5.5rem] rounded-xl border border-transparent bg-transparent"
                    />
                  )
                }

                const bucket = byDay.get(cell.date)
                const hasExpenses = Boolean(bucket && bucket.total > 0)
                const isToday = cell.date === todayKey
                const isHovered = hoveredDate === cell.date
                const row = Math.floor(index / 7)
                const totalRows = cells.length / 7
                const flipUp = row >= totalRows - 2

                return (
                  <div
                    key={cell.date}
                    className="relative"
                    onMouseEnter={() => setHoveredDate(cell.date)}
                    onMouseLeave={() =>
                      setHoveredDate((current) => (current === cell.date ? null : current))
                    }
                  >
                    <div
                      className={`flex min-h-[5.5rem] flex-col rounded-xl border px-2 py-2 transition ${
                        hasExpenses
                          ? 'border-rose-400/25 bg-rose-500/10'
                          : 'border-line-soft bg-panel/50'
                      } ${isToday ? 'ring-1 ring-sky/40' : ''} ${
                        isHovered ? 'border-sky/40 bg-sky/10' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-semibold ${
                            isToday ? 'text-baby' : 'text-cloud'
                          }`}
                        >
                          {cell.day}
                        </span>
                        {hasExpenses && (
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-300/80" />
                        )}
                      </div>

                      {hasExpenses ? (
                        <div className="mt-auto pt-2">
                          <p className="text-[11px] font-semibold leading-tight text-rose-200">
                            {compactCurrency(bucket!.total)}
                          </p>
                          <p className="mt-0.5 text-[10px] text-fog">
                            {bucket!.items.length} gasto
                            {bucket!.items.length === 1 ? '' : 's'}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-auto pt-2 text-[10px] text-fog/70">—</p>
                      )}
                    </div>

                    {isHovered && hasExpenses && (
                      <div
                        className={`pointer-events-none absolute left-1/2 z-40 w-64 -translate-x-1/2 ${
                          flipUp
                            ? 'bottom-[calc(100%-0.35rem)] pb-2'
                            : 'top-[calc(100%-0.35rem)] pt-2'
                        }`}
                      >
                        <div className="rounded-2xl border border-line-soft bg-elevated p-3 shadow-xl shadow-black/30">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-cloud">Dia {cell.day}</p>
                            <p className="text-xs font-semibold text-rose-200">
                              {formatCurrency(bucket!.total)}
                            </p>
                          </div>
                          <ul className="max-h-48 space-y-2 overflow-y-auto">
                            {bucket!.items.map((item) => (
                              <li key={item.id} className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium text-snow">
                                    {item.description}
                                  </p>
                                  <p className="truncate text-[10px] text-fog">
                                    {item.category} · {item.source}
                                  </p>
                                </div>
                                <p className="shrink-0 text-xs font-medium text-rose-200">
                                  {formatCurrency(item.amount)}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </motion.div>
      )}
    </section>
  )
}

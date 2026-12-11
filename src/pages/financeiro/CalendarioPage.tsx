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
import type { MoneyFlow } from '../../types/database'

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

type DayItem = {
  id: string
  description: string
  amount: number
  category: string
  source: string
  type: MoneyFlow
}

type DayBucket = {
  incomeTotal: number
  expenseTotal: number
  items: DayItem[]
}

function buildMonthCells(year: number, month: number) {
  const daysInMonth = new Date(year, month, 0).getDate()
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
      const current = map.get(date) ?? { incomeTotal: 0, expenseTotal: 0, items: [] }
      if (item.type === 'income') current.incomeTotal += item.amount
      else current.expenseTotal += item.amount
      current.items.push(item)
      map.set(date, current)
    }

    for (const tx of (data?.transactions ?? []) as Transaction[]) {
      if (tx.type !== 'income' && tx.type !== 'expense') continue
      if ('is_ignored' in tx && tx.is_ignored) continue
      const category = categories.find((item) => item.id === tx.category_id)?.name ?? 'Sem categoria'
      const account = accounts.find((item) => item.id === tx.account_id)?.name ?? 'Conta'
      push(tx.occurred_on, {
        id: tx.id,
        description: tx.description,
        amount: Number(tx.amount),
        category,
        source: account,
        type: tx.type,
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
        type: 'expense',
      })
    }

    for (const bucket of map.values()) {
      bucket.items.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'income' ? -1 : 1
        return b.amount - a.amount
      })
    }

    return map
  }, [data])

  const monthTotals = useMemo(() => {
    let income = 0
    let expense = 0
    for (const bucket of byDay.values()) {
      income += bucket.incomeTotal
      expense += bucket.expenseTotal
    }
    return { income, expense }
  }, [byDay])

  const todayKey = useMemo(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  }, [])

  return (
    <section>
      <PageHeader
        title="Calendário"
        description={`Receitas e despesas de ${formatPeriodLabel(period)}. Passe o mouse no dia para ver o detalhe.`}
      />

      <StateBlock loading={loading} error={error} />

      {!loading && !error && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-line-soft bg-elevated/40 px-4 py-3">
            <div className="flex flex-wrap gap-6">
              <div>
                <p className="text-xs uppercase tracking-wide text-fog">Receitas no mês</p>
                <p className="money-income text-xl font-semibold">
                  {formatCurrency(monthTotals.income)}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-fog">Despesas no mês</p>
                <p className="money-expense text-xl font-semibold">
                  {formatCurrency(monthTotals.expense)}
                </p>
              </div>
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
                const hasIncome = Boolean(bucket && bucket.incomeTotal > 0)
                const hasExpense = Boolean(bucket && bucket.expenseTotal > 0)
                const hasItems = hasIncome || hasExpense
                const isToday = cell.date === todayKey
                const isHovered = hoveredDate === cell.date
                const row = Math.floor(index / 7)
                const totalRows = cells.length / 7
                const flipUp = row >= totalRows - 2

                const cellTone = hasIncome && hasExpense
                  ? 'border-line bg-elevated'
                  : hasIncome
                    ? 'summary-income'
                    : hasExpense
                      ? 'summary-expense'
                      : 'border-line-soft bg-panel'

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
                      className={`flex min-h-[5.5rem] flex-col rounded-xl border px-2 py-2 transition ${cellTone} ${
                        isToday ? 'ring-2 ring-sky/55' : ''
                      } ${isHovered ? 'ring-2 ring-sky/45' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-bold ${
                            isToday ? 'text-sky' : 'text-snow'
                          }`}
                        >
                          {cell.day}
                        </span>
                        <span className="flex items-center gap-1">
                          {hasIncome ? (
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                          ) : null}
                          {hasExpense ? (
                            <span className="h-2 w-2 rounded-full bg-rose-500" />
                          ) : null}
                        </span>
                      </div>

                      {hasItems ? (
                        <div className="mt-auto space-y-0.5 pt-2">
                          {hasIncome ? (
                            <p className="money-income text-[11px] font-bold leading-tight">
                              +{compactCurrency(bucket!.incomeTotal)}
                            </p>
                          ) : null}
                          {hasExpense ? (
                            <p className="money-expense text-[11px] font-bold leading-tight">
                              -{compactCurrency(bucket!.expenseTotal)}
                            </p>
                          ) : null}
                          <p className="text-[10px] font-medium text-cloud">
                            {bucket!.items.length} lanç.
                          </p>
                        </div>
                      ) : (
                        <p className="mt-auto pt-2 text-[10px] text-fog">—</p>
                      )}
                    </div>

                    {isHovered && hasItems ? (
                      <div
                        className={`pointer-events-none absolute left-1/2 z-40 w-64 -translate-x-1/2 ${
                          flipUp
                            ? 'bottom-[calc(100%-0.35rem)] pb-2'
                            : 'top-[calc(100%-0.35rem)] pt-2'
                        }`}
                      >
                        <div className="rounded-2xl border border-line bg-surface p-3 shadow-xl shadow-black/30">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-snow">Dia {cell.day}</p>
                            <div className="text-right text-[11px]">
                              {hasIncome ? (
                                <p className="money-income font-bold">
                                  +{formatCurrency(bucket!.incomeTotal)}
                                </p>
                              ) : null}
                              {hasExpense ? (
                                <p className="money-expense font-bold">
                                  -{formatCurrency(bucket!.expenseTotal)}
                                </p>
                              ) : null}
                            </div>
                          </div>
                          <ul className="max-h-48 space-y-2 overflow-y-auto">
                            {bucket!.items.map((item) => (
                              <li key={item.id} className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-snow">
                                    {item.description}
                                  </p>
                                  <p className="truncate text-[10px] text-cloud">
                                    {item.category} · {item.source}
                                  </p>
                                </div>
                                <p
                                  className={`shrink-0 text-xs font-bold ${
                                    item.type === 'income' ? 'money-income' : 'money-expense'
                                  }`}
                                >
                                  {item.type === 'income' ? '+' : '-'}
                                  {formatCurrency(item.amount)}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ) : null}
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

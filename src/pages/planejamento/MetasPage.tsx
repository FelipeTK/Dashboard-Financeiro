import { motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { ProgressBar } from '../../components/financeiro/ProgressBar'
import { StateBlock } from '../../components/financeiro/StateBlock'
import { FormModal } from '../../components/ui/FormModal'
import { MoneyInput } from '../../components/ui/MoneyInput'
import { useFinancePeriod } from '../../context/FinancePeriodContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { formatCurrency } from '../../lib/format'
import { formatPeriodLabel, periodMonthStart } from '../../lib/period'
import {
  listBudgets,
  listCategories,
  listTransactions,
  spentByCategory,
  upsertBudget,
} from '../../services/financeApi'

export function MetasPage() {
  const { period } = useFinancePeriod()
  const { data, error, loading, reload } = useAsyncData(async () => {
    const [budgets, categories, transactions] = await Promise.all([
      listBudgets(period),
      listCategories(),
      listTransactions(period),
    ])
    return { budgets, categories, transactions }
  }, [period.year, period.month])

  const [openForm, setOpenForm] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [budgetForm, setBudgetForm] = useState({ category_id: '', amount_limit: 0 })
  const expenseCategories = (data?.categories ?? []).filter((item) => item.type === 'expense')
  const monthBudgets = useMemo(() => data?.budgets ?? [], [data])

  const onUpsertBudget = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)
    try {
      await upsertBudget({
        category_id: budgetForm.category_id,
        amount_limit: budgetForm.amount_limit,
        month: periodMonthStart(period),
      })
      setBudgetForm({ category_id: '', amount_limit: 0 })
      setOpenForm(false)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar meta')
    }
  }

  return (
    <section className="pb-12">
      <PageHeader
        eyebrow="Planejamento"
        title="Metas financeiras"
        description={`Limites mensais por categoria em ${formatPeriodLabel(period)}.`}
        actions={
          <button
            type="button"
            onClick={() => setOpenForm(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-sky/30 bg-sky/15 px-3.5 py-2.5 text-sm font-medium text-baby transition hover:bg-sky/25"
          >
            <Plus size={16} />
            Nova meta
          </button>
        }
      />

      <StateBlock loading={loading} error={error} />
      {formError && (
        <p className="mb-4 rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          {formError}
        </p>
      )}

      <FormModal
        open={openForm}
        onClose={() => setOpenForm(false)}
        title="Nova meta financeira"
        eyebrow="Planejamento"
      >
        <form onSubmit={onUpsertBudget} className="grid gap-3">
          <select
            required
            value={budgetForm.category_id}
            onChange={(event) =>
              setBudgetForm((prev) => ({ ...prev, category_id: event.target.value }))
            }
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
          >
            <option value="">Categoria</option>
            {expenseCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <MoneyInput
            required
            value={budgetForm.amount_limit}
            onChange={(value) => setBudgetForm((prev) => ({ ...prev, amount_limit: value }))}
            placeholder="Limite"
          />
          <button type="submit" className="h-10 rounded-xl bg-sky/20 text-sm font-medium text-baby">
            Salvar meta
          </button>
        </form>
      </FormModal>

      {!loading && !error && data && (
        <div className="space-y-3">
            {monthBudgets.length === 0 ? (
              <StateBlock
                empty
                emptyTitle="Sem metas no mês"
                emptyDescription="Defina um limite por categoria para acompanhar o gasto."
              />
            ) : (
              monthBudgets.map((budget, index) => {
                const category = data.categories.find((item) => item.id === budget.category_id)
                const spent = spentByCategory(data.transactions, budget.category_id)
                const percent = Number(budget.amount_limit)
                  ? Math.min(100, (spent / Number(budget.amount_limit)) * 100)
                  : 0
                return (
                  <motion.div
                    key={budget.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04 }}
                    className="rounded-2xl border border-line-soft bg-elevated/45 p-4"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: category?.color }}
                        />
                        <p className="text-sm font-medium text-snow">{category?.name}</p>
                      </div>
                      <p className="text-xs text-fog">
                        {formatCurrency(spent)} / {formatCurrency(Number(budget.amount_limit))}
                      </p>
                    </div>
                    <ProgressBar
                      value={percent}
                      tone={percent >= 100 ? 'rose' : percent >= 80 ? 'amber' : 'sky'}
                    />
                  </motion.div>
                )
              })
            )}
        </div>
      )}
    </section>
  )
}

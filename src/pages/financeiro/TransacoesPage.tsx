import { AnimatePresence, motion } from 'framer-motion'
import {
  Ban,
  CheckCircle2,
  Filter,
  Pencil,
  Pin,
  Plus,
  Repeat,
  Search,
} from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { StateBlock } from '../../components/financeiro/StateBlock'
import { DatePicker } from '../../components/ui/DatePicker'
import { FormModal } from '../../components/ui/FormModal'
import { FormToggleRow } from '../../components/ui/FormToggleRow'
import { MoneyInput } from '../../components/ui/MoneyInput'
import { Select } from '../../components/ui/Select'
import { useFinancePeriod } from '../../context/FinancePeriodContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { formatCurrency, formatDate } from '../../lib/format'
import { formatPeriodLabel, periodMonthStart } from '../../lib/period'
import {
  createTransaction,
  listAccounts,
  listCategories,
  listTransactions,
} from '../../services/financeApi'
import type { MoneyFlow as Flow, RecurrenceFrequency } from '../../types/database'

const filters: Array<{ id: 'all' | Flow; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'income', label: 'Receitas' },
  { id: 'expense', label: 'Despesas' },
]

const recurrenceOptions: Array<{ value: RecurrenceFrequency; label: string }> = [
  { value: 'weekly', label: 'Semanas' },
  { value: 'monthly', label: 'Meses' },
  { value: 'bimonthly', label: 'Bimestres' },
  { value: 'quarterly', label: 'Trimestres' },
  { value: 'semiannual', label: 'Semestres' },
  { value: 'yearly', label: 'Anos' },
]

const emptyForm = (occurredOn: string) => ({
  description: '',
  amount: 0,
  type: 'expense' as Flow,
  account_id: '',
  category_id: '',
  occurred_on: occurredOn,
  notes: '',
  received: true,
  ignored: false,
  is_fixed: false,
  repeat: false,
  recurrence_count: 2,
  recurrence_frequency: 'monthly' as RecurrenceFrequency,
})

export function TransacoesPage() {
  const { period } = useFinancePeriod()
  const { data, error, loading, reload } = useAsyncData(async () => {
    const [transactions, accounts, categories] = await Promise.all([
      listTransactions(period),
      listAccounts(),
      listCategories(),
    ])
    return { transactions, accounts, categories }
  }, [period.year, period.month])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | Flow>('all')
  const [openForm, setOpenForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [form, setForm] = useState(() => emptyForm(periodMonthStart(period)))

  useEffect(() => {
    setForm((prev) => ({ ...prev, occurred_on: periodMonthStart(period) }))
  }, [period.year, period.month])

  const filtered = useMemo(() => {
    const transactions = data?.transactions ?? []
    const categories = data?.categories ?? []
    const accounts = data?.accounts ?? []

    return transactions
      .filter((tx) => (filter === 'all' ? true : tx.type === filter))
      .filter((tx) => {
        const category = categories.find((item) => item.id === tx.category_id)?.name ?? ''
        const account = accounts.find((item) => item.id === tx.account_id)?.name ?? ''
        const haystack = `${tx.description} ${category} ${account} ${tx.notes ?? ''}`.toLowerCase()
        return haystack.includes(query.trim().toLowerCase())
      })
  }, [data, filter, query])

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, tx) => {
        if ('is_ignored' in tx && tx.is_ignored) return acc
        if (tx.type === 'income') acc.income += Number(tx.amount)
        else acc.expense += Number(tx.amount)
        return acc
      },
      { income: 0, expense: 0 },
    )
  }, [filtered])

  const categoriesForType = (data?.categories ?? []).filter((item) => item.type === form.type)
  const receivedLabel = form.type === 'income' ? 'Foi recebida' : 'Foi paga'
  const fixedLabel = form.type === 'income' ? 'Receita fixa' : 'Despesa fixa'

  const onCreate = async (event: FormEvent) => {
    event.preventDefault()
    setFormError(null)
    if (!form.account_id) {
      setFormError('Selecione uma conta.')
      return
    }
    if (!form.category_id) {
      setFormError('Selecione uma categoria.')
      return
    }
    if (!(form.amount > 0)) {
      setFormError('Informe um valor válido.')
      return
    }
    if (!form.occurred_on) {
      setFormError('Informe a data do lançamento.')
      return
    }
    if (form.repeat && (!(form.recurrence_count > 1) || form.recurrence_count > 120)) {
      setFormError('Informe quantas vezes repetir (entre 2 e 120).')
      return
    }

    setSaving(true)
    try {
      await createTransaction({
        description: form.description.trim(),
        amount: form.amount,
        type: form.type,
        account_id: form.account_id,
        category_id: form.category_id,
        occurred_on: form.occurred_on,
        notes: form.notes,
        status: form.received ? 'cleared' : 'pending',
        is_ignored: form.ignored,
        is_fixed: form.is_fixed,
        repeat: form.repeat,
        recurrence_count: form.recurrence_count,
        recurrence_frequency: form.recurrence_frequency,
      })
      setOpenForm(false)
      setForm(emptyForm(periodMonthStart(period)))
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <PageHeader
        title="Transações"
        description={`Lançamentos de ${formatPeriodLabel(period)}. Filtre, busque e registre novas movimentações.`}
        actions={
          <button
            type="button"
            onClick={() => {
              setFormError(null)
              setForm(emptyForm(periodMonthStart(period)))
              setOpenForm(true)
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-sky/30 bg-sky/15 px-3.5 py-2.5 text-sm font-medium text-baby transition hover:bg-sky/25"
          >
            <Plus size={16} />
            Novo lançamento
          </button>
        }
      />

      <StateBlock loading={loading} error={error} />

      <FormModal
        open={openForm}
        onClose={() => setOpenForm(false)}
        title="Novo lançamento"
        eyebrow="Financeiro"
      >
        <form onSubmit={onCreate} className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={form.description}
            onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
            placeholder="Descrição"
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none focus:border-sky/40"
          />
          <MoneyInput
            required
            value={form.amount}
            onChange={(value) => setForm((prev) => ({ ...prev, amount: value }))}
            placeholder="Valor"
          />
          <Select
            aria-label="Tipo"
            value={form.type}
            onChange={(value) =>
              setForm((prev) => ({
                ...prev,
                type: value as Flow,
                category_id: '',
              }))
            }
            options={[
              { value: 'expense', label: 'Despesa' },
              { value: 'income', label: 'Receita' },
            ]}
          />
          <Select
            required
            aria-label="Conta"
            placeholder="Conta"
            value={form.account_id}
            onChange={(value) => setForm((prev) => ({ ...prev, account_id: value }))}
            options={(data?.accounts ?? []).map((account) => ({
              value: account.id,
              label: account.name,
            }))}
          />
          <Select
            required
            aria-label="Categoria"
            placeholder="Categoria"
            value={form.category_id}
            onChange={(value) => setForm((prev) => ({ ...prev, category_id: value }))}
            options={categoriesForType.map((category) => ({
              value: category.id,
              label: category.name,
              color: category.color,
            }))}
          />
          <DatePicker
            required
            aria-label="Data"
            placeholder="Data"
            value={form.occurred_on}
            onChange={(occurred_on) => setForm((prev) => ({ ...prev, occurred_on }))}
          />

          <div className="sm:col-span-2 space-y-2">
            <label className="flex items-center gap-3 rounded-xl border border-line-soft bg-panel px-3 py-2.5">
              <Pencil size={16} className="shrink-0 text-fog" />
              <input
                value={form.notes}
                onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
                placeholder="Observação"
                className="h-7 w-full bg-transparent text-sm text-snow outline-none placeholder:text-fog"
              />
            </label>

            <FormToggleRow
              icon={CheckCircle2}
              label={receivedLabel}
              checked={form.received}
              onChange={(received) => setForm((prev) => ({ ...prev, received }))}
            />

            <FormToggleRow
              icon={Ban}
              label="Ignorar"
              checked={form.ignored}
              onChange={(ignored) => setForm((prev) => ({ ...prev, ignored }))}
            />

            <FormToggleRow
              icon={Pin}
              label={fixedLabel}
              checked={form.is_fixed}
              onChange={(is_fixed) => setForm((prev) => ({ ...prev, is_fixed }))}
            />

            <FormToggleRow
              icon={Repeat}
              label="Repetir"
              checked={form.repeat}
              onChange={(repeat) => setForm((prev) => ({ ...prev, repeat }))}
            >
              {form.repeat ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex h-10 items-center gap-2 rounded-xl border border-line-soft bg-panel px-3 text-sm text-cloud">
                    <input
                      type="number"
                      min={2}
                      max={120}
                      required={form.repeat}
                      value={form.recurrence_count}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          recurrence_count: Number(event.target.value) || 2,
                        }))
                      }
                      className="w-16 bg-transparent text-snow outline-none"
                    />
                    <span className="text-fog">vezes</span>
                  </label>
                  <Select
                    aria-label="Frequência"
                    value={form.recurrence_frequency}
                    onChange={(value) =>
                      setForm((prev) => ({
                        ...prev,
                        recurrence_frequency: value as RecurrenceFrequency,
                      }))
                    }
                    options={recurrenceOptions}
                  />
                </div>
              ) : null}
            </FormToggleRow>
          </div>

          {formError && <p className="sm:col-span-2 text-sm text-rose-300">{formError}</p>}
          {(data?.accounts.length ?? 0) === 0 && (
            <p className="sm:col-span-2 text-sm text-amber-200">
              Cadastre uma conta antes de lançar.
            </p>
          )}
          <button
            type="submit"
            disabled={saving || (data?.accounts.length ?? 0) === 0}
            className="h-10 rounded-xl bg-sky/90 text-sm font-semibold text-ink transition hover:bg-baby disabled:opacity-50 sm:col-span-2"
          >
            {saving ? 'Salvando...' : 'Salvar lançamento'}
          </button>
        </form>
      </FormModal>

      {!loading && !error && data && (
        <>
          <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {filters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                    filter === item.id
                      ? 'bg-sky/20 text-baby'
                      : 'bg-elevated/60 text-fog hover:text-cloud'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-line-soft bg-elevated/60 px-3">
              <Search size={15} className="text-fog" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar lançamento, categoria ou conta..."
                className="h-10 w-full min-w-0 bg-transparent text-sm text-snow outline-none placeholder:text-fog/70 sm:w-72"
              />
              <Filter size={15} className="text-fog" />
            </div>
          </div>

          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line-soft bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              Receitas filtradas: <strong>{formatCurrency(totals.income)}</strong>
            </div>
            <div className="rounded-xl border border-line-soft bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              Despesas filtradas: <strong>{formatCurrency(totals.expense)}</strong>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line-soft bg-elevated/40">
            <AnimatePresence mode="popLayout">
              {filtered.length === 0 ? (
                <StateBlock
                  empty
                  emptyTitle="Nenhuma transação"
                  emptyDescription="Crie um lançamento para começar a acompanhar seu fluxo."
                />
              ) : (
                filtered.map((tx, index) => {
                  const category = data.categories.find((item) => item.id === tx.category_id)
                  const account = data.accounts.find((item) => item.id === tx.account_id)
                  return (
                    <motion.div
                      key={tx.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ delay: Math.min(index * 0.03, 0.2) }}
                      className={`grid gap-2 border-b border-line-soft/70 px-4 py-3 last:border-b-0 md:grid-cols-[1.4fr_1fr_1fr_0.8fr_0.9fr] md:items-center md:gap-3 ${
                        tx.is_ignored ? 'opacity-55' : ''
                      }`}
                    >
                      <div>
                        <p className="text-sm font-medium text-snow">{tx.description}</p>
                        <p className="flex items-center gap-1.5 text-xs capitalize text-fog md:hidden">
                          {category?.color ? (
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: category.color }}
                            />
                          ) : null}
                          {category?.name} · {formatDate(tx.occurred_on)}
                        </p>
                        {tx.notes ? (
                          <p className="mt-0.5 truncate text-[11px] text-fog">{tx.notes}</p>
                        ) : null}
                      </div>
                      <p className="hidden items-center gap-2 text-sm text-cloud md:flex">
                        {category?.color ? (
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: category.color }}
                          />
                        ) : null}
                        {category?.name}
                      </p>
                      <p className="hidden text-sm text-cloud md:block">{account?.name}</p>
                      <p className="hidden text-sm text-fog md:block">{formatDate(tx.occurred_on)}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
                        <div className="flex flex-wrap gap-1">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wide ${
                              tx.status === 'pending'
                                ? 'bg-amber-400/15 text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {tx.status === 'pending'
                              ? tx.type === 'income'
                                ? 'A receber'
                                : 'A pagar'
                              : tx.type === 'income'
                                ? 'Recebida'
                                : 'Paga'}
                          </span>
                          {tx.is_ignored ? (
                            <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] uppercase tracking-wide text-amber-200">
                              Ignorada
                            </span>
                          ) : null}
                          {tx.is_fixed ? (
                            <span className="rounded-full bg-sky/15 px-2 py-0.5 text-[10px] uppercase tracking-wide text-baby">
                              Fixa
                            </span>
                          ) : null}
                          {tx.recurrence_group_id ? (
                            <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] uppercase tracking-wide text-fog">
                              {tx.recurrence_index}/{tx.recurrence_count}
                            </span>
                          ) : null}
                        </div>
                        <p
                          className={`text-sm font-semibold md:ml-3 ${
                            tx.type === 'income' ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatCurrency(Number(tx.amount))}
                        </p>
                      </div>
                    </motion.div>
                  )
                })
              )}
            </AnimatePresence>
          </div>
        </>
      )}
    </section>
  )
}

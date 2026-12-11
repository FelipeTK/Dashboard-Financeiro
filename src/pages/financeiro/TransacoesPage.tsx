import { AnimatePresence, motion } from 'framer-motion'
import {
  Ban,
  CheckCircle2,
  Download,
  Filter,
  Pencil,
  Pin,
  Plus,
  Repeat,
  Search,
  Trash2,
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
import { exportTransactionsPdf } from '../../lib/exportTransactionsPdf'
import { formatCurrency, formatDate } from '../../lib/format'
import { formatPeriodLabel, periodMonthStart, periodRange } from '../../lib/period'
import {
  createTransaction,
  deleteTransaction,
  listAccounts,
  listCategories,
  listTransactions,
  listTransactionsFiltered,
  updateTransaction,
  type Transaction,
} from '../../services/financeApi'
import type { MoneyFlow as Flow, RecurrenceFrequency } from '../../types/database'

const filters: Array<{ id: Flow; label: string }> = [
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
  const [filter, setFilter] = useState<Flow>('income')
  const [openForm, setOpenForm] = useState(false)
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [form, setForm] = useState(() => emptyForm(periodMonthStart(period)))
  const [openExport, setOpenExport] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [exportForm, setExportForm] = useState(() => {
    const range = periodRange(period)
    return {
      start: range.start,
      end: range.end,
      account_id: '',
      category_id: '',
      type: '' as '' | Flow,
    }
  })

  useEffect(() => {
    if (editingTx) return
    setForm((prev) => ({ ...prev, occurred_on: periodMonthStart(period) }))
  }, [period.year, period.month, editingTx])

  const openCreate = () => {
    setEditingTx(null)
    setFormError(null)
    setForm(emptyForm(periodMonthStart(period)))
    setOpenForm(true)
  }

  const openExportModal = () => {
    const range = periodRange(period)
    setExportError(null)
    setExportForm({
      start: range.start,
      end: range.end,
      account_id: '',
      category_id: '',
      type: '',
    })
    setOpenExport(true)
  }

  const onExportPdf = async (event: FormEvent) => {
    event.preventDefault()
    if (!exportForm.start || !exportForm.end) {
      setExportError('Informe o período completo.')
      return
    }
    if (exportForm.start > exportForm.end) {
      setExportError('A data inicial deve ser anterior à data final.')
      return
    }

    setExporting(true)
    setExportError(null)
    try {
      const accounts = data?.accounts ?? []
      const categories = data?.categories ?? []
      const transactions = await listTransactionsFiltered({
        start: exportForm.start,
        end: exportForm.end,
        account_id: exportForm.account_id || null,
        category_id: exportForm.category_id || null,
        type: exportForm.type || null,
      })

      exportTransactionsPdf({
        transactions,
        accounts,
        categories,
        filters: {
          start: exportForm.start,
          end: exportForm.end,
          accountLabel:
            accounts.find((item) => item.id === exportForm.account_id)?.name ?? 'Todas',
          categoryLabel:
            categories.find((item) => item.id === exportForm.category_id)?.name ?? 'Todas',
          typeLabel:
            exportForm.type === 'income'
              ? 'Receitas'
              : exportForm.type === 'expense'
                ? 'Despesas'
                : 'Todos',
        },
      })
      setOpenExport(false)
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Erro ao exportar PDF')
    } finally {
      setExporting(false)
    }
  }

  const openEdit = (tx: Transaction) => {
    setEditingTx(tx)
    setFormError(null)
    const isFixed = Boolean(tx.is_fixed)
    const isRepeating =
      !isFixed && Boolean(tx.recurrence_count) && Number(tx.recurrence_count) > 1
    setForm({
      description: tx.description,
      amount: Number(tx.amount),
      type: tx.type,
      account_id: tx.account_id,
      category_id: tx.category_id,
      occurred_on: tx.occurred_on,
      notes: tx.notes ?? '',
      received: tx.status !== 'pending',
      ignored: Boolean(tx.is_ignored),
      is_fixed: isFixed,
      repeat: isRepeating,
      recurrence_count: tx.recurrence_count && tx.recurrence_count > 1 ? tx.recurrence_count : 2,
      recurrence_frequency: (tx.recurrence_frequency as RecurrenceFrequency) || 'monthly',
    })
    setOpenForm(true)
  }

  const closeForm = () => {
    setOpenForm(false)
    setEditingTx(null)
    setFormError(null)
  }

  const filtered = useMemo(() => {
    const transactions = data?.transactions ?? []
    const categories = data?.categories ?? []
    const accounts = data?.accounts ?? []

    return transactions
      .filter((tx) => tx.type === filter)
      .filter((tx) => {
        const category = categories.find((item) => item.id === tx.category_id)?.name ?? ''
        const account = accounts.find((item) => item.id === tx.account_id)?.name ?? ''
        const haystack = `${tx.description} ${category} ${account} ${tx.notes ?? ''}`.toLowerCase()
        return haystack.includes(query.trim().toLowerCase())
      })
      .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on))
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

  const onSave = async (event: FormEvent) => {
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
      const payload = {
        description: form.description.trim(),
        amount: form.amount,
        type: form.type,
        account_id: form.account_id,
        category_id: form.category_id,
        occurred_on: form.occurred_on,
        notes: form.notes,
        status: (form.received ? 'cleared' : 'pending') as Transaction['status'],
        is_ignored: form.ignored,
        is_fixed: form.is_fixed,
        repeat: form.repeat,
        recurrence_count: form.recurrence_count,
        recurrence_frequency: form.recurrence_frequency,
      }

      if (editingTx) {
        await updateTransaction(editingTx.id, payload)
      } else {
        await createTransaction(payload)
      }
      closeForm()
      setForm(emptyForm(periodMonthStart(period)))
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar')
    } finally {
      setSaving(false)
    }
  }

  const onDelete = async (tx: Transaction) => {
    const ok = window.confirm(`Excluir o lançamento "${tx.description}"?`)
    if (!ok) return
    setDeletingId(tx.id)
    try {
      await deleteTransaction(tx.id)
      if (editingTx?.id === tx.id) closeForm()
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao excluir')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section>
      <PageHeader
        title="Transações"
        description={`Lançamentos de ${formatPeriodLabel(period)}. Filtre, busque e registre novas movimentações.`}
        actions={
          <>
            <button
              type="button"
              onClick={openExportModal}
              className="inline-flex items-center gap-2 rounded-xl border border-line-soft bg-panel px-3.5 py-2.5 text-sm font-medium text-cloud transition hover:border-sky/30 hover:text-snow"
            >
              <Download size={16} />
              Exportar
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl border border-sky/30 bg-sky/15 px-3.5 py-2.5 text-sm font-medium text-baby transition hover:bg-sky/25"
            >
              <Plus size={16} />
              Novo lançamento
            </button>
          </>
        }
      />

      <StateBlock loading={loading} error={error} />

      <FormModal
        open={openExport}
        onClose={() => {
          if (exporting) return
          setOpenExport(false)
        }}
        title="Exportar transações"
        eyebrow="PDF"
        maxWidthClassName="max-w-lg"
      >
        <form onSubmit={onExportPdf} className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-xs font-medium text-fog">
            Data inicial
            <DatePicker
              required
              aria-label="Data inicial"
              value={exportForm.start}
              onChange={(start) => setExportForm((prev) => ({ ...prev, start }))}
            />
          </label>
          <label className="grid gap-1.5 text-xs font-medium text-fog">
            Data final
            <DatePicker
              required
              aria-label="Data final"
              value={exportForm.end}
              onChange={(end) => setExportForm((prev) => ({ ...prev, end }))}
            />
          </label>
          <label className="grid gap-1.5 text-xs font-medium text-fog">
            Carteira
            <Select
              aria-label="Carteira"
              placeholder="Todas as carteiras"
              value={exportForm.account_id}
              onChange={(account_id) => setExportForm((prev) => ({ ...prev, account_id }))}
              options={[
                { value: '', label: 'Todas as carteiras' },
                ...(data?.accounts ?? []).map((account) => ({
                  value: account.id,
                  label: account.name,
                })),
              ]}
            />
          </label>
          <label className="grid gap-1.5 text-xs font-medium text-fog">
            Categoria
            <Select
              aria-label="Categoria"
              placeholder="Todas as categorias"
              value={exportForm.category_id}
              onChange={(category_id) => setExportForm((prev) => ({ ...prev, category_id }))}
              options={[
                { value: '', label: 'Todas as categorias' },
                ...(data?.categories ?? []).map((category) => ({
                  value: category.id,
                  label: category.name,
                  color: category.color,
                })),
              ]}
            />
          </label>
          <label className="sm:col-span-2 grid gap-1.5 text-xs font-medium text-fog">
            Tipo
            <Select
              aria-label="Tipo"
              value={exportForm.type}
              onChange={(value) =>
                setExportForm((prev) => ({ ...prev, type: value as '' | Flow }))
              }
              options={[
                { value: '', label: 'Receitas e despesas' },
                { value: 'income', label: 'Somente receitas' },
                { value: 'expense', label: 'Somente despesas' },
              ]}
            />
          </label>
          {exportError ? (
            <p className="sm:col-span-2 text-sm text-rose-300">{exportError}</p>
          ) : null}
          <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={exporting}
              onClick={() => setOpenExport(false)}
              className="rounded-xl border border-line-soft px-4 py-2.5 text-sm text-fog transition hover:text-snow disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-xl border border-sky/30 bg-sky/15 px-4 py-2.5 text-sm font-medium text-baby transition hover:bg-sky/25 disabled:opacity-50"
            >
              <Download size={16} />
              {exporting ? 'Gerando PDF...' : 'Baixar PDF'}
            </button>
          </div>
        </form>
      </FormModal>

      <FormModal
        open={openForm}
        onClose={closeForm}
        title={editingTx ? 'Editar lançamento' : 'Novo lançamento'}
        eyebrow="Financeiro"
      >
        <form onSubmit={onSave} className="grid gap-3 sm:grid-cols-2">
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
              onChange={(is_fixed) =>
                setForm((prev) => ({
                  ...prev,
                  is_fixed,
                  // Fixa e repetir são exclusivos (estilo Mobills).
                  repeat: is_fixed ? false : prev.repeat,
                }))
              }
            />

            <FormToggleRow
              icon={Repeat}
              label="Repetir"
              checked={form.repeat}
              onChange={(repeat) =>
                setForm((prev) => ({
                  ...prev,
                  repeat,
                  is_fixed: repeat ? false : prev.is_fixed,
                }))
              }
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
                  {editingTx?.recurrence_group_id && !editingTx.is_fixed ? (
                    <p className="sm:col-span-2 text-[11px] text-fog">
                      Este lançamento já faz parte de uma série. Desligar “Repetir” remove só a
                      marcação deste item; ligar em um lançamento avulso cria as próximas
                      ocorrências.
                    </p>
                  ) : null}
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
          <div className="sm:col-span-2 flex flex-col gap-2 sm:flex-row">
            {editingTx ? (
              <button
                type="button"
                disabled={saving || deletingId === editingTx.id}
                onClick={() => void onDelete(editingTx)}
                className="h-10 rounded-xl border border-rose-400/30 px-4 text-sm font-medium text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-50 sm:mr-auto"
              >
                {deletingId === editingTx.id ? 'Excluindo...' : 'Excluir'}
              </button>
            ) : null}
            <button
              type="submit"
              disabled={saving || (data?.accounts.length ?? 0) === 0}
              className="h-10 flex-1 rounded-xl bg-sky/90 text-sm font-semibold text-ink transition hover:bg-baby disabled:opacity-50"
            >
              {saving ? 'Salvando...' : editingTx ? 'Salvar alterações' : 'Salvar lançamento'}
            </button>
          </div>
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
            <div className="summary-income rounded-xl border px-4 py-3 text-sm">
              Receitas filtradas: <strong>{formatCurrency(totals.income)}</strong>
            </div>
            <div className="summary-expense rounded-xl border px-4 py-3 text-sm">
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
                      className={`grid gap-2 border-b border-line-soft/70 px-4 py-3 last:border-b-0 md:grid-cols-[1.4fr_1fr_1fr_0.8fr_1.1fr] md:items-center md:gap-3 ${
                        tx.is_ignored ? 'opacity-55' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openEdit(tx)}
                        className="min-w-0 text-left"
                      >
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
                      </button>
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
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                              tx.status === 'pending' ? 'badge-pending' : 'badge-settled'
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
                            <span className="badge-pending rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                              Ignorada
                            </span>
                          ) : null}
                          {tx.is_fixed ? (
                            <span className="rounded-full bg-sky/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky">
                              Fixa
                            </span>
                          ) : null}
                          {!tx.is_fixed && tx.recurrence_group_id && tx.recurrence_count ? (
                            <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-fog">
                              {tx.recurrence_index}/{tx.recurrence_count}
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-3 md:ml-3">
                          <p
                            className={`min-w-[5.5rem] text-right text-sm font-semibold ${
                              tx.type === 'income' ? 'money-income' : 'money-expense'
                            }`}
                          >
                            {formatCurrency(Number(tx.amount))}
                          </p>
                          <div className="flex items-center gap-1 border-l border-line-soft pl-3">
                            <button
                              type="button"
                              aria-label={`Editar ${tx.description}`}
                              onClick={() => openEdit(tx)}
                              className="rounded-lg p-2 text-fog transition hover:bg-sky/15 hover:text-baby"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Excluir ${tx.description}`}
                              disabled={deletingId === tx.id}
                              onClick={() => void onDelete(tx)}
                              className="rounded-lg p-2 text-fog transition hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-50"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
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

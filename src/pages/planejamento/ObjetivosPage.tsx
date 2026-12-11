import { motion } from 'framer-motion'
import { Plus, Target } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { ProgressBar } from '../../components/financeiro/ProgressBar'
import { StateBlock } from '../../components/financeiro/StateBlock'
import { FormModal } from '../../components/ui/FormModal'
import { MoneyInput } from '../../components/ui/MoneyInput'
import { useAsyncData } from '../../hooks/useAsyncData'
import { formatCurrency, formatDate } from '../../lib/format'
import {
  createGoal,
  goalProgress,
  listGoals,
} from '../../services/goalsApi'
import {
  GOAL_CATEGORIES,
  GOAL_STATUS_LABEL,
  type GoalPriority,
  type GoalStatus,
} from '../../types/patrimonio'

export function ObjetivosPage() {
  const { data, error, loading, reload } = useAsyncData(listGoals, [])
  const [openForm, setOpenForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | GoalStatus>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [form, setForm] = useState({
    name: '',
    description: '',
    category: 'Outro',
    target_amount: 0,
    current_amount: 0,
    deadline: '',
    priority: 'media' as GoalPriority,
    notes: '',
  })

  const filtered = useMemo(() => {
    return (data ?? []).filter((goal) => {
      if (statusFilter !== 'all' && goal.status !== statusFilter) return false
      if (categoryFilter !== 'all' && goal.category !== categoryFilter) return false
      return true
    })
  }, [data, statusFilter, categoryFilter])

  const onCreate = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await createGoal({
        name: form.name,
        description: form.description,
        category: form.category,
        target_amount: form.target_amount,
        current_amount: form.current_amount,
        deadline: form.deadline || null,
        priority: form.priority,
        notes: form.notes,
      })
      setForm({
        name: '',
        description: '',
        category: 'Outro',
        target_amount: 0,
        current_amount: 0,
        deadline: '',
        priority: 'media',
        notes: '',
      })
      setOpenForm(false)
      setMessage('Objetivo criado.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao criar objetivo')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="pb-12">
      <PageHeader
        eyebrow="Planejamento"
        title="Objetivos"
        description="Defina objetivos financeiros e acompanhe o progresso até a conclusão."
        showPeriodPicker={false}
      />

      <StateBlock loading={loading} error={error} />
      {message && (
        <p className="mb-4 rounded-xl border border-sky/20 bg-sky/10 px-3 py-2 text-sm text-baby">
          {message}
        </p>
      )}

      {!loading && !error && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as 'all' | GoalStatus)}
              className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none"
            >
              <option value="all">Todos os status</option>
              {Object.entries(GOAL_STATUS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none"
            >
              <option value="all">Todas as categorias</option>
              {GOAL_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setOpenForm(true)}
              className="ml-auto inline-flex h-10 items-center gap-2 rounded-xl bg-sky/20 px-4 text-sm font-medium text-baby"
            >
              <Plus className="h-4 w-4" />
              Novo objetivo
            </button>
          </div>

          <FormModal
            open={openForm}
            onClose={() => setOpenForm(false)}
            title="Novo objetivo"
            eyebrow="Planejamento"
            maxWidthClassName="max-w-3xl"
          >
            <form onSubmit={onCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input
                required
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="Nome do objetivo"
                className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
              />
              <select
                value={form.category}
                onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))}
                className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
              >
                {GOAL_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              <select
                value={form.priority}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, priority: event.target.value as GoalPriority }))
                }
                className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
              >
                <option value="baixa">Prioridade baixa</option>
                <option value="media">Prioridade média</option>
                <option value="alta">Prioridade alta</option>
              </select>
              <MoneyInput
                required
                value={form.target_amount}
                onChange={(value) => setForm((prev) => ({ ...prev, target_amount: value }))}
                placeholder="Valor desejado"
              />
              <MoneyInput
                value={form.current_amount}
                onChange={(value) => setForm((prev) => ({ ...prev, current_amount: value }))}
                placeholder="Valor já acumulado"
              />
              <input
                type="date"
                value={form.deadline}
                onChange={(event) => setForm((prev) => ({ ...prev, deadline: event.target.value }))}
                className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
              />
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, description: event.target.value }))
                }
                placeholder="Descrição"
                className="min-h-20 rounded-xl border border-line-soft bg-panel px-3 py-2 text-sm outline-none sm:col-span-2"
              />
              <button
                type="submit"
                disabled={saving}
                className="h-10 rounded-xl bg-sky/20 text-sm font-medium text-baby disabled:opacity-50"
              >
                {saving ? 'Salvando...' : 'Criar objetivo'}
              </button>
            </form>
          </FormModal>

          {filtered.length === 0 ? (
            <StateBlock
              empty
              emptyTitle="Nenhum objetivo"
              emptyDescription="Crie seu primeiro objetivo financeiro para começar a acompanhar."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((goal, index) => {
                const progress = goalProgress(goal)
                return (
                  <motion.div
                    key={goal.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04 }}
                  >
                    <Link
                      to={`/planejamento/objetivos/${goal.id}`}
                      className="block h-full rounded-2xl border border-line-soft bg-elevated/45 p-4 transition hover:border-sky/35"
                    >
                      <div className="mb-3 flex h-28 items-center justify-center overflow-hidden rounded-xl bg-mist/40">
                        {goal.cover_image_url ? (
                          <img
                            src={goal.cover_image_url}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Target className="h-8 w-8 text-fog" />
                        )}
                      </div>
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-snow">{goal.name}</p>
                          <p className="text-xs text-fog">
                            {goal.category} · {GOAL_STATUS_LABEL[goal.status]}
                          </p>
                        </div>
                        <span className="rounded-full bg-sky/15 px-2 py-0.5 text-[10px] font-medium uppercase text-baby">
                          {goal.priority}
                        </span>
                      </div>
                      <div className="mb-2 flex justify-between text-xs text-fog">
                        <span>{formatCurrency(progress.current)}</span>
                        <span>{formatCurrency(progress.target)}</span>
                      </div>
                      <ProgressBar value={progress.percent} />
                      <div className="mt-2 flex justify-between text-xs">
                        <span className="text-baby">{progress.percent.toFixed(0)}%</span>
                        <span className="text-fog">
                          Faltam {formatCurrency(progress.remaining)}
                        </span>
                      </div>
                      {goal.deadline && (
                        <p className="mt-2 text-[11px] text-fog">
                          Prazo: {formatDate(goal.deadline)}
                        </p>
                      )}
                    </Link>
                  </motion.div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

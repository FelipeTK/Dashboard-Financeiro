import { ArrowLeft, Plus } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { ProgressBar } from '../../components/financeiro/ProgressBar'
import { StateBlock } from '../../components/financeiro/StateBlock'
import { FormModal } from '../../components/ui/FormModal'
import { MoneyInput } from '../../components/ui/MoneyInput'
import { useAsyncData } from '../../hooks/useAsyncData'
import { formatCurrency, formatDate } from '../../lib/format'
import { listAssets } from '../../services/assetsApi'
import {
  addGoalContribution,
  deleteGoal,
  getGoal,
  goalProgress,
  listGoalContributions,
  updateGoal,
} from '../../services/goalsApi'
import { ASSET_KIND_PATH, GOAL_STATUS_LABEL, type GoalStatus } from '../../types/patrimonio'

export function ObjetivoDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { data, error, loading, reload } = useAsyncData(async () => {
    const [goal, contributions, assets] = await Promise.all([
      getGoal(id),
      listGoalContributions(id),
      listAssets(),
    ])
    return { goal, contributions, assets }
  }, [id])

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [openContribution, setOpenContribution] = useState(false)
  const [contribution, setContribution] = useState({
    amount: 0,
    kind: 'deposit' as 'deposit' | 'withdrawal',
    note: '',
  })

  const progress = useMemo(
    () => (data ? goalProgress(data.goal) : null),
    [data],
  )

  const relatedAsset = data?.assets.find((item) => item.id === data.goal.related_asset_id)

  const onContribute = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await addGoalContribution({
        goal_id: id,
        amount: contribution.amount,
        kind: contribution.kind,
        note: contribution.note,
      })
      setContribution({ amount: 0, kind: 'deposit', note: '' })
      setOpenContribution(false)
      setMessage('Movimentação registrada.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao registrar')
    } finally {
      setSaving(false)
    }
  }

  const setStatus = async (status: GoalStatus) => {
    setSaving(true)
    try {
      await updateGoal(id, { status })
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao atualizar status')
    } finally {
      setSaving(false)
    }
  }

  const onDelete = async () => {
    if (!window.confirm('Excluir este objetivo?')) return
    await deleteGoal(id)
    navigate('/planejamento/objetivos')
  }

  const linkAsset = async (assetId: string) => {
    await updateGoal(id, { related_asset_id: assetId || null })
    await reload()
  }

  return (
    <section className="pb-12">
      <Link
        to="/planejamento/objetivos"
        className="mb-3 inline-flex items-center gap-2 text-sm text-fog hover:text-baby"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar
      </Link>

      <StateBlock loading={loading} error={error} />
      {message && (
        <p className="mb-4 rounded-xl border border-sky/20 bg-sky/10 px-3 py-2 text-sm text-baby">
          {message}
        </p>
      )}

      {!loading && !error && data && progress && (
        <>
          <PageHeader
            eyebrow="Planejamento"
            title={data.goal.name}
            description={data.goal.description || 'Acompanhe aportes, prazo e status do objetivo.'}
            showPeriodPicker={false}
          />

          <div className="mb-4 grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-line-soft bg-elevated/45 p-4 lg:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-fog">
                  {data.goal.category} · {GOAL_STATUS_LABEL[data.goal.status]}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void setStatus('em_andamento')}
                    className="rounded-lg bg-sky/15 px-3 py-1.5 text-xs text-baby"
                  >
                    Retomar
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void setStatus('pausado')}
                    className="rounded-lg bg-panel px-3 py-1.5 text-xs text-fog"
                  >
                    Pausar
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void setStatus('concluido')}
                    className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs text-emerald-300"
                  >
                    Concluir
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDelete()}
                    className="rounded-lg bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300"
                  >
                    Excluir
                  </button>
                </div>
              </div>
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-cloud">{formatCurrency(progress.current)}</span>
                <span className="text-fog">{formatCurrency(progress.target)}</span>
              </div>
              <ProgressBar value={progress.percent} tone="emerald" />
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <Metric label="Progresso" value={`${progress.percent.toFixed(0)}%`} />
                <Metric label="Falta" value={formatCurrency(progress.remaining)} />
                <Metric
                  label="Prazo"
                  value={data.goal.deadline ? formatDate(data.goal.deadline) : 'Sem prazo'}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-line-soft bg-elevated/45 p-4">
              <p className="mb-2 text-sm font-medium text-snow">Patrimônio relacionado</p>
              <select
                value={data.goal.related_asset_id ?? ''}
                onChange={(event) => void linkAsset(event.target.value)}
                className="mb-3 h-10 w-full rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
              >
                <option value="">Nenhum</option>
                {data.assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name}
                  </option>
                ))}
              </select>
              {relatedAsset && (
                <Link
                  to={`/patrimonio/${ASSET_KIND_PATH[relatedAsset.kind]}/${relatedAsset.id}`}
                  className="text-sm text-baby hover:underline"
                >
                  Abrir {relatedAsset.name}
                </Link>
              )}
            </div>
          </div>

          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={() => setOpenContribution(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-sky/20 px-4 text-sm font-medium text-baby"
            >
              <Plus className="h-4 w-4" />
              Registrar aporte
            </button>
          </div>

          <FormModal
            open={openContribution}
            onClose={() => setOpenContribution(false)}
            title="Registrar aporte / retirada"
            eyebrow="Objetivo"
          >
            <form onSubmit={onContribute} className="grid gap-3">
              <select
                value={contribution.kind}
                onChange={(event) =>
                  setContribution((prev) => ({
                    ...prev,
                    kind: event.target.value as 'deposit' | 'withdrawal',
                  }))
                }
                className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
              >
                <option value="deposit">Aporte</option>
                <option value="withdrawal">Retirada</option>
              </select>
              <MoneyInput
                required
                value={contribution.amount}
                onChange={(value) => setContribution((prev) => ({ ...prev, amount: value }))}
                placeholder="Valor"
              />
              <input
                value={contribution.note}
                onChange={(event) =>
                  setContribution((prev) => ({ ...prev, note: event.target.value }))
                }
                placeholder="Observação"
                className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
              />
              <button
                type="submit"
                disabled={saving}
                className="h-10 rounded-xl bg-sky/20 text-sm font-medium text-baby disabled:opacity-50"
              >
                Salvar movimentação
              </button>
            </form>
          </FormModal>

          <div className="rounded-2xl border border-line-soft bg-elevated/40 p-4">
              <p className="mb-3 text-sm font-medium text-snow">Histórico de aportes</p>
              {data.contributions.length === 0 ? (
                <p className="text-sm text-fog">Nenhuma movimentação ainda.</p>
              ) : (
                <ul className="max-h-72 space-y-2 overflow-y-auto">
                  {data.contributions.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-line-soft bg-panel/50 px-3 py-2"
                    >
                      <div>
                        <p className="text-sm text-snow">
                          {item.kind === 'deposit' ? 'Aporte' : 'Retirada'}
                        </p>
                        <p className="text-[11px] text-fog">
                          {formatDate(item.occurred_on)}
                          {item.note ? ` · ${item.note}` : ''}
                        </p>
                      </div>
                      <p
                        className={`text-sm font-medium ${
                          item.kind === 'deposit' ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {item.kind === 'deposit' ? '+' : '-'}
                        {formatCurrency(Number(item.amount))}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        </>
      )}
    </section>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line-soft bg-panel/60 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-fog">{label}</p>
      <p className="text-sm font-semibold text-snow">{value}</p>
    </div>
  )
}

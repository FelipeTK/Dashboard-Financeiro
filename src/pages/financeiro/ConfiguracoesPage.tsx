import { motion } from 'framer-motion'
import { useEffect, useState, type FormEvent } from 'react'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { useAuth } from '../../context/AuthContext'
import { updateProfile } from '../../services/financeApi'

export function ConfiguracoesPage() {
  const { profile, refreshProfile } = useAuth()
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [prefs, setPrefs] = useState({
    currency: profile?.currency ?? 'BRL',
    week_starts_on: String(profile?.week_starts_on ?? 1),
    notify_budgets: profile?.notify_budgets ?? true,
    notify_invoices: profile?.notify_invoices ?? true,
  })

  useEffect(() => {
    if (!profile) return
    setPrefs({
      currency: profile.currency,
      week_starts_on: String(profile.week_starts_on),
      notify_budgets: profile.notify_budgets,
      notify_invoices: profile.notify_invoices,
    })
  }, [profile])

  const onSavePrefs = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await updateProfile({
        currency: prefs.currency,
        week_starts_on: Number(prefs.week_starts_on),
        notify_budgets: prefs.notify_budgets,
        notify_invoices: prefs.notify_invoices,
      })
      await refreshProfile()
      setMessage('Preferências atualizadas.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao salvar preferências')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <PageHeader
        title="Configurações"
        description="Preferências gerais do módulo financeiro."
      />

      {message && (
        <p className="mb-4 rounded-xl border border-sky/20 bg-sky/10 px-3 py-2 text-sm text-baby">
          {message}
        </p>
      )}

      <motion.form
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={onSavePrefs}
        className="max-w-xl space-y-4 rounded-2xl border border-line-soft bg-elevated/40 p-5"
      >
        <label className="block">
          <span className="mb-1.5 block text-xs uppercase tracking-[0.16em] text-fog">
            Moeda padrão
          </span>
          <select
            value={prefs.currency}
            onChange={(event) => setPrefs((prev) => ({ ...prev, currency: event.target.value }))}
            className="w-full rounded-xl border border-line-soft bg-panel px-3 py-2.5 text-sm text-snow outline-none focus:border-sky/40"
          >
            <option value="BRL">BRL — Real brasileiro</option>
            <option value="USD">USD — Dólar</option>
            <option value="EUR">EUR — Euro</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs uppercase tracking-[0.16em] text-fog">
            Início da semana
          </span>
          <select
            value={prefs.week_starts_on}
            onChange={(event) =>
              setPrefs((prev) => ({ ...prev, week_starts_on: event.target.value }))
            }
            className="w-full rounded-xl border border-line-soft bg-panel px-3 py-2.5 text-sm text-snow outline-none focus:border-sky/40"
          >
            <option value="1">Segunda-feira</option>
            <option value="0">Domingo</option>
          </select>
        </label>

        <ToggleRow
          title="Alertas de orçamento"
          description="Avisos quando uma categoria se aproximar do limite"
          checked={prefs.notify_budgets}
          onToggle={() => setPrefs((prev) => ({ ...prev, notify_budgets: !prev.notify_budgets }))}
        />
        <ToggleRow
          title="Alertas de fatura"
          description="Lembretes de fechamento e vencimento de cartão"
          checked={prefs.notify_invoices}
          onToggle={() =>
            setPrefs((prev) => ({ ...prev, notify_invoices: !prev.notify_invoices }))
          }
        />

        <button
          type="submit"
          disabled={saving}
          className="h-10 w-full rounded-xl bg-sky/90 text-sm font-semibold text-ink transition hover:bg-baby disabled:opacity-50"
        >
          {saving ? 'Salvando...' : 'Salvar preferências'}
        </button>
      </motion.form>
    </section>
  )
}

function ToggleRow({
  title,
  description,
  checked,
  onToggle,
}: {
  title: string
  description: string
  checked: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center justify-between rounded-xl border border-line-soft bg-panel px-3 py-3 text-left"
    >
      <div>
        <p className="text-sm font-medium text-snow">{title}</p>
        <p className="text-xs text-fog">{description}</p>
      </div>
      <span className={`relative h-6 w-11 rounded-full transition ${checked ? 'bg-sky' : 'bg-mist'}`}>
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-snow transition ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </span>
    </button>
  )
}

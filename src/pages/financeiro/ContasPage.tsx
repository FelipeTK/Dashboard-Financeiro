import { motion } from 'framer-motion'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { StateBlock } from '../../components/financeiro/StateBlock'
import { FormModal } from '../../components/ui/FormModal'
import { MoneyInput } from '../../components/ui/MoneyInput'
import { useAsyncData } from '../../hooks/useAsyncData'
import { formatCurrency } from '../../lib/format'
import {
  createAccount,
  listAccounts,
  removeAccount,
  updateAccount,
  type Account,
} from '../../services/financeApi'

export function ContasPage() {
  const { data, error, loading, reload } = useAsyncData(listAccounts, [])
  const [openForm, setOpenForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: '',
    type: 'checking' as Account['type'],
    balance: 0,
    color: '#7eb8ff',
  })

  const onCreate = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await createAccount({
        name: form.name.trim(),
        type: form.type,
        balance: form.balance,
        color: form.color,
      })
      setForm({ name: '', type: 'checking', balance: 0, color: '#7eb8ff' })
      setOpenForm(false)
      setMessage('Conta criada com sucesso.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao criar conta')
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (account: Account) => {
    setEditingId(account.id)
    setEditName(account.name)
    setMessage(null)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditName('')
  }

  const saveEdit = async (accountId: string) => {
    const name = editName.trim()
    if (!name) {
      setMessage('Informe um nome para a conta.')
      return
    }

    setBusyId(accountId)
    setMessage(null)
    try {
      await updateAccount(accountId, { name })
      setEditingId(null)
      setEditName('')
      setMessage('Conta atualizada.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao atualizar conta')
    } finally {
      setBusyId(null)
    }
  }

  const onRemove = async (account: Account) => {
    const confirmed = window.confirm(`Remover a conta "${account.name}"?`)
    if (!confirmed) return

    setBusyId(account.id)
    setMessage(null)
    try {
      await removeAccount(account.id)
      if (editingId === account.id) cancelEdit()
      setMessage('Conta removida.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao remover conta')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section>
      <PageHeader
        title="Contas"
        description="Cadastre e acompanhe suas contas bancárias, poupança e carteira."
        actions={
          <button
            type="button"
            onClick={() => setOpenForm(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-sky/30 bg-sky/15 px-3.5 py-2.5 text-sm font-medium text-baby transition hover:bg-sky/25"
          >
            <Plus size={16} />
            Nova conta
          </button>
        }
      />

      <StateBlock loading={loading} error={error} />
      {message && (
        <p className="mb-4 rounded-xl border border-sky/20 bg-sky/10 px-3 py-2 text-sm text-baby">
          {message}
        </p>
      )}

      <FormModal
        open={openForm}
        onClose={() => setOpenForm(false)}
        title="Nova conta"
        eyebrow="Financeiro"
      >
        <form onSubmit={onCreate} className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={form.name}
            onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            placeholder="Nome da conta"
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none"
          />
          <select
            value={form.type}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, type: event.target.value as Account['type'] }))
            }
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none"
          >
            <option value="checking">Conta corrente</option>
            <option value="savings">Poupança</option>
            <option value="cash">Carteira</option>
            <option value="investment">Investimento</option>
          </select>
          <MoneyInput
            value={form.balance}
            onChange={(value) => setForm((prev) => ({ ...prev, balance: value }))}
            placeholder="Saldo inicial"
          />
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-xl bg-sky/20 text-sm font-medium text-baby disabled:opacity-50"
          >
            {saving ? 'Salvando...' : 'Adicionar conta'}
          </button>
        </form>
      </FormModal>

      {!loading && !error && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          {(data ?? []).length === 0 ? (
            <StateBlock
              empty
              emptyTitle="Nenhuma conta"
              emptyDescription="Crie sua primeira conta para começar a lançar transações."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {(data ?? []).map((account) => {
                const isEditing = editingId === account.id
                const isBusy = busyId === account.id

                return (
                  <div
                    key={account.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-line-soft bg-elevated/45 px-4 py-4"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: account.color }}
                      />
                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <input
                            autoFocus
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                event.preventDefault()
                                void saveEdit(account.id)
                              }
                              if (event.key === 'Escape') cancelEdit()
                            }}
                            className="h-9 w-full rounded-lg border border-line-soft bg-panel px-2 text-sm text-snow outline-none"
                          />
                        ) : (
                          <p className="truncate text-sm font-medium text-snow">{account.name}</p>
                        )}
                        <p className="text-xs capitalize text-fog">{account.type}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <p className="text-sm font-semibold text-cloud">
                        {formatCurrency(Number(account.balance))}
                      </p>
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void saveEdit(account.id)}
                            className="rounded-lg p-2 text-baby hover:bg-sky/15 disabled:opacity-50"
                            aria-label="Salvar nome"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={cancelEdit}
                            className="rounded-lg p-2 text-fog hover:bg-panel disabled:opacity-50"
                            aria-label="Cancelar edição"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEdit(account)}
                            className="rounded-lg p-2 text-fog hover:bg-panel hover:text-baby disabled:opacity-50"
                            aria-label={`Editar ${account.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void onRemove(account)}
                            className="rounded-lg p-2 text-fog hover:bg-panel hover:text-rose-300 disabled:opacity-50"
                            aria-label={`Remover ${account.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </motion.div>
      )}
    </section>
  )
}

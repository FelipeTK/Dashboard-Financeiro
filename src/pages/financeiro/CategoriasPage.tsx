import { motion } from 'framer-motion'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ColorSwatchPicker } from '../../components/financeiro/ColorSwatchPicker'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { StateBlock } from '../../components/financeiro/StateBlock'
import { FormModal } from '../../components/ui/FormModal'
import { useAsyncData } from '../../hooks/useAsyncData'
import { CATEGORY_ICON_OPTIONS, resolveCategoryIcon } from '../../lib/categoryIcons'
import {
  createCategory,
  listCategories,
  removeCategory,
  updateCategory,
  type Category,
} from '../../services/financeApi'

export function CategoriasPage() {
  const { data, error, loading, reload } = useAsyncData(listCategories, [])
  const [openForm, setOpenForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ name: '', icon: 'Circle', color: '#7eb8ff' })
  const [form, setForm] = useState({
    name: '',
    type: 'expense' as Category['type'],
    icon: 'Circle',
    color: '#7eb8ff',
  })

  const onCreate = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await createCategory({
        name: form.name.trim(),
        type: form.type,
        icon: form.icon,
        color: form.color,
      })
      setForm({ name: '', type: 'expense', icon: 'Circle', color: '#7eb8ff' })
      setOpenForm(false)
      setMessage('Categoria criada com sucesso.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao criar categoria')
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (category: Category) => {
    setEditingId(category.id)
    setEditForm({ name: category.name, icon: category.icon, color: category.color })
    setMessage(null)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditForm({ name: '', icon: 'Circle', color: '#7eb8ff' })
  }

  const saveEdit = async (categoryId: string) => {
    const name = editForm.name.trim()
    if (!name) {
      setMessage('Informe um nome para a categoria.')
      return
    }

    setBusyId(categoryId)
    setMessage(null)
    try {
      await updateCategory(categoryId, {
        name,
        icon: editForm.icon,
        color: editForm.color,
      })
      cancelEdit()
      setMessage('Categoria atualizada.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao atualizar categoria')
    } finally {
      setBusyId(null)
    }
  }

  const onRemove = async (category: Category) => {
    const confirmed = window.confirm(`Remover a categoria "${category.name}"?`)
    if (!confirmed) return

    setBusyId(category.id)
    setMessage(null)
    try {
      await removeCategory(category.id)
      if (editingId === category.id) cancelEdit()
      setMessage('Categoria removida.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao remover categoria')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section>
      <PageHeader
        title="Categorias"
        description="Crie categorias de receita e despesa com ícone e cor."
        actions={
          <button
            type="button"
            onClick={() => setOpenForm(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-sky/30 bg-sky/15 px-3.5 py-2.5 text-sm font-medium text-baby transition hover:bg-sky/25"
          >
            <Plus size={16} />
            Nova categoria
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
        title="Nova categoria"
        eyebrow="Financeiro"
        maxWidthClassName="max-w-3xl"
      >
        <form onSubmit={onCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="Nome da categoria"
              className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none"
            />
            <select
              value={form.type}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, type: event.target.value as Category['type'] }))
              }
              className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none"
            >
              <option value="expense">Despesa</option>
              <option value="income">Receita</option>
            </select>
            <ColorSwatchPicker
              value={form.color}
              onChange={(color) => setForm((prev) => ({ ...prev, color }))}
              className="rounded-xl border border-line-soft bg-panel px-2.5"
            />
          </div>
          <div>
            <p className="mb-2 text-xs text-fog">Ícone</p>
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto pr-1">
              {CATEGORY_ICON_OPTIONS.map((option) => {
                const Icon = option.icon
                const selected = form.icon === option.name
                return (
                  <button
                    key={option.name}
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, icon: option.name }))}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                      selected
                        ? 'border-sky/50 bg-sky/20 text-baby'
                        : 'border-line-soft bg-panel text-fog hover:text-snow'
                    }`}
                    aria-label={option.name}
                  >
                    <Icon className="h-4 w-4" style={{ color: selected ? form.color : undefined }} />
                  </button>
                )
              })}
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-10 w-full rounded-xl bg-sky/20 px-4 text-sm font-medium text-baby disabled:opacity-50"
          >
            {saving ? 'Salvando...' : 'Adicionar categoria'}
          </button>
        </form>
      </FormModal>

      {!loading && !error && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          {(data ?? []).length === 0 ? (
            <StateBlock
              empty
              emptyTitle="Nenhuma categoria"
              emptyDescription="Crie categorias para organizar receitas e despesas."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {(data ?? []).map((category) => {
                const Icon = resolveCategoryIcon(category.icon)
                const isEditing = editingId === category.id
                const isBusy = busyId === category.id

                return (
                  <div
                    key={category.id}
                    className="rounded-2xl border border-line-soft bg-elevated/45 px-4 py-4"
                  >
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            autoFocus
                            value={editForm.name}
                            onChange={(event) =>
                              setEditForm((prev) => ({ ...prev, name: event.target.value }))
                            }
                            className="h-9 min-w-[10rem] flex-1 rounded-lg border border-line-soft bg-panel px-2 text-sm text-snow outline-none"
                          />
                          <ColorSwatchPicker
                            value={editForm.color}
                            onChange={(color) => setEditForm((prev) => ({ ...prev, color }))}
                          />
                        </div>
                        <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                          {CATEGORY_ICON_OPTIONS.map((option) => {
                            const OptionIcon = option.icon
                            const selected = editForm.icon === option.name
                            return (
                              <button
                                key={option.name}
                                type="button"
                                onClick={() =>
                                  setEditForm((prev) => ({ ...prev, icon: option.name }))
                                }
                                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                                  selected
                                    ? 'border-sky/50 bg-sky/20 text-baby'
                                    : 'border-line-soft bg-panel text-fog'
                                }`}
                              >
                                <OptionIcon
                                  className="h-3.5 w-3.5"
                                  style={{ color: selected ? editForm.color : undefined }}
                                />
                              </button>
                            )
                          })}
                        </div>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void saveEdit(category.id)}
                            className="rounded-lg p-2 text-baby hover:bg-sky/15 disabled:opacity-50"
                            aria-label="Salvar"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={cancelEdit}
                            className="rounded-lg p-2 text-fog hover:bg-panel disabled:opacity-50"
                            aria-label="Cancelar"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                            style={{ backgroundColor: `${category.color}22`, color: category.color }}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-snow">{category.name}</p>
                            <p className="text-xs capitalize text-fog">
                              {category.type === 'income' ? 'Receita' : 'Despesa'}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => startEdit(category)}
                            className="rounded-lg p-2 text-fog hover:bg-panel hover:text-baby disabled:opacity-50"
                            aria-label={`Editar ${category.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void onRemove(category)}
                            className="rounded-lg p-2 text-fog hover:bg-panel hover:text-rose-300 disabled:opacity-50"
                            aria-label={`Remover ${category.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}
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

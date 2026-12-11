import { motion } from 'framer-motion'
import { CreditCard, Plus } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { ProgressBar } from '../../components/financeiro/ProgressBar'
import { StateBlock } from '../../components/financeiro/StateBlock'
import { FormModal } from '../../components/ui/FormModal'
import { MoneyInput } from '../../components/ui/MoneyInput'
import { useFinancePeriod } from '../../context/FinancePeriodContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { formatCurrency, formatDate } from '../../lib/format'
import { formatPeriodLabel, periodMonthStart } from '../../lib/period'
import {
  createCreditCard,
  createCreditCardPurchase,
  listCreditCardPurchases,
  listCreditCards,
  listCreditCardUsage,
  type CreditCard as Card,
} from '../../services/financeApi'

export function CartoesPage() {
  const { period } = useFinancePeriod()
  const { data, error, loading, reload } = useAsyncData(async () => {
    const [cards, usage, purchases] = await Promise.all([
      listCreditCards(),
      listCreditCardUsage(period),
      listCreditCardPurchases(period),
    ])
    return { cards, usage, purchases }
  }, [period.year, period.month])

  const [openCardForm, setOpenCardForm] = useState(false)
  const [openExpenseForm, setOpenExpenseForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [cardForm, setCardForm] = useState({
    name: '',
    brand: 'Mastercard' as Card['brand'],
    credit_limit: 0,
    closing_day: '8',
    due_day: '15',
    color: '#820ad1',
  })
  const [expenseForm, setExpenseForm] = useState({
    credit_card_id: '',
    description: '',
    amount: 0,
    purchased_on: periodMonthStart(period),
  })

  useEffect(() => {
    setExpenseForm((prev) => ({ ...prev, purchased_on: periodMonthStart(period) }))
  }, [period.year, period.month])

  const selectedCard = useMemo(
    () => (data?.cards ?? []).find((card) => card.id === expenseForm.credit_card_id),
    [data, expenseForm.credit_card_id],
  )

  const totalUsed = (data?.usage ?? []).reduce((sum, card) => sum + Number(card.used_amount), 0)
  const totalLimit = (data?.cards ?? []).reduce((sum, card) => sum + Number(card.credit_limit), 0)

  const onCreateCard = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      await createCreditCard({
        name: cardForm.name.trim(),
        brand: cardForm.brand,
        credit_limit: cardForm.credit_limit,
        closing_day: Number(cardForm.closing_day),
        due_day: Number(cardForm.due_day),
        color: cardForm.color,
      })
      setOpenCardForm(false)
      setCardForm((prev) => ({ ...prev, name: '', credit_limit: 0 }))
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar cartão')
    } finally {
      setSaving(false)
    }
  }

  const onCreateExpense = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      await createCreditCardPurchase({
        credit_card_id: expenseForm.credit_card_id,
        description: expenseForm.description.trim(),
        amount: expenseForm.amount,
        purchased_on: expenseForm.purchased_on,
      })
      setOpenExpenseForm(false)
      setExpenseForm((prev) => ({ ...prev, description: '', amount: 0 }))
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar gasto')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <PageHeader
        title="Cartões de crédito"
        description={`Cadastre cartões, registre gastos e acompanhe o vencimento em ${formatPeriodLabel(period)}.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setOpenExpenseForm(true)
                setOpenCardForm(false)
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-sky/30 bg-sky/15 px-3.5 py-2.5 text-sm font-medium text-baby transition hover:bg-sky/25"
            >
              <Plus size={16} />
              Novo gasto
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenCardForm(true)
                setOpenExpenseForm(false)
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-line-soft bg-elevated/70 px-3.5 py-2.5 text-sm font-medium text-cloud transition hover:border-sky/30 hover:text-sky"
            >
              <Plus size={16} />
              Adicionar cartão
            </button>
          </div>
        }
      />

      <StateBlock loading={loading} error={error} />

      <FormModal
        open={openCardForm}
        onClose={() => setOpenCardForm(false)}
        title="Adicionar cartão"
        eyebrow="Cartões"
      >
        <form onSubmit={onCreateCard} className="grid gap-3 sm:grid-cols-2">
          <input
            required
            value={cardForm.name}
            onChange={(event) => setCardForm((prev) => ({ ...prev, name: event.target.value }))}
            placeholder="Nome do cartão"
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none focus:border-sky/40"
          />
          <select
            value={cardForm.brand}
            onChange={(event) =>
              setCardForm((prev) => ({ ...prev, brand: event.target.value as Card['brand'] }))
            }
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none focus:border-sky/40"
          >
            <option value="Visa">Visa</option>
            <option value="Mastercard">Mastercard</option>
            <option value="Elo">Elo</option>
            <option value="Amex">Amex</option>
            <option value="Hipercard">Hipercard</option>
            <option value="Other">Other</option>
          </select>
          <MoneyInput
            required
            value={cardForm.credit_limit}
            onChange={(value) => setCardForm((prev) => ({ ...prev, credit_limit: value }))}
            placeholder="Limite"
          />
          <input
            required
            type="number"
            min="1"
            max="31"
            value={cardForm.closing_day}
            onChange={(event) =>
              setCardForm((prev) => ({ ...prev, closing_day: event.target.value }))
            }
            placeholder="Dia de fechamento"
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none focus:border-sky/40"
          />
          <input
            required
            type="number"
            min="1"
            max="31"
            value={cardForm.due_day}
            onChange={(event) =>
              setCardForm((prev) => ({ ...prev, due_day: event.target.value }))
            }
            placeholder="Dia de vencimento"
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none focus:border-sky/40"
          />
          <input
            type="color"
            value={cardForm.color}
            onChange={(event) => setCardForm((prev) => ({ ...prev, color: event.target.value }))}
            className="h-10 rounded-xl border border-line-soft bg-panel px-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-xl bg-sky/90 text-sm font-semibold text-ink transition hover:bg-baby disabled:opacity-50 sm:col-span-2"
          >
            {saving ? 'Salvando...' : 'Salvar cartão'}
          </button>
        </form>
      </FormModal>

      <FormModal
        open={openExpenseForm}
        onClose={() => setOpenExpenseForm(false)}
        title="Novo gasto"
        eyebrow="Cartões"
      >
        <form onSubmit={onCreateExpense} className="grid gap-3 sm:grid-cols-2">
          <select
            required
            value={expenseForm.credit_card_id}
            onChange={(event) =>
              setExpenseForm((prev) => ({ ...prev, credit_card_id: event.target.value }))
            }
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none focus:border-sky/40"
          >
            <option value="">Selecione o cartão</option>
            {(data?.cards ?? []).map((card) => (
              <option key={card.id} value={card.id}>
                {card.name} · vence dia {card.due_day}
              </option>
            ))}
          </select>
          <input
            required
            value={expenseForm.description}
            onChange={(event) =>
              setExpenseForm((prev) => ({ ...prev, description: event.target.value }))
            }
            placeholder="Descrição do gasto"
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none focus:border-sky/40"
          />
          <MoneyInput
            required
            value={expenseForm.amount}
            onChange={(value) => setExpenseForm((prev) => ({ ...prev, amount: value }))}
            placeholder="Valor"
          />
          <input
            required
            type="date"
            value={expenseForm.purchased_on}
            onChange={(event) =>
              setExpenseForm((prev) => ({ ...prev, purchased_on: event.target.value }))
            }
            className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none focus:border-sky/40"
          />
          <div className="flex h-10 items-center rounded-xl border border-line-soft bg-panel px-3 text-sm text-fog sm:col-span-2">
            {selectedCard
              ? `Dia de vencimento do cartão: ${selectedCard.due_day}`
              : 'Selecione um cartão para ver o dia de vencimento'}
          </div>
          {(data?.cards.length ?? 0) === 0 && (
            <p className="sm:col-span-2 text-sm text-amber-200">
              Cadastre um cartão antes de lançar gastos.
            </p>
          )}
          <button
            type="submit"
            disabled={saving || (data?.cards.length ?? 0) === 0}
            className="h-10 rounded-xl bg-sky/90 text-sm font-semibold text-ink transition hover:bg-baby disabled:opacity-50 sm:col-span-2"
          >
            {saving ? 'Salvando...' : 'Salvar gasto'}
          </button>
        </form>
      </FormModal>

      {!loading && !error && data && (
        <>
          {formError && (
            <p className="mb-4 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm text-rose-200">
              {formError}
            </p>
          )}

          <div className="mb-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-line-soft bg-elevated/50 p-4">
              <p className="text-xs uppercase tracking-[0.16em] text-fog">
                Uso em {formatPeriodLabel(period)}
              </p>
              <p className="mt-2 font-display text-2xl font-bold text-snow">
                {formatCurrency(totalUsed)}
              </p>
            </div>
            <div className="rounded-2xl border border-line-soft bg-elevated/50 p-4">
              <p className="text-xs uppercase tracking-[0.16em] text-fog">Limite total</p>
              <p className="mt-2 font-display text-2xl font-bold text-snow">
                {formatCurrency(totalLimit)}
              </p>
            </div>
          </div>

          {data.cards.length === 0 ? (
            <StateBlock
              empty
              emptyTitle="Nenhum cartão"
              emptyDescription="Adicione um cartão para registrar gastos e acompanhar o vencimento."
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {data.cards.map((card, index) => {
                const usage = data.usage.find((item) => item.id === card.id)
                const used = Number(usage?.used_amount ?? 0)
                const available = Number(usage?.available_amount ?? card.credit_limit)
                const percent = Math.min(
                  100,
                  Math.round((used / Math.max(Number(card.credit_limit), 1)) * 100),
                )
                const cardPurchases = data.purchases.filter(
                  (purchase) => purchase.credit_card_id === card.id,
                )
                return (
                  <motion.article
                    key={card.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.06 * index }}
                    className="overflow-hidden rounded-2xl border border-line-soft bg-elevated/45"
                  >
                    <div
                      className="relative h-36 p-5 text-snow"
                      style={{
                        background: `linear-gradient(135deg, ${card.color} 0%, #0c1220 78%)`,
                      }}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-[0.18em] text-white/70">
                            {card.brand}
                          </p>
                          <h2 className="mt-2 font-display text-xl font-bold">{card.name}</h2>
                        </div>
                        <CreditCard size={22} className="text-white/80" />
                      </div>
                      <p className="absolute bottom-5 left-5 text-sm text-white/80">
                        Fecha dia {card.closing_day} · Vence dia {card.due_day}
                      </p>
                    </div>

                    <div className="space-y-4 p-5">
                      <div className="flex items-end justify-between gap-3">
                        <div>
                          <p className="text-xs text-fog">Utilizado no período</p>
                          <p className="text-lg font-semibold text-snow">{formatCurrency(used)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-fog">Disponível</p>
                          <p className="text-sm font-medium text-baby">
                            {formatCurrency(available)}
                          </p>
                        </div>
                      </div>

                      <ProgressBar
                        value={percent}
                        tone={percent > 80 ? 'rose' : percent > 55 ? 'amber' : 'sky'}
                      />

                      <div className="space-y-2 border-t border-line-soft pt-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-fog">
                          Gastos do período
                        </p>
                        {cardPurchases.length === 0 ? (
                          <p className="text-xs text-fog">Nenhum gasto neste mês.</p>
                        ) : (
                          cardPurchases.slice(0, 4).map((purchase) => (
                            <div
                              key={purchase.id}
                              className="flex items-center justify-between gap-2 text-sm"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-cloud">{purchase.description}</p>
                                <p className="text-[11px] text-fog">
                                  {formatDate(purchase.purchased_on)} · vence dia {card.due_day}
                                </p>
                              </div>
                              <p className="shrink-0 font-semibold text-rose-300">
                                {formatCurrency(Number(purchase.amount))}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </motion.article>
                )
              })}
            </div>
          )}
        </>
      )}
    </section>
  )
}

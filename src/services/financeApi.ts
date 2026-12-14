import { supabase } from '../lib/supabase'
import { monthStart } from '../lib/format'
import {
  formatPeriodLabel,
  MONTH_SHORT,
  periodMonthStart,
  periodRange,
  trailingPeriods,
  type FinancePeriod,
} from '../lib/period'
import type { RecurrenceFrequency, Tables } from '../types/database'

export type Account = Tables<'accounts'>
export type Category = Tables<'categories'>
export type Transaction = Tables<'transactions'>
export type CreditCard = Tables<'credit_cards'>
export type Budget = Tables<'budgets'>
export type Goal = Tables<'goals'>
export type Profile = Tables<'profiles'>

export type CreditCardUsage = {
  id: string
  user_id: string
  name: string
  brand: CreditCard['brand']
  credit_limit: number
  color: string
  used_amount: number
  available_amount: number
}

export type CreditCardPurchase = Tables<'credit_card_purchases'>

export type MonthFlow = {
  previousBalance: number
  income: number
  expense: number
  remaining: number
  available: number
}

async function requireUserId() {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  if (!data.user) throw new Error('Faça login para continuar')
  return data.user.id
}

const defaultWalletLocks = new Map<string, Promise<{ id: string }>>()

async function dedupeWalletsNamedCarteira(userId: string) {
  const { data: wallets, error } = await supabase
    .from('accounts')
    .select('id, balance, created_at')
    .eq('user_id', userId)
    .eq('name', 'Carteira')
    .eq('is_archived', false)
    .order('created_at', { ascending: true })
  if (error) throw error
  if (!wallets || wallets.length <= 1) return wallets?.[0] ?? null

  const [keep, ...extras] = wallets
  const extrasIds = extras.map((item) => item.id)
  const mergedBalance = wallets.reduce((sum, item) => sum + Number(item.balance), 0)

  if (extrasIds.length > 0) {
    const { error: txError } = await supabase
      .from('transactions')
      .update({ account_id: keep.id })
      .in('account_id', extrasIds)
    if (txError) throw txError

    const { error: deleteError } = await supabase.from('accounts').delete().in('id', extrasIds)
    if (deleteError) throw deleteError
  }

  const { error: balanceError } = await supabase
    .from('accounts')
    .update({ balance: round2(mergedBalance) })
    .eq('id', keep.id)
  if (balanceError) throw balanceError

  return keep
}

async function ensureDefaultWalletUnlocked(userId: string) {
  await dedupeWalletsNamedCarteira(userId)

  // Só cria Carteira se o usuário nunca teve conta (nem arquivada).
  // Assim, remover/renomear não faz a padrão voltar sozinha.
  const { count, error: countError } = await supabase
    .from('accounts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
  if (countError) throw countError
  if ((count ?? 0) > 0) return { id: 'existing' }

  const { data, error } = await supabase
    .from('accounts')
    .insert({
      user_id: userId,
      name: 'Carteira',
      type: 'cash',
      balance: 0,
      color: '#5a6a84',
    })
    .select('id')
    .single()

  if (error) {
    // Corrida / unique: outra aba ou Strict Mode já criou
    const recovered = await dedupeWalletsNamedCarteira(userId)
    if (recovered) return { id: recovered.id }
    throw error
  }

  return data
}

export async function ensureDefaultWallet() {
  const userId = await requireUserId()
  const pending = defaultWalletLocks.get(userId)
  if (pending) return pending

  const task = ensureDefaultWalletUnlocked(userId).finally(() => {
    defaultWalletLocks.delete(userId)
  })
  defaultWalletLocks.set(userId, task)
  return task
}

export async function listAccounts() {
  await ensureDefaultWallet()
  const { data, error } = await supabase
    .from('accounts')
    .select('*')
    .eq('is_archived', false)
    .order('name')
  if (error) throw error
  return data ?? []
}

export async function listCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('is_archived', false)
    .order('name')
  if (error) throw error
  return data ?? []
}

export async function listTransactions(period?: FinancePeriod) {
  if (period) {
    await ensureFixedTransactionsForPeriod(period)
  }

  let query = supabase.from('transactions').select('*').order('occurred_on', { ascending: false })

  if (period) {
    const { start, end } = periodRange(period)
    query = query.gte('occurred_on', start).lte('occurred_on', end)
  }

  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export type DueReminder = Pick<
  Transaction,
  'id' | 'description' | 'amount' | 'type' | 'occurred_on' | 'status'
>

/** Lançamentos pendentes do dia (pagar / receber). */
export async function listDueRemindersForToday(isoDate = new Date().toISOString().slice(0, 10)) {
  const day = isoDate.slice(0, 10)
  const [year, month] = day.split('-').map(Number)
  await ensureFixedTransactionsForPeriod({ year, month })

  const { data, error } = await supabase
    .from('transactions')
    .select('id, description, amount, type, occurred_on, status')
    .eq('occurred_on', day)
    .eq('status', 'pending')
    .eq('is_ignored', false)
    .order('type', { ascending: true })
    .order('description', { ascending: true })

  if (error) throw error
  return (data ?? []) as DueReminder[]
}

function periodFromISO(iso: string): FinancePeriod {
  const [year, month] = iso.slice(0, 10).split('-').map(Number)
  return { year, month }
}

function eachMonthInRange(startISO: string, endISO: string): FinancePeriod[] {
  const start = periodFromISO(startISO)
  const end = periodFromISO(endISO)
  const months: FinancePeriod[] = []
  let year = start.year
  let month = start.month
  while (year < end.year || (year === end.year && month <= end.month)) {
    months.push({ year, month })
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return months
}

export async function listTransactionsFiltered(input: {
  start: string
  end: string
  account_id?: string | null
  category_id?: string | null
  type?: Transaction['type'] | null
}) {
  const start = input.start.slice(0, 10)
  const end = input.end.slice(0, 10)
  if (start > end) {
    throw new Error('A data inicial deve ser anterior à data final.')
  }

  for (const month of eachMonthInRange(start, end)) {
    await ensureFixedTransactionsForPeriod(month)
  }

  let query = supabase
    .from('transactions')
    .select('*')
    .gte('occurred_on', start)
    .lte('occurred_on', end)
    .order('occurred_on', { ascending: true })

  if (input.account_id) query = query.eq('account_id', input.account_id)
  if (input.category_id) query = query.eq('category_id', input.category_id)
  if (input.type) query = query.eq('type', input.type)

  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export async function listCreditCards() {
  const { data, error } = await supabase
    .from('credit_cards')
    .select('*')
    .eq('is_archived', false)
    .order('name')
  if (error) throw error
  return data ?? []
}

export async function listCreditCardUsage(period?: FinancePeriod) {
  const cards = await listCreditCards()
  if (!cards.length) return [] as CreditCardUsage[]

  if (!period) {
    const { data, error } = await supabase.from('v_credit_card_usage').select('*')
    if (error) throw error
    return (data ?? []) as CreditCardUsage[]
  }

  const { start, end } = periodRange(period)
  const { data: purchases, error } = await supabase
    .from('credit_card_purchases')
    .select('credit_card_id, amount')
    .gte('purchased_on', start)
    .lte('purchased_on', end)

  if (error) throw error

  const spentByCard = new Map<string, number>()
  for (const purchase of purchases ?? []) {
    const current = spentByCard.get(purchase.credit_card_id) ?? 0
    spentByCard.set(purchase.credit_card_id, current + Number(purchase.amount))
  }

  return cards.map((card) => {
    const used = spentByCard.get(card.id) ?? 0
    return {
      id: card.id,
      user_id: card.user_id,
      name: card.name,
      brand: card.brand,
      credit_limit: Number(card.credit_limit),
      color: card.color,
      used_amount: used,
      available_amount: Number(card.credit_limit) - used,
    } satisfies CreditCardUsage
  })
}

export async function listBudgets(period?: FinancePeriod) {
  let query = supabase.from('budgets').select('*').order('month', { ascending: false })

  if (period) {
    query = query.eq('month', periodMonthStart(period))
  }

  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export async function listGoals() {
  const { data, error } = await supabase.from('goals').select('*').order('created_at', {
    ascending: false,
  })
  if (error) throw error
  return data ?? []
}

export async function getMonthFlow(period: FinancePeriod): Promise<MonthFlow> {
  const { start } = periodRange(period)

  const [{ data: previousTx, error: previousError }, monthTx] = await Promise.all([
    supabase.from('transactions').select('amount, type').lt('occurred_on', start),
    listTransactions(period),
  ])

  if (previousError) throw previousError

  const previousBalance = (previousTx ?? []).reduce((sum, tx) => {
    const amount = Number(tx.amount)
    return sum + (tx.type === 'income' ? amount : -amount)
  }, 0)

  // is_ignored só existe após a migration Mobills; sem a coluna, trata como false.
  const activeMonth = monthTx.filter((tx) => !('is_ignored' in tx && tx.is_ignored))
  const income = activeMonth
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + Number(tx.amount), 0)
  const expense = activeMonth
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + Number(tx.amount), 0)

  const available = previousBalance + income
  const remaining = available - expense

  return {
    previousBalance: round2(previousBalance),
    income: round2(income),
    expense: round2(expense),
    remaining: round2(remaining),
    available: round2(available),
  }
}

export type CategoryBreakdownItem = {
  categoryId: string
  name: string
  color: string
  icon: string
  amount: number
  count: number
  share: number
}

export type SpendingFrequencyItem = {
  key: string
  label: string
  count: number
  amount: number
}

export type MonthlyBalanceItem = {
  period: FinancePeriod
  label: string
  shortLabel: string
  income: number
  expense: number
  balance: number
}

function buildCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  type: Transaction['type'],
): CategoryBreakdownItem[] {
  const categoryById = new Map(categories.map((item) => [item.id, item]))
  const active = transactions.filter(
    (tx) => tx.type === type && !('is_ignored' in tx && tx.is_ignored),
  )
  const totals = new Map<string, { amount: number; count: number }>()

  for (const tx of active) {
    const current = totals.get(tx.category_id) ?? { amount: 0, count: 0 }
    current.amount += Number(tx.amount)
    current.count += 1
    totals.set(tx.category_id, current)
  }

  const totalAmount = [...totals.values()].reduce((sum, item) => sum + item.amount, 0)

  return [...totals.entries()]
    .map(([categoryId, item]) => {
      const category = categoryById.get(categoryId)
      return {
        categoryId,
        name: category?.name ?? 'Sem categoria',
        color: category?.color ?? '#7eb8ff',
        icon: category?.icon ?? 'Circle',
        amount: round2(item.amount),
        count: item.count,
        share: totalAmount > 0 ? item.amount / totalAmount : 0,
      }
    })
    .sort((a, b) => b.amount - a.amount)
}

function daysBetweenInclusive(startISO: string, endISO: string) {
  const start = new Date(`${startISO}T12:00:00`)
  const end = new Date(`${endISO}T12:00:00`)
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1
}

function toISODateLocal(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatDayLabel(iso: string) {
  const date = new Date(`${iso}T12:00:00`)
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(date)
}

function formatMonthLabel(iso: string) {
  const date = new Date(`${iso}T12:00:00`)
  return `${MONTH_SHORT[date.getMonth()]}/${String(date.getFullYear()).slice(2)}`
}

function startOfWeekISO(iso: string) {
  const date = new Date(`${iso}T12:00:00`)
  const day = date.getDay()
  date.setDate(date.getDate() - day)
  return toISODateLocal(date)
}

/**
 * Agrupa despesas só em dias/intervalos com lançamento:
 * - até 45 dias → por dia (somente dias com despesa)
 * - até 180 dias → por semana (somente semanas com despesa)
 * - acima → por mês (somente meses com despesa)
 */
export function buildSpendingFrequency(
  transactions: Transaction[],
  start: string,
  end: string,
): SpendingFrequencyItem[] {
  const span = daysBetweenInclusive(start, end)
  const mode: 'day' | 'week' | 'month' = span <= 45 ? 'day' : span <= 180 ? 'week' : 'month'

  const totals = new Map<string, { label: string; count: number; amount: number }>()

  for (const tx of transactions) {
    if (tx.type !== 'expense' || ('is_ignored' in tx && tx.is_ignored)) continue
    const iso = tx.occurred_on.slice(0, 10)
    if (iso < start || iso > end) continue

    let key = iso
    let label = formatDayLabel(iso)
    if (mode === 'week') {
      key = startOfWeekISO(iso)
      label = formatDayLabel(key)
    }
    if (mode === 'month') {
      key = `${iso.slice(0, 7)}-01`
      label = formatMonthLabel(key)
    }

    const current = totals.get(key) ?? { label, count: 0, amount: 0 }
    current.count += 1
    current.amount += Number(tx.amount)
    totals.set(key, current)
  }

  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => ({
      key,
      label: item.label,
      count: item.count,
      amount: round2(item.amount),
    }))
}

export async function getSpendingFrequency(start: string, end: string) {
  const transactions = await listTransactionsFiltered({
    start,
    end,
    type: 'expense',
  })
  return buildSpendingFrequency(transactions, start, end)
}

export async function getMonthlyBalanceSeries(
  period: FinancePeriod,
  months = 6,
): Promise<MonthlyBalanceItem[]> {
  const seriesPeriods = trailingPeriods(period, months)
  const flows = await Promise.all(seriesPeriods.map((item) => getMonthFlow(item)))

  return seriesPeriods.map((item, index) => {
    const flow = flows[index]
    return {
      period: item,
      label: formatPeriodLabel(item),
      shortLabel: `${MONTH_SHORT[item.month - 1]}/${String(item.year).slice(2)}`,
      income: flow.income,
      expense: flow.expense,
      balance: flow.remaining,
    }
  })
}

export async function getDashboardSnapshot(period: FinancePeriod) {
  const [accounts, transactions, categories, cardsUsage, budgets, goals, flow, monthlyBalance] =
    await Promise.all([
      listAccounts(),
      listTransactions(period),
      listCategories(),
      listCreditCardUsage(period),
      listBudgets(period),
      listGoals(),
      getMonthFlow(period),
      getMonthlyBalanceSeries(period, 6),
    ])

  return {
    accounts,
    transactions,
    categories,
    cardsUsage,
    budgets,
    goals,
    flow,
    charts: {
      categoryIncome: buildCategoryBreakdown(transactions, categories, 'income'),
      categoryExpense: buildCategoryBreakdown(transactions, categories, 'expense'),
      spendingFrequency: buildSpendingFrequency(
        transactions,
        periodRange(period).start,
        periodRange(period).end,
      ),
      monthlyBalance,
    },
    totals: {
      balance: flow.remaining,
      income: flow.income,
      expense: flow.expense,
      leftover: flow.remaining,
      previousBalance: flow.previousBalance,
      available: flow.available,
    },
  }
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export async function createAccount(input: {
  name: string
  type: Account['type']
  balance?: number
  color?: string
}) {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('accounts')
    .insert({
      user_id: userId,
      name: input.name,
      type: input.type,
      balance: input.balance ?? 0,
      color: input.color ?? '#7eb8ff',
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function updateAccount(
  id: string,
  input: { name?: string; type?: Account['type']; color?: string },
) {
  const payload: { name?: string; type?: Account['type']; color?: string } = {}
  if (input.name !== undefined) payload.name = input.name.trim()
  if (input.type !== undefined) payload.type = input.type
  if (input.color !== undefined) payload.color = input.color

  const { data, error } = await supabase
    .from('accounts')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single()
  if (error) {
    if (error.code === '23505') throw new Error('Já existe uma conta com esse nome.')
    throw error
  }
  return data
}

export async function removeAccount(id: string) {
  const { error } = await supabase.from('accounts').update({ is_archived: true }).eq('id', id)
  if (error) throw error
}

export async function createCategory(input: {
  name: string
  type: Category['type']
  icon: string
  color?: string
}) {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('categories')
    .insert({
      user_id: userId,
      name: input.name.trim(),
      type: input.type,
      icon: input.icon,
      color: input.color ?? '#7eb8ff',
    })
    .select('*')
    .single()
  if (error) {
    if (error.code === '23505') throw new Error('Já existe uma categoria com esse nome e tipo.')
    throw error
  }
  return data
}

export async function updateCategory(
  id: string,
  input: { name?: string; type?: Category['type']; icon?: string; color?: string },
) {
  const payload: {
    name?: string
    type?: Category['type']
    icon?: string
    color?: string
  } = {}
  if (input.name !== undefined) payload.name = input.name.trim()
  if (input.type !== undefined) payload.type = input.type
  if (input.icon !== undefined) payload.icon = input.icon
  if (input.color !== undefined) payload.color = input.color

  const { data, error } = await supabase
    .from('categories')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single()
  if (error) {
    if (error.code === '23505') throw new Error('Já existe uma categoria com esse nome e tipo.')
    throw error
  }
  return data
}

export async function removeCategory(id: string) {
  const { error } = await supabase.from('categories').update({ is_archived: true }).eq('id', id)
  if (error) throw error
}

/** Quantos meses à frente materializar ao marcar como fixa. */
const FIXED_SEED_MONTHS = 24

function shiftOccurrenceDate(baseISO: string, frequency: RecurrenceFrequency, index: number) {
  const date = new Date(`${baseISO}T12:00:00`)
  const step =
    frequency === 'weekly'
      ? 7
      : frequency === 'monthly'
        ? 1
        : frequency === 'bimonthly'
          ? 2
          : frequency === 'quarterly'
            ? 3
            : frequency === 'semiannual'
              ? 6
              : 12

  if (frequency === 'weekly') {
    date.setDate(date.getDate() + step * index)
  } else {
    date.setMonth(date.getMonth() + step * index)
  }
  return date.toISOString().slice(0, 10)
}

function occurrenceDateInPeriod(templateDateISO: string, period: FinancePeriod) {
  const day = Number(templateDateISO.slice(8, 10))
  const lastDay = new Date(period.year, period.month, 0).getDate()
  const clamped = Math.min(day, lastDay)
  return `${period.year}-${String(period.month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`
}

function monthsBetween(fromISO: string, toISO: string) {
  const from = new Date(`${fromISO}T12:00:00`)
  const to = new Date(`${toISO}T12:00:00`)
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth())
}

function isMissingMobillsColumnError(error: { message?: string; code?: string } | null) {
  const message = error?.message ?? ''
  return (
    error?.code === '42703' ||
    /is_ignored|is_fixed|recurrence_group_id|recurrence_index|recurrence_count|recurrence_frequency/i.test(
      message,
    )
  )
}

function buildSeriesRows(params: {
  userId: string
  account_id: string
  category_id: string
  description: string
  amount: number
  type: Transaction['type']
  status: Transaction['status']
  occurred_on: string
  notes: string | null
  is_ignored: boolean
  is_fixed: boolean
  groupId: string
  count: number
  frequency: RecurrenceFrequency
  startIndex?: number
}) {
  const startIndex = params.startIndex ?? 0
  return Array.from({ length: params.count }, (_, offset) => {
    const index = startIndex + offset
    return {
      user_id: params.userId,
      account_id: params.account_id,
      category_id: params.category_id,
      description: params.description,
      amount: params.amount,
      type: params.type,
      status: index === 0 ? params.status : ('pending' as const),
      occurred_on: shiftOccurrenceDate(params.occurred_on, params.frequency, index),
      notes: params.notes,
      is_ignored: params.is_ignored,
      is_fixed: params.is_fixed,
      recurrence_group_id: params.groupId,
      recurrence_index: index + 1,
      recurrence_count: params.is_fixed ? null : params.count,
      recurrence_frequency: params.frequency,
    }
  })
}

/**
 * Garante que cada despesa/receita fixa tenha ocorrência no mês visualizado
 * (comportamento estilo Mobills: fixa se repete todo mês a partir da data inicial).
 */
async function ensureFixedTransactionsForPeriod(period: FinancePeriod) {
  const { start, end } = periodRange(period)

  const fixedQuery = await supabase
    .from('transactions')
    .select('*')
    .eq('is_fixed', true)
    .lte('occurred_on', end)
    .order('occurred_on', { ascending: true })

  if (fixedQuery.error) {
    if (isMissingMobillsColumnError(fixedQuery.error)) return
    throw fixedQuery.error
  }

  const fixedRows = (fixedQuery.data ?? []) as Transaction[]
  if (fixedRows.length === 0) return

  type Template = {
    key: string
    groupId: string | null
    needsGroup: boolean
    seed: Transaction
  }

  const templates = new Map<string, Template>()
  for (const row of fixedRows) {
    const key = row.recurrence_group_id ?? `solo:${row.id}`
    const existing = templates.get(key)
    if (!existing) {
      templates.set(key, {
        key,
        groupId: row.recurrence_group_id,
        needsGroup: !row.recurrence_group_id,
        seed: row,
      })
      continue
    }
    if (row.occurred_on < existing.seed.occurred_on) {
      existing.seed = row
    }
  }

  const monthRows = fixedRows.filter((row) => row.occurred_on >= start && row.occurred_on <= end)
  const presentKeys = new Set(
    monthRows.map((row) => row.recurrence_group_id ?? `solo:${row.id}`),
  )

  const inserts: Array<Record<string, unknown>> = []
  const soloUpgrades: Array<{ id: string; groupId: string }> = []

  for (const template of templates.values()) {
    if (presentKeys.has(template.key)) continue

    const seed = template.seed
    if (seed.occurred_on.slice(0, 7) > start.slice(0, 7)) continue

    const occurredOn = occurrenceDateInPeriod(seed.occurred_on, period)
    if (occurredOn < seed.occurred_on) continue

    const groupId = template.groupId ?? crypto.randomUUID()
    if (template.needsGroup) {
      soloUpgrades.push({ id: seed.id, groupId })
    }

    const index = monthsBetween(seed.occurred_on, occurredOn) + 1
    inserts.push({
      user_id: seed.user_id,
      account_id: seed.account_id,
      category_id: seed.category_id,
      description: seed.description,
      amount: seed.amount,
      type: seed.type,
      status: 'pending',
      occurred_on: occurredOn,
      notes: seed.notes,
      is_ignored: Boolean(seed.is_ignored),
      is_fixed: true,
      recurrence_group_id: groupId,
      recurrence_index: index,
      recurrence_count: null,
      recurrence_frequency: 'monthly',
    })
  }

  for (const upgrade of soloUpgrades) {
    const { error } = await supabase
      .from('transactions')
      .update({
        recurrence_group_id: upgrade.groupId,
        recurrence_index: 1,
        recurrence_count: null,
        recurrence_frequency: 'monthly',
      })
      .eq('id', upgrade.id)
    if (error && !isMissingMobillsColumnError(error)) throw error
  }

  if (inserts.length > 0) {
    const { error } = await supabase.from('transactions').insert(inserts)
    if (error && !isMissingMobillsColumnError(error)) throw error
  }
}

export async function createTransaction(input: {
  account_id: string
  category_id: string
  description: string
  amount: number
  type: Transaction['type']
  status?: Transaction['status']
  occurred_on?: string
  notes?: string | null
  is_ignored?: boolean
  is_fixed?: boolean
  repeat?: boolean
  recurrence_count?: number
  recurrence_frequency?: RecurrenceFrequency
}) {
  const userId = await requireUserId()
  const status = input.status ?? 'cleared'
  const occurredOn = input.occurred_on || new Date().toISOString().slice(0, 10)
  const notes = input.notes?.trim() || null
  const isIgnored = Boolean(input.is_ignored)
  const wantsFixed = Boolean(input.is_fixed)
  const shouldRepeat =
    Boolean(input.repeat) &&
    (input.recurrence_count ?? 0) > 1 &&
    Boolean(input.recurrence_frequency)

  // Fixa e repetir são mutuamente exclusivos: repetir (série finita) tem prioridade.
  const isFixed = wantsFixed && !shouldRepeat

  const baseRow = {
    user_id: userId,
    account_id: input.account_id,
    category_id: input.category_id,
    description: input.description,
    amount: input.amount,
    type: input.type,
    status,
    occurred_on: occurredOn,
    notes,
  }

  if (!shouldRepeat && !isFixed) {
    const extended = {
      ...baseRow,
      is_ignored: isIgnored,
      is_fixed: false,
    }
    const first = await supabase.from('transactions').insert(extended).select('*').single()
    if (!first.error) return first.data

    if (!isMissingMobillsColumnError(first.error)) throw first.error

    const fallback = await supabase.from('transactions').insert(baseRow).select('*').single()
    if (fallback.error) throw fallback.error
    return fallback.data
  }

  const groupId = crypto.randomUUID()
  const frequency: RecurrenceFrequency = shouldRepeat
    ? (input.recurrence_frequency as RecurrenceFrequency)
    : 'monthly'
  const count = shouldRepeat
    ? Math.min(120, Math.max(2, Math.floor(input.recurrence_count ?? 2)))
    : FIXED_SEED_MONTHS

  const rows = buildSeriesRows({
    userId,
    account_id: input.account_id,
    category_id: input.category_id,
    description: input.description,
    amount: input.amount,
    type: input.type,
    status,
    occurred_on: occurredOn,
    notes,
    is_ignored: isIgnored,
    is_fixed: isFixed,
    groupId,
    count,
    frequency,
  })

  const { data, error } = await supabase.from('transactions').insert(rows).select('*')
  if (!error) return data?.[0] ?? null

  if (!isMissingMobillsColumnError(error)) throw error

  throw new Error(
    'Para usar repetir/fixa/ignorar, execute a migration 20261210210000_transaction_mobills_fields.sql no SQL Editor do Supabase.',
  )
}

export async function updateTransaction(
  id: string,
  input: {
    account_id: string
    category_id: string
    description: string
    amount: number
    type: Transaction['type']
    status?: Transaction['status']
    occurred_on?: string
    notes?: string | null
    is_ignored?: boolean
    is_fixed?: boolean
    repeat?: boolean
    recurrence_count?: number
    recurrence_frequency?: RecurrenceFrequency
  },
) {
  const existing = await supabase.from('transactions').select('*').eq('id', id).single()
  if (existing.error) throw existing.error
  const current = existing.data as Transaction

  const shouldRepeat =
    Boolean(input.repeat) &&
    (input.recurrence_count ?? 0) > 1 &&
    Boolean(input.recurrence_frequency)
  const isFixed = Boolean(input.is_fixed) && !shouldRepeat

  const basePayload = {
    account_id: input.account_id,
    category_id: input.category_id,
    description: input.description.trim(),
    amount: input.amount,
    type: input.type,
    status: input.status ?? 'cleared',
    occurred_on: input.occurred_on,
    notes: input.notes?.trim() || null,
    is_ignored: Boolean(input.is_ignored),
    is_fixed: isFixed,
  }

  if (!shouldRepeat && !isFixed) {
    const clearRecurrence = {
      ...basePayload,
      recurrence_group_id: null,
      recurrence_index: null,
      recurrence_count: null,
      recurrence_frequency: null,
    }
    const first = await supabase
      .from('transactions')
      .update(clearRecurrence)
      .eq('id', id)
      .select('*')
      .single()
    if (!first.error) return first.data
    if (!isMissingMobillsColumnError(first.error)) throw first.error

    const fallback = await supabase
      .from('transactions')
      .update(basePayload)
      .eq('id', id)
      .select('*')
      .single()
    if (fallback.error) throw fallback.error
    return fallback.data
  }

  const baseDate = input.occurred_on || current.occurred_on
  const alreadySeries = Boolean(current.recurrence_group_id)
  const groupId = current.recurrence_group_id || crypto.randomUUID()
  const currentIndex =
    current.recurrence_index && current.recurrence_index > 0 ? current.recurrence_index : 1
  const frequency: RecurrenceFrequency = shouldRepeat
    ? (input.recurrence_frequency as RecurrenceFrequency)
    : 'monthly'
  const count = shouldRepeat
    ? Math.min(120, Math.max(2, Math.floor(input.recurrence_count ?? 2)))
    : FIXED_SEED_MONTHS

  const seriesPayload = {
    ...basePayload,
    recurrence_group_id: groupId,
    recurrence_index: currentIndex,
    recurrence_count: isFixed ? null : count,
    recurrence_frequency: frequency,
  }

  const updated = await supabase
    .from('transactions')
    .update(seriesPayload)
    .eq('id', id)
    .select('*')
    .single()
  if (updated.error) {
    if (!isMissingMobillsColumnError(updated.error)) throw updated.error
    throw new Error(
      'Para usar repetir/fixa/ignorar, execute a migration 20261210210000_transaction_mobills_fields.sql no SQL Editor do Supabase.',
    )
  }

  // Cria as próximas ocorrências se ainda era um lançamento avulso.
  if (!alreadySeries) {
    const userId = await requireUserId()
    const remaining = count - 1
    if (remaining > 0) {
      const extraRows = buildSeriesRows({
        userId,
        account_id: input.account_id,
        category_id: input.category_id,
        description: input.description.trim(),
        amount: input.amount,
        type: input.type,
        status: 'pending',
        occurred_on: baseDate,
        notes: input.notes?.trim() || null,
        is_ignored: Boolean(input.is_ignored),
        is_fixed: isFixed,
        groupId,
        count: remaining,
        frequency,
        startIndex: 1,
      }).map((row) => ({
        ...row,
        status: 'pending' as const,
      }))

      const inserted = await supabase.from('transactions').insert(extraRows)
      if (inserted.error) throw inserted.error
    }
  }

  return updated.data
}

export async function deleteTransaction(id: string) {
  const { error } = await supabase.from('transactions').delete().eq('id', id)
  if (error) throw error
}

export async function createCreditCard(input: {
  name: string
  brand: CreditCard['brand']
  credit_limit: number
  closing_day: number
  due_day: number
  color?: string
}) {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('credit_cards')
    .insert({
      user_id: userId,
      name: input.name,
      brand: input.brand,
      credit_limit: input.credit_limit,
      closing_day: input.closing_day,
      due_day: input.due_day,
      color: input.color ?? '#820ad1',
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function listCreditCardPurchases(period?: FinancePeriod) {
  let query = supabase
    .from('credit_card_purchases')
    .select('*')
    .order('purchased_on', { ascending: false })

  if (period) {
    const { start, end } = periodRange(period)
    query = query.gte('purchased_on', start).lte('purchased_on', end)
  }

  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export async function createCreditCardPurchase(input: {
  credit_card_id: string
  description: string
  amount: number
  purchased_on: string
  category_id?: string
}) {
  const userId = await requireUserId()

  let categoryId = input.category_id
  if (!categoryId) {
    const categories = await listCategories()
    const expenseCategory = categories.find((item) => item.type === 'expense')
    if (!expenseCategory) {
      throw new Error('Nenhuma categoria de despesa disponível. Faça logout/login para gerar as categorias padrão.')
    }
    categoryId = expenseCategory.id
  }

  const { data, error } = await supabase
    .from('credit_card_purchases')
    .insert({
      user_id: userId,
      credit_card_id: input.credit_card_id,
      category_id: categoryId,
      description: input.description,
      amount: input.amount,
      purchased_on: input.purchased_on,
    })
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function createGoal(input: {
  name: string
  target_amount: number
  current_amount?: number
  deadline?: string | null
}) {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('goals')
    .insert({
      user_id: userId,
      name: input.name,
      target_amount: input.target_amount,
      current_amount: input.current_amount ?? 0,
      deadline: input.deadline ?? null,
    })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function upsertBudget(input: {
  category_id: string
  amount_limit: number
  month?: string
}) {
  const userId = await requireUserId()
  const month = input.month ?? monthStart()
  const { data, error } = await supabase
    .from('budgets')
    .upsert(
      {
        user_id: userId,
        category_id: input.category_id,
        month,
        amount_limit: input.amount_limit,
      },
      { onConflict: 'user_id,category_id,month' },
    )
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function updateProfile(input: {
  full_name?: string | null
  avatar_url?: string | null
  currency?: string
  week_starts_on?: number
  notify_budgets?: boolean
  notify_invoices?: boolean
}) {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('profiles')
    .update(input)
    .eq('id', userId)
    .select('*')
    .single()
  if (error) throw error
  return data
}

export function spentByCategory(transactions: Transaction[], categoryId: string) {
  return transactions
    .filter(
      (tx) =>
        tx.category_id === categoryId &&
        tx.type === 'expense' &&
        !('is_ignored' in tx && tx.is_ignored),
    )
    .reduce((sum, tx) => sum + Number(tx.amount), 0)
}

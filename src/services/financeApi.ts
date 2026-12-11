import { supabase } from '../lib/supabase'
import { monthStart } from '../lib/format'
import {
  periodMonthStart,
  periodRange,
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
  let query = supabase.from('transactions').select('*').order('occurred_on', { ascending: false })

  if (period) {
    const { start, end } = periodRange(period)
    query = query.gte('occurred_on', start).lte('occurred_on', end)
  }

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

export async function getDashboardSnapshot(period: FinancePeriod) {
  const [accounts, transactions, categories, cardsUsage, budgets, goals, flow] = await Promise.all([
    listAccounts(),
    listTransactions(period),
    listCategories(),
    listCreditCardUsage(period),
    listBudgets(period),
    listGoals(),
    getMonthFlow(period),
  ])

  return {
    accounts,
    transactions,
    categories,
    cardsUsage,
    budgets,
    goals,
    flow,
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

function isMissingMobillsColumnError(error: { message?: string; code?: string } | null) {
  const message = error?.message ?? ''
  return (
    error?.code === '42703' ||
    /is_ignored|is_fixed|recurrence_group_id|recurrence_index|recurrence_count|recurrence_frequency/i.test(
      message,
    )
  )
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
  const occurredOn = input.occurred_on
  const notes = input.notes?.trim() || null
  const isIgnored = Boolean(input.is_ignored)
  const isFixed = Boolean(input.is_fixed)

  const shouldRepeat =
    Boolean(input.repeat) &&
    (input.recurrence_count ?? 0) > 1 &&
    Boolean(input.recurrence_frequency)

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

  if (!shouldRepeat) {
    const extended = {
      ...baseRow,
      is_ignored: isIgnored,
      is_fixed: isFixed,
    }
    const first = await supabase.from('transactions').insert(extended).select('*').single()
    if (!first.error) return first.data

    if (!isMissingMobillsColumnError(first.error)) throw first.error

    const fallback = await supabase.from('transactions').insert(baseRow).select('*').single()
    if (fallback.error) throw fallback.error
    return fallback.data
  }

  const count = Math.min(120, Math.max(2, Math.floor(input.recurrence_count ?? 2)))
  const frequency = input.recurrence_frequency as RecurrenceFrequency
  const groupId = crypto.randomUUID()
  const baseDate = occurredOn || new Date().toISOString().slice(0, 10)

  const rows = Array.from({ length: count }, (_, index) => ({
    ...baseRow,
    status: index === 0 ? status : ('pending' as const),
    occurred_on: shiftOccurrenceDate(baseDate, frequency, index),
    is_ignored: isIgnored,
    is_fixed: isFixed,
    recurrence_group_id: groupId,
    recurrence_index: index + 1,
    recurrence_count: count,
    recurrence_frequency: frequency,
  }))

  const { data, error } = await supabase.from('transactions').insert(rows).select('*')
  if (!error) return data?.[0] ?? null

  if (!isMissingMobillsColumnError(error)) throw error

  throw new Error(
    'Para usar repetir/fixa/ignorar, execute a migration 20261210210000_transaction_mobills_fields.sql no SQL Editor do Supabase.',
  )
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

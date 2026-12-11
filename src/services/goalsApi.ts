import { supabase } from '../lib/supabase'
import type { Goal, GoalContribution, GoalPriority, GoalStatus } from '../types/patrimonio'

async function requireUserId() {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  if (!data.user) throw new Error('Faça login para continuar')
  return data.user.id
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export async function listGoals() {
  const { data, error } = await supabase
    .from('goals')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Goal[]
}

export async function getGoal(id: string) {
  const { data, error } = await supabase.from('goals').select('*').eq('id', id).single()
  if (error) throw error
  return data as Goal
}

export async function createGoal(input: {
  name: string
  description?: string
  category?: string
  target_amount: number
  current_amount?: number
  deadline?: string | null
  priority?: GoalPriority
  status?: GoalStatus
  color?: string
  notes?: string
  cover_image_url?: string | null
  related_asset_id?: string | null
}) {
  const userId = await requireUserId()
  const current = round2(input.current_amount ?? 0)
  const status =
    input.status ??
    (current > 0 ? 'em_andamento' : 'nao_iniciado')

  const { data, error } = await supabase
    .from('goals')
    .insert({
      user_id: userId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      category: input.category ?? 'Outro',
      target_amount: input.target_amount,
      current_amount: current,
      deadline: input.deadline || null,
      priority: input.priority ?? 'media',
      status,
      is_completed: status === 'concluido',
      color: input.color ?? '#7eb8ff',
      notes: input.notes?.trim() || null,
      cover_image_url: input.cover_image_url ?? null,
      related_asset_id: input.related_asset_id ?? null,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as Goal
}

export async function updateGoal(
  id: string,
  input: Partial<{
    name: string
    description: string | null
    category: string
    target_amount: number
    current_amount: number
    deadline: string | null
    priority: GoalPriority
    status: GoalStatus
    color: string
    notes: string | null
    cover_image_url: string | null
    related_asset_id: string | null
  }>,
) {
  const payload: Record<string, unknown> = { ...input }
  if (input.status !== undefined) {
    payload.is_completed = input.status === 'concluido'
  }
  const { data, error } = await supabase.from('goals').update(payload).eq('id', id).select('*').single()
  if (error) throw error
  return data as Goal
}

export async function deleteGoal(id: string) {
  const { error } = await supabase.from('goals').delete().eq('id', id)
  if (error) throw error
}

export async function listGoalContributions(goalId: string) {
  const { data, error } = await supabase
    .from('goal_contributions')
    .select('*')
    .eq('goal_id', goalId)
    .order('occurred_on', { ascending: false })
  if (error) throw error
  return (data ?? []) as GoalContribution[]
}

export async function addGoalContribution(input: {
  goal_id: string
  amount: number
  kind: 'deposit' | 'withdrawal'
  occurred_on?: string
  note?: string
}) {
  const userId = await requireUserId()
  const goal = await getGoal(input.goal_id)
  const amount = round2(input.amount)
  if (amount <= 0) throw new Error('Informe um valor válido.')

  const nextCurrent =
    input.kind === 'deposit'
      ? round2(Number(goal.current_amount) + amount)
      : round2(Math.max(0, Number(goal.current_amount) - amount))

  const { data: contribution, error } = await supabase
    .from('goal_contributions')
    .insert({
      user_id: userId,
      goal_id: input.goal_id,
      amount,
      kind: input.kind,
      occurred_on: input.occurred_on,
      note: input.note?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error

  let status = goal.status
  if (status === 'nao_iniciado' && nextCurrent > 0) status = 'em_andamento'
  if (nextCurrent >= Number(goal.target_amount)) status = 'concluido'

  await updateGoal(goal.id, {
    current_amount: nextCurrent,
    status,
  })

  return contribution as GoalContribution
}

export function goalProgress(goal: Goal) {
  const target = Number(goal.target_amount) || 1
  const current = Number(goal.current_amount) || 0
  const percent = Math.min(100, Math.max(0, (current / target) * 100))
  const remaining = Math.max(0, round2(target - current))
  return { percent, remaining, current, target }
}

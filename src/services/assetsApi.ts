import { supabase } from '../lib/supabase'
import { moneyRound, moneySub } from '../lib/money'
import type {
  Asset,
  AssetDocument,
  AssetExpense,
  AssetHistory,
  AssetHouseholdDetails,
  AssetImage,
  AssetInstallment,
  AssetInstallmentAdjustment,
  AssetKind,
  AssetMaintenance,
  AssetOtherDetails,
  AssetPayment,
  AssetPaymentGroup,
  AssetPropertyDetails,
  AssetVehicleDetails,
  InstallmentStatus,
} from '../types/patrimonio'
import type { DraftSchedule } from '../types/propertyPricing'

async function requireUserId() {
  const { data, error } = await supabase.auth.getUser()
  if (error) throw error
  if (!data.user) throw new Error('Faça login para continuar')
  return data.user.id
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export function resolveInstallmentStatus(
  installment: Pick<
    AssetInstallment,
    'status' | 'due_date' | 'current_amount' | 'paid_date' | 'paid_amount'
  >,
  paidTotal = 0,
): InstallmentStatus {
  if (installment.status === 'cancelada' || installment.status === 'paga') return installment.status
  const paid = paidTotal > 0 ? paidTotal : Number(installment.paid_amount ?? 0)
  const remaining = moneySub(Number(installment.current_amount), paid)
  if (remaining <= 0 || installment.paid_date) return 'paga'
  if (paid > 0) return 'parcial'
  if (installment.due_date < todayISO()) return 'atrasada'
  return 'pendente'
}

export async function listAssets(kind?: AssetKind) {
  let query = supabase
    .from('assets')
    .select('*')
    .eq('is_archived', false)
    .order('created_at', { ascending: false })
  if (kind) query = query.eq('kind', kind)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Asset[]
}

export async function getAsset(id: string) {
  const { data, error } = await supabase.from('assets').select('*').eq('id', id).single()
  if (error) throw error
  return data as Asset
}

export async function createAsset(input: {
  kind: AssetKind
  name: string
  description?: string
  status?: string
  acquisition_date?: string | null
  acquisition_value?: number
  market_value?: number
  notes?: string
  related_goal_id?: string | null
  property?: Partial<AssetPropertyDetails>
  vehicle?: Partial<AssetVehicleDetails>
  household?: Partial<AssetHouseholdDetails>
  other?: Partial<AssetOtherDetails>
}) {
  const userId = await requireUserId()
  const { data: asset, error } = await supabase
    .from('assets')
    .insert({
      user_id: userId,
      kind: input.kind,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      status: input.status ?? 'ativo',
      acquisition_date: input.acquisition_date || null,
      acquisition_value: input.acquisition_value ?? 0,
      market_value: input.market_value ?? input.acquisition_value ?? 0,
      notes: input.notes?.trim() || null,
      related_goal_id: input.related_goal_id ?? null,
    })
    .select('*')
    .single()
  if (error) throw error

  if (input.kind === 'property') {
    const { error: detailError } = await supabase.from('asset_properties').insert({
      asset_id: asset.id,
      user_id: userId,
      ...input.property,
    })
    if (detailError) throw detailError
  }
  if (input.kind === 'vehicle') {
    const { error: detailError } = await supabase.from('asset_vehicles').insert({
      asset_id: asset.id,
      user_id: userId,
      ...input.vehicle,
    })
    if (detailError) throw detailError
  }
  if (input.kind === 'household') {
    const { error: detailError } = await supabase.from('asset_household_items').insert({
      asset_id: asset.id,
      user_id: userId,
      ...input.household,
    })
    if (detailError) throw detailError
  }
  if (input.kind === 'other') {
    const { error: detailError } = await supabase.from('asset_other_items').insert({
      asset_id: asset.id,
      user_id: userId,
      ...input.other,
    })
    if (detailError) throw detailError
  }

  await addAssetHistory(asset.id, 'cadastro', 'Bem cadastrado', input.name)

  if ((input.market_value ?? 0) > 0) {
    await supabase.from('asset_valuation_history').insert({
      user_id: userId,
      asset_id: asset.id,
      market_value: input.market_value ?? 0,
    })
  }

  return asset as Asset
}

export async function updateAsset(
  id: string,
  input: Partial<{
    name: string
    description: string | null
    status: string
    acquisition_date: string | null
    acquisition_value: number
    market_value: number
    notes: string | null
    cover_image_url: string | null
    related_goal_id: string | null
    is_archived: boolean
  }>,
) {
  const { data, error } = await supabase.from('assets').update(input).eq('id', id).select('*').single()
  if (error) throw error

  if (input.market_value !== undefined) {
    const userId = await requireUserId()
    await supabase.from('asset_valuation_history').insert({
      user_id: userId,
      asset_id: id,
      market_value: input.market_value,
    })
    await addAssetHistory(id, 'avaliacao', 'Valor de mercado atualizado', formatMoney(input.market_value))
  }

  return data as Asset
}

export async function archiveAsset(id: string) {
  return updateAsset(id, { is_archived: true })
}

export async function updateAssetDetails(
  asset: Asset,
  details: Record<string, unknown>,
) {
  const userId = await requireUserId()
  const table =
    asset.kind === 'property'
      ? 'asset_properties'
      : asset.kind === 'vehicle'
        ? 'asset_vehicles'
        : asset.kind === 'household'
          ? 'asset_household_items'
          : 'asset_other_items'

  const payload = { ...details, asset_id: asset.id, user_id: userId }
  const { data, error } = await supabase.from(table).upsert(payload).select('*').single()
  if (error) throw error
  await addAssetHistory(asset.id, 'atualizacao', 'Dados do bem atualizados')
  return data
}

export async function listValuationHistory(assetId?: string) {
  let query = supabase
    .from('asset_valuation_history')
    .select('*')
    .order('recorded_on', { ascending: true })
  if (assetId) query = query.eq('asset_id', assetId)
  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export async function getAssetDetails(asset: Asset) {
  if (asset.kind === 'property') {
    const { data, error } = await supabase
      .from('asset_properties')
      .select('*')
      .eq('asset_id', asset.id)
      .maybeSingle()
    if (error) throw error
    return data as AssetPropertyDetails | null
  }
  if (asset.kind === 'vehicle') {
    const { data, error } = await supabase
      .from('asset_vehicles')
      .select('*')
      .eq('asset_id', asset.id)
      .maybeSingle()
    if (error) throw error
    return data as AssetVehicleDetails | null
  }
  if (asset.kind === 'household') {
    const { data, error } = await supabase
      .from('asset_household_items')
      .select('*')
      .eq('asset_id', asset.id)
      .maybeSingle()
    if (error) throw error
    return data as AssetHouseholdDetails | null
  }
  const { data, error } = await supabase
    .from('asset_other_items')
    .select('*')
    .eq('asset_id', asset.id)
    .maybeSingle()
  if (error) throw error
  return data as AssetOtherDetails | null
}

export async function listPaymentGroups(assetId: string) {
  const { data, error } = await supabase
    .from('asset_payment_groups')
    .select('*')
    .eq('asset_id', assetId)
    .order('created_at')
  if (error) throw error
  return (data ?? []) as AssetPaymentGroup[]
}

export async function createPaymentGroup(input: {
  asset_id: string
  name: string
  kind?: string
  institution?: string
  notes?: string
  original_amount?: number
  paid_amount?: number
  interest_rate?: number | null
  interest_period?: string | null
  interest_type?: string | null
  correction_index?: string | null
  correction_label?: string | null
  correction_start_date?: string | null
  amortization_method?: string | null
  calculation_mode?: string
  frequency?: string | null
  installment_count?: number | null
  first_due_date?: string | null
  last_due_date?: string | null
  category?: string | null
  payment_method?: string | null
  contract_number?: string | null
  contract_date?: string | null
}) {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('asset_payment_groups')
    .insert({
      user_id: userId,
      asset_id: input.asset_id,
      name: input.name.trim(),
      kind: input.kind ?? 'parcelas',
      institution: input.institution?.trim() || null,
      notes: input.notes?.trim() || null,
      original_amount: input.original_amount ?? 0,
      paid_amount: input.paid_amount ?? 0,
      interest_rate: input.interest_rate ?? null,
      interest_period: input.interest_period ?? null,
      interest_type: input.interest_type ?? null,
      correction_index: input.correction_index ?? null,
      correction_label: input.correction_label ?? null,
      correction_start_date: input.correction_start_date || null,
      amortization_method: input.amortization_method ?? null,
      calculation_mode: input.calculation_mode ?? 'manual',
      frequency: input.frequency ?? null,
      installment_count: input.installment_count ?? null,
      first_due_date: input.first_due_date || null,
      last_due_date: input.last_due_date || null,
      category: input.category ?? null,
      payment_method: input.payment_method ?? null,
      contract_number: input.contract_number ?? null,
      contract_date: input.contract_date || null,
    })
    .select('*')
    .single()
  if (error) throw error
  await addAssetHistory(input.asset_id, 'pagamento', 'Grupo de pagamentos criado', input.name)
  return data as AssetPaymentGroup
}

export async function updatePaymentGroup(
  id: string,
  input: Partial<Omit<AssetPaymentGroup, 'id' | 'user_id' | 'asset_id' | 'created_at' | 'updated_at'>>,
) {
  const { data, error } = await supabase
    .from('asset_payment_groups')
    .update(input)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as AssetPaymentGroup
}

export async function deletePaymentGroup(id: string) {
  const { error } = await supabase.from('asset_payment_groups').delete().eq('id', id)
  if (error) throw error
}

export async function listInstallments(assetId: string) {
  const { data, error } = await supabase
    .from('asset_installments')
    .select('*')
    .eq('asset_id', assetId)
    .order('due_date')
  if (error) throw error
  return (data ?? []) as AssetInstallment[]
}

export async function listPayments(assetId: string) {
  const { data, error } = await supabase
    .from('asset_payments')
    .select('*')
    .eq('asset_id', assetId)
    .order('paid_on', { ascending: false })
  if (error) throw error
  return (data ?? []) as AssetPayment[]
}

export async function createInstallment(input: {
  asset_id: string
  payment_group_id: string
  description: string
  installment_number?: number
  original_amount: number
  current_amount?: number
  interest_amount?: number
  correction_amount?: number
  penalty_amount?: number
  paid_amount?: number
  due_date: string
  payment_method?: string
  notes?: string
  status?: InstallmentStatus
  paid_date?: string | null
}) {
  const userId = await requireUserId()
  const amount = moneyRound(input.original_amount)
  const current = moneyRound(input.current_amount ?? amount)
  const paidAmount = moneyRound(input.paid_amount ?? 0)
  const status =
    input.status ??
    resolveInstallmentStatus(
      {
        status: 'pendente',
        due_date: input.due_date,
        current_amount: current,
        paid_date: input.paid_date ?? null,
        paid_amount: paidAmount,
      },
      paidAmount,
    )
  const { data, error } = await supabase
    .from('asset_installments')
    .insert({
      user_id: userId,
      asset_id: input.asset_id,
      payment_group_id: input.payment_group_id,
      description: input.description.trim(),
      installment_number: input.installment_number ?? 1,
      original_amount: amount,
      current_amount: current,
      interest_amount: moneyRound(input.interest_amount ?? 0),
      correction_amount: moneyRound(input.correction_amount ?? 0),
      penalty_amount: moneyRound(input.penalty_amount ?? 0),
      paid_amount: paidAmount,
      due_date: input.due_date,
      status,
      paid_date: status === 'paga' ? (input.paid_date ?? todayISO()) : input.paid_date ?? null,
      payment_method: input.payment_method || null,
      notes: input.notes?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as AssetInstallment
}

export async function createInstallmentBatch(
  assetId: string,
  paymentGroupId: string,
  rows: Array<{
    description: string
    installment_number: number
    original_amount: number
    current_amount?: number
    interest_amount?: number
    correction_amount?: number
    paid_amount?: number
    due_date: string
    status?: InstallmentStatus
    paid_date?: string | null
  }>,
) {
  const created: AssetInstallment[] = []
  for (const row of rows) {
    created.push(
      await createInstallment({
        asset_id: assetId,
        payment_group_id: paymentGroupId,
        ...row,
      }),
    )
  }
  return created
}

export async function generateInstallments(input: {
  asset_id: string
  payment_group_id: string
  count: number
  amount: number
  first_due_date: string
  periodicity: 'mensal' | 'bimestral' | 'trimestral' | 'semestral' | 'anual'
  description?: string
}) {
  const monthsMap = {
    mensal: 1,
    bimestral: 2,
    trimestral: 3,
    semestral: 6,
    anual: 12,
  } as const
  const step = monthsMap[input.periodicity]
  const base = new Date(`${input.first_due_date}T12:00:00`)
  const created: AssetInstallment[] = []

  for (let i = 0; i < input.count; i += 1) {
    const due = new Date(base)
    due.setMonth(base.getMonth() + i * step)
    const dueDate = due.toISOString().slice(0, 10)
    const item = await createInstallment({
      asset_id: input.asset_id,
      payment_group_id: input.payment_group_id,
      description: input.description?.trim() || `Parcela ${i + 1}/${input.count}`,
      installment_number: i + 1,
      original_amount: input.amount,
      due_date: dueDate,
    })
    created.push(item)
  }

  await addAssetHistory(
    input.asset_id,
    'pagamento',
    'Parcelas geradas',
    `${input.count} parcelas · ${input.periodicity}`,
  )
  return created
}

export async function updateInstallment(
  id: string,
  input: Partial<{
    description: string
    original_amount: number
    current_amount: number
    interest_amount: number
    correction_amount: number
    penalty_amount: number
    paid_amount: number
    due_date: string
    paid_date: string | null
    status: InstallmentStatus
    payment_method: string | null
    notes: string | null
  }>,
) {
  const { data, error } = await supabase
    .from('asset_installments')
    .update(input)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as AssetInstallment
}

export async function deleteInstallment(id: string) {
  const { error } = await supabase.from('asset_installments').delete().eq('id', id)
  if (error) throw error
}

export async function registerPayment(input: {
  asset_id: string
  amount: number
  paid_on?: string
  installment_id?: string | null
  payment_group_id?: string | null
  is_extraordinary?: boolean
  payment_method?: string
  notes?: string
}) {
  const userId = await requireUserId()
  const amount = round2(input.amount)
  if (amount <= 0) throw new Error('Informe um valor válido.')

  const { data: payment, error } = await supabase
    .from('asset_payments')
    .insert({
      user_id: userId,
      asset_id: input.asset_id,
      amount,
      paid_on: input.paid_on ?? todayISO(),
      installment_id: input.installment_id ?? null,
      payment_group_id: input.payment_group_id ?? null,
      is_extraordinary: input.is_extraordinary ?? !input.installment_id,
      payment_method: input.payment_method || null,
      notes: input.notes?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error

  if (input.installment_id) {
    await syncInstallmentPaidState(input.asset_id, input.installment_id, input.paid_on)
  }

  if (input.payment_group_id) {
    await syncPaymentGroupPaidAmount(input.payment_group_id)
  }

  await addAssetHistory(
    input.asset_id,
    'pagamento',
    input.is_extraordinary || !input.installment_id ? 'Pagamento extraordinário' : 'Pagamento de parcela',
    formatMoney(amount),
  )

  return payment as AssetPayment
}

export async function getAssetFinanceSummary(assetId: string) {
  const [installments, payments] = await Promise.all([
    listInstallments(assetId),
    listPayments(assetId),
  ])

  const totalScheduled = round2(
    installments
      .filter((item) => item.status !== 'cancelada')
      .reduce((sum, item) => sum + Number(item.current_amount), 0),
  )
  const totalPaid = round2(payments.reduce((sum, item) => sum + Number(item.amount), 0))
  const remaining = round2(Math.max(0, totalScheduled - totalPaid))

  const paidCount = installments.filter((item) => {
    const paid = payments
      .filter((payment) => payment.installment_id === item.id)
      .reduce((sum, payment) => sum + Number(payment.amount), 0)
    return resolveInstallmentStatus(item, paid) === 'paga'
  }).length

  const overdueCount = installments.filter((item) => {
    const paid = payments
      .filter((payment) => payment.installment_id === item.id)
      .reduce((sum, payment) => sum + Number(payment.amount), 0)
    return resolveInstallmentStatus(item, paid) === 'atrasada'
  }).length

  const pendingCount = installments.filter((item) => {
    const paid = payments
      .filter((payment) => payment.installment_id === item.id)
      .reduce((sum, payment) => sum + Number(payment.amount), 0)
    const status = resolveInstallmentStatus(item, paid)
    return status === 'pendente' || status === 'atrasada'
  }).length

  const nextDue = installments
    .filter((item) => {
      const paid = payments
        .filter((payment) => payment.installment_id === item.id)
        .reduce((sum, payment) => sum + Number(payment.amount), 0)
      const status = resolveInstallmentStatus(item, paid)
      return status === 'pendente' || status === 'atrasada'
    })
    .sort((a, b) => a.due_date.localeCompare(b.due_date))[0]

  const percentPaid = totalScheduled > 0 ? Math.min(100, (totalPaid / totalScheduled) * 100) : totalPaid > 0 ? 100 : 0

  return {
    installments,
    payments,
    totalScheduled,
    totalPaid,
    remaining,
    paidCount,
    overdueCount,
    pendingCount,
    nextDue: nextDue ?? null,
    percentPaid,
  }
}

export async function getPatrimonioDashboard() {
  const assets = await listAssets()
  const active = assets.filter((item) => item.status !== 'vendido')

  const summaries = await Promise.all(
    active.map(async (asset) => {
      const finance = await getAssetFinanceSummary(asset.id)
      return { asset, finance }
    }),
  )

  const acquisitionTotal = round2(
    active.reduce((sum, item) => sum + Number(item.acquisition_value), 0),
  )
  const marketTotal = round2(active.reduce((sum, item) => sum + Number(item.market_value), 0))
  const paidTotal = round2(summaries.reduce((sum, item) => sum + item.finance.totalPaid, 0))
  const remainingTotal = round2(summaries.reduce((sum, item) => sum + item.finance.remaining, 0))
  const netWorth = round2(marketTotal - remainingTotal)

  const byKind = {
    property: active.filter((item) => item.kind === 'property').length,
    vehicle: active.filter((item) => item.kind === 'vehicle').length,
    household: active.filter((item) => item.kind === 'household').length,
    other: active.filter((item) => item.kind === 'other').length,
  }

  const distribution = (['property', 'vehicle', 'household', 'other'] as AssetKind[]).map((kind) => ({
    kind,
    market: round2(
      active.filter((item) => item.kind === kind).reduce((sum, item) => sum + Number(item.market_value), 0),
    ),
    paid: round2(
      summaries
        .filter((item) => item.asset.kind === kind)
        .reduce((sum, item) => sum + item.finance.totalPaid, 0),
    ),
    remaining: round2(
      summaries
        .filter((item) => item.asset.kind === kind)
        .reduce((sum, item) => sum + item.finance.remaining, 0),
    ),
  }))

  const allPayments = summaries.flatMap((item) =>
    item.finance.payments.map((payment) => ({
      ...payment,
      assetName: item.asset.name,
      kind: item.asset.kind,
    })),
  )

  const paymentEvolutionMap = new Map<string, number>()
  for (const payment of allPayments) {
    const key = payment.paid_on.slice(0, 7)
    paymentEvolutionMap.set(key, round2((paymentEvolutionMap.get(key) ?? 0) + Number(payment.amount)))
  }
  const paymentEvolution = [...paymentEvolutionMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, amount]) => ({ month, amount }))

  let cumulativePaid = 0
  const cumulativePayments = paymentEvolution.map((item) => {
    cumulativePaid = round2(cumulativePaid + item.amount)
    return { month: item.month, amount: item.amount, cumulative: cumulativePaid }
  })

  const valuations = await listValuationHistory()
  const valuationByMonth = new Map<string, number>()
  for (const row of valuations) {
    const key = String(row.recorded_on).slice(0, 7)
    valuationByMonth.set(key, round2((valuationByMonth.get(key) ?? 0) + Number(row.market_value)))
  }
  // fallback: ponto atual com mercado total
  if (valuationByMonth.size === 0 && active.length > 0) {
    const nowKey = todayISO().slice(0, 7)
    valuationByMonth.set(nowKey, marketTotal)
  }
  const marketEvolution = [...valuationByMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, amount]) => ({ month, amount }))

  const netWorthEvolution = cumulativePayments.map((item) => {
    const marketPoint =
      [...marketEvolution].reverse().find((row) => row.month <= item.month)?.amount ?? marketTotal
    const remainingEstimate = Math.max(0, round2(acquisitionTotal - item.cumulative))
    return {
      month: item.month,
      netWorth: round2(marketPoint - remainingEstimate),
      market: marketPoint,
      paid: item.cumulative,
    }
  })

  if (netWorthEvolution.length === 0) {
    netWorthEvolution.push({
      month: todayISO().slice(0, 7),
      netWorth,
      market: marketTotal,
      paid: paidTotal,
    })
  }

  const upcoming = summaries
    .flatMap((item) =>
      item.finance.nextDue
        ? [
            {
              asset: item.asset,
              due: item.finance.nextDue,
              remaining: item.finance.remaining,
            },
          ]
        : [],
    )
    .sort((a, b) => a.due.due_date.localeCompare(b.due.due_date))
    .slice(0, 6)

  return {
    assets: active,
    summaries,
    acquisitionTotal,
    marketTotal,
    paidTotal,
    remainingTotal,
    netWorth,
    byKind,
    distribution,
    paymentEvolution: cumulativePayments,
    marketEvolution,
    netWorthEvolution,
    upcoming,
  }
}

export async function listAssetImages(assetId: string) {
  const { data, error } = await supabase
    .from('asset_images')
    .select('*')
    .eq('asset_id', assetId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as AssetImage[]
}

export async function listAssetDocuments(assetId: string) {
  const { data, error } = await supabase
    .from('asset_documents')
    .select('*')
    .eq('asset_id', assetId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as AssetDocument[]
}

export async function listAssetExpenses(assetId: string) {
  const { data, error } = await supabase
    .from('asset_expenses')
    .select('*')
    .eq('asset_id', assetId)
    .order('occurred_on', { ascending: false })
  if (error) throw error
  return (data ?? []) as AssetExpense[]
}

export async function createAssetExpense(input: {
  asset_id: string
  description: string
  category?: string
  amount: number
  occurred_on: string
  is_recurring?: boolean
  notes?: string
}) {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('asset_expenses')
    .insert({
      user_id: userId,
      asset_id: input.asset_id,
      description: input.description.trim(),
      category: input.category ?? 'outro',
      amount: input.amount,
      occurred_on: input.occurred_on,
      is_recurring: input.is_recurring ?? false,
      notes: input.notes?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error
  await addAssetHistory(input.asset_id, 'custo', 'Custo registrado', input.description)
  return data as AssetExpense
}

export async function listAssetMaintenance(assetId: string) {
  const { data, error } = await supabase
    .from('asset_maintenance_records')
    .select('*')
    .eq('asset_id', assetId)
    .order('occurred_on', { ascending: false })
  if (error) throw error
  return (data ?? []) as AssetMaintenance[]
}

export async function createAssetMaintenance(input: {
  asset_id: string
  description: string
  category?: string
  amount?: number
  occurred_on: string
  mileage?: number | null
  notes?: string
}) {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('asset_maintenance_records')
    .insert({
      user_id: userId,
      asset_id: input.asset_id,
      description: input.description.trim(),
      category: input.category ?? 'outro',
      amount: input.amount ?? 0,
      occurred_on: input.occurred_on,
      mileage: input.mileage ?? null,
      notes: input.notes?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error
  await addAssetHistory(input.asset_id, 'manutencao', 'Manutenção registrada', input.description)
  return data as AssetMaintenance
}

export async function listAssetHistory(assetId: string) {
  const { data, error } = await supabase
    .from('asset_history')
    .select('*')
    .eq('asset_id', assetId)
    .order('occurred_on', { ascending: false })
  if (error) throw error
  return (data ?? []) as AssetHistory[]
}

export async function addAssetHistory(
  assetId: string,
  eventType: string,
  title: string,
  details?: string,
) {
  const userId = await requireUserId()
  await supabase.from('asset_history').insert({
    user_id: userId,
    asset_id: assetId,
    event_type: eventType,
    title,
    details: details ?? null,
  })
}

export async function uploadAssetFile(file: File, folder: string) {
  const userId = await requireUserId()
  const safeName = file.name.replace(/[^\w.\-]+/g, '_')
  const path = `${userId}/${folder}/${Date.now()}-${safeName}`
  const { error } = await supabase.storage.from('patrimonio').upload(path, file, {
    upsert: false,
    contentType: file.type || undefined,
  })
  if (error) throw error
  return path
}

export async function getSignedUrl(path: string) {
  const { data, error } = await supabase.storage.from('patrimonio').createSignedUrl(path, 60 * 60)
  if (error) throw error
  return data.signedUrl
}

export async function addAssetImage(input: {
  asset_id: string
  file: File
  category?: string
  caption?: string
  asCover?: boolean
}) {
  const userId = await requireUserId()
  if (!input.file.type.startsWith('image/')) throw new Error('Envie apenas imagens.')
  if (input.file.size > 8 * 1024 * 1024) throw new Error('Imagem maior que 8MB.')

  const storage_path = await uploadAssetFile(input.file, `assets/${input.asset_id}/images`)
  const { data, error } = await supabase
    .from('asset_images')
    .insert({
      user_id: userId,
      asset_id: input.asset_id,
      storage_path,
      category: input.category ?? 'geral',
      caption: input.caption?.trim() || null,
      is_cover: input.asCover ?? false,
    })
    .select('*')
    .single()
  if (error) throw error

  if (input.asCover) {
    await supabase.from('asset_images').update({ is_cover: false }).eq('asset_id', input.asset_id).neq('id', data.id)
    const url = await getSignedUrl(storage_path)
    await updateAsset(input.asset_id, { cover_image_url: url })
  }

  return data as AssetImage
}

export async function addAssetDocument(input: {
  asset_id: string
  file: File
  category?: string
}) {
  const userId = await requireUserId()
  const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  if (input.file.type && !allowed.includes(input.file.type)) {
    throw new Error('Formato não suportado. Use PDF ou imagem.')
  }
  if (input.file.size > 12 * 1024 * 1024) throw new Error('Arquivo maior que 12MB.')

  const storage_path = await uploadAssetFile(input.file, `assets/${input.asset_id}/docs`)
  const { data, error } = await supabase
    .from('asset_documents')
    .insert({
      user_id: userId,
      asset_id: input.asset_id,
      storage_path,
      file_name: input.file.name,
      mime_type: input.file.type || null,
      category: input.category ?? 'outro',
    })
    .select('*')
    .single()
  if (error) throw error
  await addAssetHistory(input.asset_id, 'documento', 'Documento anexado', input.file.name)
  return data as AssetDocument
}

export async function deleteAssetImage(id: string, storagePath: string) {
  await supabase.storage.from('patrimonio').remove([storagePath])
  const { error } = await supabase.from('asset_images').delete().eq('id', id)
  if (error) throw error
}

export async function setAssetCoverImage(assetId: string, imageId: string, storagePath: string) {
  await supabase.from('asset_images').update({ is_cover: false }).eq('asset_id', assetId)
  const { error } = await supabase
    .from('asset_images')
    .update({ is_cover: true })
    .eq('id', imageId)
  if (error) throw error
  const url = await getSignedUrl(storagePath)
  await updateAsset(assetId, { cover_image_url: url })
}

export async function uploadPendingAssetImages(
  assetId: string,
  files: File[],
  options?: { max?: number },
) {
  const max = options?.max ?? 20
  const existing = await listAssetImages(assetId)
  const room = Math.max(0, max - existing.length)
  const toUpload = files.slice(0, room)
  const created = []
  for (let i = 0; i < toUpload.length; i += 1) {
    created.push(
      await addAssetImage({
        asset_id: assetId,
        file: toUpload[i],
        asCover: existing.length === 0 && i === 0,
      }),
    )
  }
  return created
}

type PropertyPlanSlice = {
  name: string
  kind: string
  total: number
  count: number
  firstDue: string
  amountPerInstallment?: number
}

export async function setupPropertyPaymentPlan(
  assetId: string,
  slices: PropertyPlanSlice[],
) {
  const createdGroups = []
  for (const slice of slices) {
    if (slice.total <= 0 || slice.count <= 0 || !slice.firstDue) continue
    const group = await createPaymentGroup({
      asset_id: assetId,
      name: slice.name,
      kind: slice.kind,
    })
    const amount =
      slice.amountPerInstallment && slice.amountPerInstallment > 0
        ? slice.amountPerInstallment
        : round2(slice.total / slice.count)
    await generateInstallments({
      asset_id: assetId,
      payment_group_id: group.id,
      count: slice.count,
      amount,
      first_due_date: slice.firstDue,
      periodicity: 'mensal',
      description: slice.name,
    })
    createdGroups.push(group)
  }
  return createdGroups
}

export async function deleteAssetDocument(id: string, storagePath: string) {
  await supabase.storage.from('patrimonio').remove([storagePath])
  const { error } = await supabase.from('asset_documents').delete().eq('id', id)
  if (error) throw error
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

export async function syncInstallmentPaidState(
  assetId: string,
  installmentId: string,
  paidOn?: string,
) {
  const payments = await listPayments(assetId)
  const paidForInstallment = moneyRound(
    payments
      .filter((item) => item.installment_id === installmentId)
      .reduce((sum, item) => sum + Number(item.amount), 0),
  )

  const { data: installment } = await supabase
    .from('asset_installments')
    .select('*')
    .eq('id', installmentId)
    .single()

  if (!installment) return null

  const status = resolveInstallmentStatus(installment as AssetInstallment, paidForInstallment)
  return updateInstallment(installment.id, {
    paid_amount: paidForInstallment,
    status,
    paid_date: status === 'paga' ? (paidOn ?? todayISO()) : null,
  })
}

export async function syncPaymentGroupPaidAmount(groupId: string) {
  const { data: installments } = await supabase
    .from('asset_installments')
    .select('paid_amount')
    .eq('payment_group_id', groupId)
  const paid = moneyRound(
    (installments ?? []).reduce((sum, item) => sum + Number(item.paid_amount ?? 0), 0),
  )
  await updatePaymentGroup(groupId, { paid_amount: paid })
  return paid
}

export async function recordInstallmentAdjustment(input: {
  asset_id: string
  installment_id: string
  adjustment_type: AssetInstallmentAdjustment['adjustment_type']
  previous_amount: number
  new_amount: number
  reference_period?: string
  description?: string
  adjustment_date?: string
}) {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('asset_installment_adjustments')
    .insert({
      user_id: userId,
      asset_id: input.asset_id,
      installment_id: input.installment_id,
      adjustment_type: input.adjustment_type,
      reference_period: input.reference_period ?? null,
      previous_amount: moneyRound(input.previous_amount),
      new_amount: moneyRound(input.new_amount),
      adjustment_date: input.adjustment_date ?? todayISO(),
      description: input.description?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error

  await updateInstallment(input.installment_id, {
    current_amount: moneyRound(input.new_amount),
  })
  await addAssetHistory(
    input.asset_id,
    'ajuste',
    'Parcela atualizada',
    `${formatMoney(input.previous_amount)} → ${formatMoney(input.new_amount)}`,
  )
  return data as AssetInstallmentAdjustment
}

export async function listInstallmentAdjustments(installmentId: string) {
  const { data, error } = await supabase
    .from('asset_installment_adjustments')
    .select('*')
    .eq('installment_id', installmentId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as AssetInstallmentAdjustment[]
}

async function persistDraftSchedule(assetId: string, draft: DraftSchedule) {
  if (draft.originalAmount <= 0 && draft.installments.length === 0) return null

  const group = await createPaymentGroup({
    asset_id: assetId,
    name: draft.name,
    kind: draft.kind,
    institution: draft.institution || undefined,
    notes: draft.notes || undefined,
    original_amount: draft.originalAmount || draft.installments.reduce((s, i) => s + i.originalAmount, 0),
    paid_amount: draft.paidAmount,
    interest_rate: draft.hasInterest ? draft.interestRate : null,
    interest_period: draft.hasInterest ? draft.interestPeriod : null,
    interest_type: draft.hasInterest ? draft.interestType : null,
    correction_index: draft.hasCorrection ? draft.correctionIndex : 'nenhum',
    correction_label: draft.correctionLabel || null,
    correction_start_date: draft.correctionStartDate || null,
    amortization_method: draft.amortizationMethod,
    calculation_mode: draft.calculationMode,
    frequency: draft.frequency,
    installment_count: draft.installments.length || draft.installmentCount || null,
    first_due_date: draft.firstDueDate || draft.installments[0]?.dueDate || null,
    last_due_date:
      draft.lastDueDate || draft.installments[draft.installments.length - 1]?.dueDate || null,
    category: draft.category || null,
    payment_method: draft.paymentMethod || null,
    contract_number: draft.contractNumber || null,
    contract_date: draft.contractDate || null,
  })

  if (draft.installments.length > 0) {
    await createInstallmentBatch(
      assetId,
      group.id,
      draft.installments.map((item) => ({
        description: item.description,
        installment_number: item.installmentNumber,
        original_amount: item.originalAmount,
        current_amount: item.currentAmount || item.originalAmount,
        interest_amount: item.interestAmount,
        correction_amount: item.correctionAmount,
        paid_amount: item.paidAmount,
        due_date: item.dueDate,
        status: item.status,
        paid_date: item.paidDate || null,
      })),
    )
    await syncPaymentGroupPaidAmount(group.id)
  }

  return group
}

export async function savePropertyPricingSchedules(
  assetId: string,
  drafts: DraftSchedule[],
  options?: { replaceKinds?: string[] },
) {
  if (options?.replaceKinds?.length) {
    const existing = await listPaymentGroups(assetId)
    for (const group of existing) {
      if (options.replaceKinds.includes(group.kind)) {
        await deletePaymentGroup(group.id)
      }
    }
  }

  const created = []
  for (const draft of drafts) {
    const group = await persistDraftSchedule(assetId, draft)
    if (group) created.push(group)
  }
  return created
}

export async function getPropertyFinancialDashboard(assetId: string) {
  const [groups, finance] = await Promise.all([
    listPaymentGroups(assetId),
    getAssetFinanceSummary(assetId),
  ])

  const byKind = (kinds: string[]) => groups.filter((group) => kinds.includes(group.kind))

  const summarize = (selected: AssetPaymentGroup[]) => {
    const ids = new Set(selected.map((group) => group.id))
    const installments = finance.installments.filter((item) => ids.has(item.payment_group_id))
    const installmentIds = new Set(installments.map((item) => item.id))
    const payments = finance.payments.filter(
      (payment) =>
        (payment.payment_group_id && ids.has(payment.payment_group_id)) ||
        (payment.installment_id && installmentIds.has(payment.installment_id)),
    )
    const uniquePayments = [...new Map(payments.map((item) => [item.id, item])).values()]
    const contracted = moneyRound(
      selected.reduce((sum, group) => sum + Number(group.original_amount || 0), 0) ||
        installments.reduce((sum, item) => sum + Number(item.current_amount), 0),
    )
    const paid = moneyRound(uniquePayments.reduce((sum, item) => sum + Number(item.amount), 0))
    const remaining = Math.max(0, moneySub(contracted, paid))
    const paidCount = installments.filter((item) => {
      const installmentPaid = uniquePayments
        .filter((payment) => payment.installment_id === item.id)
        .reduce((sum, payment) => sum + Number(payment.amount), 0)
      return resolveInstallmentStatus(item, installmentPaid) === 'paga'
    }).length
    const pendingCount = installments.filter((item) => {
      const installmentPaid = uniquePayments
        .filter((payment) => payment.installment_id === item.id)
        .reduce((sum, payment) => sum + Number(payment.amount), 0)
      const status = resolveInstallmentStatus(item, installmentPaid)
      return status === 'pendente' || status === 'atrasada' || status === 'parcial'
    }).length
    const next = installments
      .filter((item) => {
        const installmentPaid = uniquePayments
          .filter((payment) => payment.installment_id === item.id)
          .reduce((sum, payment) => sum + Number(payment.amount), 0)
        const status = resolveInstallmentStatus(item, installmentPaid)
        return status === 'pendente' || status === 'atrasada' || status === 'parcial'
      })
      .sort((a, b) => a.due_date.localeCompare(b.due_date))[0]

    return {
      groups: selected,
      installments,
      contracted,
      paid,
      remaining,
      paidCount,
      pendingCount,
      totalCount: installments.length,
      nextDue: next ?? null,
      percent: contracted > 0 ? Math.min(100, (paid / contracted) * 100) : paid > 0 ? 100 : 0,
    }
  }

  const downPayment = summarize(byKind(['entrada', 'mensal', 'intermediaria', 'anual']))
  const documentation = summarize(byKind(['documentacao']))
  const financing = summarize(byKind(['financiamento']))

  const totalDisbursed = moneyRound(downPayment.paid + documentation.paid + financing.paid)
  const totalRemaining = moneyRound(
    downPayment.remaining + documentation.remaining + financing.remaining,
  )

  const upcoming = [...downPayment.installments, ...documentation.installments, ...financing.installments]
    .map((item) => {
      const paid = finance.payments
        .filter((payment) => payment.installment_id === item.id)
        .reduce((sum, payment) => sum + Number(payment.amount), 0)
      return { item, status: resolveInstallmentStatus(item, paid), paid }
    })
    .filter((row) => row.status === 'pendente' || row.status === 'atrasada' || row.status === 'parcial')
    .sort((a, b) => a.item.due_date.localeCompare(b.item.due_date))

  return {
    finance,
    groups,
    downPayment,
    documentation,
    financing,
    totalDisbursed,
    totalRemaining,
    upcoming,
  }
}

export type GoalPriority = 'baixa' | 'media' | 'alta'
export type GoalStatus = 'nao_iniciado' | 'em_andamento' | 'concluido' | 'pausado'
export type GoalContributionKind = 'deposit' | 'withdrawal'

export type AssetKind = 'property' | 'vehicle' | 'household' | 'other'

export type InstallmentStatus = 'pendente' | 'paga' | 'parcial' | 'atrasada' | 'cancelada'

export type AmortizationMethod = 'fixas' | 'price' | 'sac' | 'personalizado'
export type CorrectionIndex = 'nenhum' | 'incc' | 'ipca' | 'igpm' | 'outro'
export type CalculationMode = 'auto' | 'manual' | 'import'
export type PaymentFrequency = 'mensal' | 'bimestral' | 'trimestral' | 'semestral' | 'anual'
export type InterestPeriod = 'mensal' | 'anual'
export type PaymentGroupKind =
  | 'entrada'
  | 'mensal'
  | 'intermediaria'
  | 'anual'
  | 'financiamento'
  | 'documentacao'
  | 'extraordinario'
  | 'parcelas'
  | 'outro'

export type Goal = {
  id: string
  user_id: string
  name: string
  description: string | null
  category: string
  target_amount: number
  current_amount: number
  deadline: string | null
  color: string
  is_completed: boolean
  priority: GoalPriority
  status: GoalStatus
  cover_image_url: string | null
  notes: string | null
  related_asset_id: string | null
  created_at: string
  updated_at: string
}

export type GoalContribution = {
  id: string
  user_id: string
  goal_id: string
  amount: number
  kind: GoalContributionKind
  occurred_on: string
  note: string | null
  created_at: string
}

export type Asset = {
  id: string
  user_id: string
  kind: AssetKind
  name: string
  description: string | null
  status: string
  acquisition_date: string | null
  acquisition_value: number
  market_value: number
  cover_image_url: string | null
  notes: string | null
  related_goal_id: string | null
  is_archived: boolean
  created_at: string
  updated_at: string
}

export type AssetPaymentGroup = {
  id: string
  user_id: string
  asset_id: string
  name: string
  kind: string
  institution: string | null
  notes: string | null
  original_amount: number
  paid_amount: number
  interest_rate: number | null
  interest_period: InterestPeriod | null
  interest_type: 'simples' | 'composto' | null
  correction_index: CorrectionIndex | null
  correction_label: string | null
  correction_start_date: string | null
  amortization_method: AmortizationMethod | null
  calculation_mode: CalculationMode
  frequency: PaymentFrequency | null
  installment_count: number | null
  first_due_date: string | null
  last_due_date: string | null
  category: string | null
  payment_method: string | null
  contract_number: string | null
  contract_date: string | null
  created_at: string
  updated_at: string
}

export type AssetInstallment = {
  id: string
  user_id: string
  asset_id: string
  payment_group_id: string
  description: string
  installment_number: number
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
  created_at: string
  updated_at: string
}

export type AssetInstallmentAdjustment = {
  id: string
  user_id: string
  asset_id: string
  installment_id: string
  adjustment_type: 'correcao' | 'juros' | 'multa' | 'edicao' | 'boleto' | 'outro'
  reference_period: string | null
  previous_amount: number
  new_amount: number
  adjustment_date: string
  description: string | null
  created_at: string
}

export type AssetPayment = {
  id: string
  user_id: string
  asset_id: string
  payment_group_id: string | null
  installment_id: string | null
  amount: number
  paid_on: string
  is_extraordinary: boolean
  payment_method: string | null
  notes: string | null
  receipt_path: string | null
  created_at: string
}

export type AssetImage = {
  id: string
  user_id: string
  asset_id: string
  storage_path: string
  caption: string | null
  category: string
  is_cover: boolean
  created_at: string
}

export type AssetDocument = {
  id: string
  user_id: string
  asset_id: string
  storage_path: string
  file_name: string
  mime_type: string | null
  category: string
  created_at: string
}

export type AssetExpense = {
  id: string
  user_id: string
  asset_id: string
  description: string
  category: string
  amount: number
  occurred_on: string
  is_recurring: boolean
  notes: string | null
  created_at: string
}

export type AssetMaintenance = {
  id: string
  user_id: string
  asset_id: string
  description: string
  category: string
  amount: number
  occurred_on: string
  mileage: number | null
  notes: string | null
  created_at: string
}

export type AssetHistory = {
  id: string
  user_id: string
  asset_id: string
  event_type: string
  title: string
  details: string | null
  occurred_on: string
}

export type AssetPropertyDetails = {
  asset_id: string
  user_id: string
  development_name: string | null
  property_type: string | null
  builder: string | null
  address: string | null
  city: string | null
  state: string | null
  zip_code: string | null
  country: string | null
  neighborhood: string | null
  street_number: string | null
  block: string | null
  unit: string | null
  bedrooms: number | null
  bathrooms: number | null
  parking_spots: number | null
  built_area: number | null
  private_area: number | null
  expected_delivery_date: string | null
  actual_delivery_date: string | null
  down_payment: number | null
  fgts_amount: number | null
  financed_amount: number | null
  paid_to_builder: number | null
  documentation_amount: number | null
  documentation_paid: number | null
  down_payment_paid: number | null
  down_payment_installments: number | null
  documentation_installments: number | null
  financing_installments: number | null
  financing_installment_value: number | null
  first_installment_date: string | null
  financial_institution: string | null
  acquisition_mode: string | null
  financing_contract_number: string | null
  financing_contract_date: string | null
  financing_interest_rate: number | null
  financing_amortization_method: AmortizationMethod | null
}

export type AssetVehicleDetails = {
  asset_id: string
  user_id: string
  brand: string | null
  model: string | null
  version: string | null
  manufacture_year: number | null
  model_year: number | null
  color: string | null
  plate: string | null
  mileage: number | null
  chassis: string | null
  down_payment: number | null
  financed_amount: number | null
  financial_institution: string | null
  installment_count: number | null
  installment_value: number | null
  first_due_date: string | null
  expected_payoff_date: string | null
}

export type AssetHouseholdDetails = {
  asset_id: string
  user_id: string
  category: string | null
  brand: string | null
  model: string | null
  location: string | null
  condition: string | null
  serial_number: string | null
  warranty_until: string | null
}

export type AssetOtherDetails = {
  asset_id: string
  user_id: string
  category: string | null
  condition: string | null
}

export const ASSET_KIND_LABEL: Record<AssetKind, string> = {
  property: 'Imóveis',
  vehicle: 'Veículos',
  household: 'Móveis e eletrodomésticos',
  other: 'Outros bens',
}

export const ASSET_KIND_PATH: Record<AssetKind, string> = {
  property: 'imoveis',
  vehicle: 'veiculos',
  household: 'moveis',
  other: 'outros',
}

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  nao_iniciado: 'Não iniciado',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  pausado: 'Pausado',
}

export const GOAL_CATEGORIES = [
  'Imóvel',
  'Veículo',
  'Financiamento',
  'Reserva de emergência',
  'Viagem',
  'Móveis',
  'Reforma',
  'Outro',
] as const

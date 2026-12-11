/** Modelo alinhado ao que o app/portal Pode Morar expõe em Meu Imóvel + Financeiro. */

export type PodeMorarInstallmentStatus = 'paga' | 'pendente' | 'atrasada' | 'cancelada'

export type PodeMorarInstallmentKind =
  | 'entrada'
  | 'documentacao'
  | 'mensal'
  | 'intermediaria'
  | 'anual'
  | 'financiamento'
  | 'extraordinario'
  | 'parcelas'
  | 'outro'

export type PodeMorarInstallment = {
  number: number
  description: string
  dueDate: string
  amount: number
  paidAmount?: number
  paidOn?: string | null
  status: PodeMorarInstallmentStatus
  kind: PodeMorarInstallmentKind
}

export type PodeMorarProperty = {
  source: 'pode_morar'
  contractCode: string
  customerEmail?: string
  developmentName: string
  propertyType?: 'apartamento' | 'casa' | 'terreno' | 'sala_comercial' | 'outro'
  builder?: string
  block?: string | null
  unit?: string | null
  city?: string | null
  state?: string | null
  neighborhood?: string | null
  address?: string | null
  acquisitionDate?: string | null
  acquisitionValue: number
  marketValue?: number
  downPayment?: number
  financedAmount?: number
  documentationAmount?: number
  expectedDeliveryDate?: string | null
  constructionStatus?: string | null
  installments: PodeMorarInstallment[]
  syncedAt?: string
}

export type PodeMorarConnection = {
  email: string
  contractCode: string
  status: 'connected' | 'disconnected'
  connectedAt?: string
  lastSyncAt?: string | null
  lastPropertyName?: string | null
}

import type {
  AmortizationMethod,
  CalculationMode,
  CorrectionIndex,
  InterestPeriod,
  PaymentFrequency,
  PaymentGroupKind,
} from './patrimonio'

export type DraftInstallment = {
  localId: string
  installmentNumber: number
  dueDate: string
  originalAmount: number
  interestAmount: number
  correctionAmount: number
  currentAmount: number
  paidAmount: number
  status: 'pendente' | 'paga' | 'parcial' | 'atrasada' | 'cancelada'
  paidDate: string
  description: string
}

export type DraftSchedule = {
  localId: string
  kind: PaymentGroupKind
  name: string
  category: string
  originalAmount: number
  paidAmount: number
  installmentCount: number
  firstDueDate: string
  lastDueDate: string
  frequency: PaymentFrequency
  paymentMethod: string
  calculationMode: CalculationMode
  amortizationMethod: AmortizationMethod
  hasInterest: boolean
  interestRate: number
  interestPeriod: InterestPeriod
  interestType: 'simples' | 'composto'
  hasCorrection: boolean
  correctionIndex: CorrectionIndex
  correctionLabel: string
  correctionStartDate: string
  installmentAmount: number
  institution: string
  contractNumber: string
  contractDate: string
  notes: string
  installments: DraftInstallment[]
  previewConfirmed: boolean
}

export type PropertyComposition = {
  acquisitionValue: number
  marketValue: number
  totalDownPayment: number
  /** Sinal (entrada parcial já paga). Ignorado quando downPaymentSettled. */
  downPaymentPaid: number
  /** Entrada quitada / paga à vista — desativa cronograma da construtora. */
  downPaymentSettled: boolean
  fgtsAmount: number
  financingAmount: number
  builder: string
}

export type PropertyPricingDraft = {
  composition: PropertyComposition
  downPayment: DraftSchedule
  documentationItems: DraftSchedule[]
  financing: DraftSchedule
  generateOnSave: boolean
}

export function newLocalId(prefix = 'row') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function emptyDraftInstallment(
  number = 1,
  overrides: Partial<DraftInstallment> = {},
): DraftInstallment {
  return {
    localId: newLocalId('inst'),
    installmentNumber: number,
    dueDate: '',
    originalAmount: 0,
    interestAmount: 0,
    correctionAmount: 0,
    currentAmount: 0,
    paidAmount: 0,
    status: 'pendente',
    paidDate: '',
    description: `Parcela ${number}`,
    ...overrides,
  }
}

export function emptyDraftSchedule(
  kind: PaymentGroupKind,
  name: string,
  overrides: Partial<DraftSchedule> = {},
): DraftSchedule {
  return {
    localId: newLocalId('sched'),
    kind,
    name,
    category: kind === 'documentacao' ? 'documentacao' : '',
    originalAmount: 0,
    paidAmount: 0,
    installmentCount: 0,
    firstDueDate: '',
    lastDueDate: '',
    frequency: 'mensal',
    paymentMethod: '',
    calculationMode: 'manual',
    amortizationMethod: 'fixas',
    hasInterest: false,
    interestRate: 0,
    interestPeriod: 'mensal',
    interestType: 'composto',
    hasCorrection: false,
    correctionIndex: 'nenhum',
    correctionLabel: '',
    correctionStartDate: '',
    installmentAmount: 0,
    institution: '',
    contractNumber: '',
    contractDate: '',
    notes: '',
    installments: [],
    previewConfirmed: false,
    ...overrides,
  }
}

export function emptyPropertyPricingDraft(builder = ''): PropertyPricingDraft {
  return {
    composition: {
      acquisitionValue: 0,
      marketValue: 0,
      totalDownPayment: 0,
      downPaymentPaid: 0,
      downPaymentSettled: false,
      fgtsAmount: 0,
      financingAmount: 0,
      builder,
    },
    downPayment: emptyDraftSchedule('entrada', 'Entrada / Construtora'),
    documentationItems: [],
    financing: emptyDraftSchedule('financiamento', 'Financiamento bancário'),
    generateOnSave: true,
  }
}

/** Totais a partir das parcelas do rascunho (import/manual). */
export function summarizeDraftInstallments(installments: DraftInstallment[]) {
  const originalAmount = installments.reduce((sum, item) => sum + item.originalAmount, 0)
  const paidAmount = installments.reduce((sum, item) => sum + item.paidAmount, 0)
  const firstDueDate = installments[0]?.dueDate || ''
  const lastDueDate = installments[installments.length - 1]?.dueDate || ''
  return {
    originalAmount,
    paidAmount,
    firstDueDate,
    lastDueDate,
    installmentCount: installments.length,
  }
}

/**
 * Prepara o cronograma para persistir: prioriza soma das parcelas quando existir,
 * para não descartar importações só porque o saldo da composição ficou zerado.
 */
export function prepareScheduleForPersist(
  draft: DraftSchedule,
  fallbackOriginal = 0,
): DraftSchedule | null {
  const fromRows = summarizeDraftInstallments(draft.installments)
  const originalAmount =
    fromRows.originalAmount > 0
      ? fromRows.originalAmount
      : draft.originalAmount > 0
        ? draft.originalAmount
        : fallbackOriginal

  if (originalAmount <= 0 && draft.installments.length === 0) return null

  return {
    ...draft,
    originalAmount,
    paidAmount: fromRows.paidAmount > 0 ? fromRows.paidAmount : draft.paidAmount,
    installmentCount: fromRows.installmentCount || draft.installmentCount,
    firstDueDate: fromRows.firstDueDate || draft.firstDueDate,
    lastDueDate: fromRows.lastDueDate || draft.lastDueDate,
  }
}

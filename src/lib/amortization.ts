import { fromCents, moneyRound, splitEqual, toCents } from './money'

export type AmortizationMethod = 'fixas' | 'price' | 'sac' | 'personalizado'
export type PaymentFrequency = 'mensal' | 'bimestral' | 'trimestral' | 'semestral' | 'anual'
export type InterestPeriod = 'mensal' | 'anual'
export type CorrectionIndex = 'nenhum' | 'incc' | 'ipca' | 'igpm' | 'outro'

export type GeneratedInstallment = {
  installmentNumber: number
  dueDate: string
  originalAmount: number
  interestAmount: number
  principalAmount: number
  currentAmount: number
  description: string
}

const FREQUENCY_MONTHS: Record<PaymentFrequency, number> = {
  mensal: 1,
  bimestral: 2,
  trimestral: 3,
  semestral: 6,
  anual: 12,
}

export function addMonthsISO(dateISO: string, months: number): string {
  const date = new Date(`${dateISO}T12:00:00`)
  date.setMonth(date.getMonth() + months)
  return date.toISOString().slice(0, 10)
}

export function lastDueDateISO(
  firstDue: string,
  count: number,
  frequency: PaymentFrequency,
): string {
  if (count <= 0 || !firstDue) return ''
  return addMonthsISO(firstDue, FREQUENCY_MONTHS[frequency] * (count - 1))
}

function monthlyRate(annualOrMonthly: number, period: InterestPeriod): number {
  if (period === 'mensal') return annualOrMonthly / 100
  return annualOrMonthly / 100 / 12
}

/** Tabela Price — prestações fixas com juros compostos. */
export function generatePriceSchedule(input: {
  principal: number
  count: number
  firstDue: string
  frequency: PaymentFrequency
  interestRate: number
  interestPeriod: InterestPeriod
  description?: string
}): GeneratedInstallment[] {
  const { principal, count, firstDue, frequency, interestRate, interestPeriod } = input
  if (count <= 0 || principal <= 0 || !firstDue) return []

  const i = monthlyRate(interestRate, interestPeriod) * FREQUENCY_MONTHS[frequency]
  const step = FREQUENCY_MONTHS[frequency]
  let balanceCents = toCents(principal)
  const items: GeneratedInstallment[] = []

  let installmentCents: number
  if (i === 0) {
    installmentCents = Math.round(balanceCents / count)
  } else {
    const factor = (i * Math.pow(1 + i, count)) / (Math.pow(1 + i, count) - 1)
    installmentCents = Math.round(balanceCents * factor)
  }

  for (let n = 1; n <= count; n += 1) {
    const interestCents = Math.round(balanceCents * i)
    let principalCents = installmentCents - interestCents
    if (n === count) {
      principalCents = balanceCents
      installmentCents = principalCents + interestCents
    }
    balanceCents = Math.max(0, balanceCents - principalCents)
    items.push({
      installmentNumber: n,
      dueDate: addMonthsISO(firstDue, step * (n - 1)),
      originalAmount: fromCents(installmentCents),
      interestAmount: fromCents(interestCents),
      principalAmount: fromCents(principalCents),
      currentAmount: fromCents(installmentCents),
      description: input.description ?? `Parcela ${n}/${count}`,
    })
  }

  return items
}

/** SAC — amortização constante, prestações decrescentes. */
export function generateSacSchedule(input: {
  principal: number
  count: number
  firstDue: string
  frequency: PaymentFrequency
  interestRate: number
  interestPeriod: InterestPeriod
  description?: string
}): GeneratedInstallment[] {
  const { principal, count, firstDue, frequency, interestRate, interestPeriod } = input
  if (count <= 0 || principal <= 0 || !firstDue) return []

  const i = monthlyRate(interestRate, interestPeriod) * FREQUENCY_MONTHS[frequency]
  const step = FREQUENCY_MONTHS[frequency]
  const amortCents = Math.round(toCents(principal) / count)
  let balanceCents = toCents(principal)
  const items: GeneratedInstallment[] = []

  for (let n = 1; n <= count; n += 1) {
    const interestCents = Math.round(balanceCents * i)
    const principalCents = n === count ? balanceCents : amortCents
    const paymentCents = principalCents + interestCents
    balanceCents = Math.max(0, balanceCents - principalCents)
    items.push({
      installmentNumber: n,
      dueDate: addMonthsISO(firstDue, step * (n - 1)),
      originalAmount: fromCents(paymentCents),
      interestAmount: fromCents(interestCents),
      principalAmount: fromCents(principalCents),
      currentAmount: fromCents(paymentCents),
      description: input.description ?? `Parcela ${n}/${count}`,
    })
  }

  return items
}

/** Parcelas fixas sem juros (distribuição igualitária de centavos). */
export function generateFixedSchedule(input: {
  total: number
  count: number
  firstDue: string
  frequency: PaymentFrequency
  installmentAmount?: number
  description?: string
}): GeneratedInstallment[] {
  const { total, count, firstDue, frequency, installmentAmount } = input
  if (count <= 0 || !firstDue) return []

  const amounts =
    installmentAmount && installmentAmount > 0
      ? Array.from({ length: count }, () => moneyRound(installmentAmount))
      : splitEqual(total, count)

  const step = FREQUENCY_MONTHS[frequency]
  return amounts.map((amount, index) => ({
    installmentNumber: index + 1,
    dueDate: addMonthsISO(firstDue, step * index),
    originalAmount: amount,
    interestAmount: 0,
    principalAmount: amount,
    currentAmount: amount,
    description: input.description ?? `Parcela ${index + 1}/${count}`,
  }))
}

export function generateSchedule(input: {
  method: AmortizationMethod
  principal: number
  count: number
  firstDue: string
  frequency: PaymentFrequency
  interestRate?: number
  interestPeriod?: InterestPeriod
  installmentAmount?: number
  description?: string
}): GeneratedInstallment[] {
  const rate = input.interestRate ?? 0
  const period = input.interestPeriod ?? 'mensal'

  if (input.method === 'price' && rate > 0) {
    return generatePriceSchedule({
      principal: input.principal,
      count: input.count,
      firstDue: input.firstDue,
      frequency: input.frequency,
      interestRate: rate,
      interestPeriod: period,
      description: input.description,
    })
  }

  if (input.method === 'sac' && rate > 0) {
    return generateSacSchedule({
      principal: input.principal,
      count: input.count,
      firstDue: input.firstDue,
      frequency: input.frequency,
      interestRate: rate,
      interestPeriod: period,
      description: input.description,
    })
  }

  return generateFixedSchedule({
    total: input.principal,
    count: input.count,
    firstDue: input.firstDue,
    frequency: input.frequency,
    installmentAmount: input.installmentAmount,
    description: input.description,
  })
}

export function summarizeSchedule(items: GeneratedInstallment[]) {
  const totalOriginal = moneyRound(
    items.reduce((sum, item) => sum + toCents(item.originalAmount), 0) / 100,
  )
  const totalInterest = moneyRound(
    items.reduce((sum, item) => sum + toCents(item.interestAmount), 0) / 100,
  )
  return {
    count: items.length,
    totalOriginal,
    totalInterest,
    totalProjected: totalOriginal,
    firstDue: items[0]?.dueDate ?? '',
    lastDue: items[items.length - 1]?.dueDate ?? '',
  }
}

export const CORRECTION_INDEX_LABEL: Record<CorrectionIndex, string> = {
  nenhum: 'Sem correção',
  incc: 'INCC',
  ipca: 'IPCA',
  igpm: 'IGP-M',
  outro: 'Outro índice',
}

export const AMORTIZATION_LABEL: Record<AmortizationMethod, string> = {
  fixas: 'Parcelas fixas (sem juros)',
  price: 'Tabela Price',
  sac: 'SAC',
  personalizado: 'Personalizado',
}

export const DOCUMENTATION_CATEGORIES = [
  { id: 'itbi', label: 'ITBI' },
  { id: 'registro', label: 'Registro do imóvel' },
  { id: 'escritura', label: 'Escritura' },
  { id: 'cartorio', label: 'Taxas cartoriais' },
  { id: 'avaliacao', label: 'Avaliação bancária' },
  { id: 'documentacao', label: 'Despesas com documentação' },
  { id: 'certidoes', label: 'Certidões' },
  { id: 'outro', label: 'Outra despesa' },
] as const

export type FinancePeriod = {
  year: number
  month: number // 1-12
}

export const MONTH_LABELS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const

export const MONTH_SHORT = [
  'JAN',
  'FEV',
  'MAR',
  'ABR',
  'MAI',
  'JUN',
  'JUL',
  'AGO',
  'SET',
  'OUT',
  'NOV',
  'DEZ',
] as const

export function currentPeriod(date = new Date()): FinancePeriod {
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
  }
}

export function formatPeriodLabel(period: FinancePeriod) {
  return `${MONTH_LABELS[period.month - 1]} ${period.year}`
}

export function periodMonthKey(period: FinancePeriod) {
  return `${period.year}-${String(period.month).padStart(2, '0')}`
}

export function periodMonthStart(period: FinancePeriod) {
  return `${periodMonthKey(period)}-01`
}

export function periodRange(period: FinancePeriod) {
  const start = periodMonthStart(period)
  const lastDay = new Date(period.year, period.month, 0).getDate()
  const end = `${periodMonthKey(period)}-${String(lastDay).padStart(2, '0')}`
  return { start, end }
}

export function previousPeriod(period: FinancePeriod): FinancePeriod {
  if (period.month === 1) {
    return { year: period.year - 1, month: 12 }
  }
  return { year: period.year, month: period.month - 1 }
}

export function shiftPeriod(period: FinancePeriod, deltaMonths: number): FinancePeriod {
  const base = period.year * 12 + (period.month - 1) + deltaMonths
  const year = Math.floor(base / 12)
  const month = (base % 12) + 1
  return { year, month }
}

/** Inclui o período atual e os N-1 anteriores (ordem cronológica). */
export function trailingPeriods(period: FinancePeriod, count: number): FinancePeriod[] {
  const size = Math.max(1, count)
  return Array.from({ length: size }, (_, index) =>
    shiftPeriod(period, index - (size - 1)),
  )
}

export function isSamePeriod(a: FinancePeriod, b: FinancePeriod) {
  return a.year === b.year && a.month === b.month
}

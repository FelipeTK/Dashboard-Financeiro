import { currencyLocale, getAppCurrency } from './currencyStore'

export function formatCurrency(value: number, currency = getAppCurrency()) {
  return new Intl.NumberFormat(currencyLocale(currency), {
    style: 'currency',
    currency,
  }).format(value)
}

export function formatMoneyDigits(value: number, currency = getAppCurrency()) {
  return new Intl.NumberFormat(currencyLocale(currency), {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0)
}

/** Interpreta digitação como centavos (ex.: 1500 → 15,00). */
export function parseMoneyDigits(raw: string) {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return 0
  const amount = Number(digits) / 100
  return Number.isFinite(amount) ? amount : 0
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(`${value}T12:00:00`))
}

export function monthStart(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`
}

/** Aritmética monetária em centavos para evitar float. */

export function toCents(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 100)
}

export function fromCents(cents: number): number {
  return Math.round(cents) / 100
}

export function moneyAdd(...values: number[]): number {
  return fromCents(values.reduce((sum, value) => sum + toCents(value), 0))
}

export function moneySub(a: number, b: number): number {
  return fromCents(toCents(a) - toCents(b))
}

export function moneyMul(value: number, factor: number): number {
  return fromCents(Math.round(toCents(value) * factor))
}

export function moneyDiv(value: number, divisor: number): number {
  if (divisor === 0) return 0
  return fromCents(Math.round(toCents(value) / divisor))
}

export function moneyRound(value: number): number {
  return fromCents(toCents(value))
}

export function moneyMin(...values: number[]): number {
  return fromCents(Math.min(...values.map(toCents)))
}

export function moneyMax(...values: number[]): number {
  return fromCents(Math.max(...values.map(toCents)))
}

/** Distribui um total em N parcelas iguais; o resto de centavos vai na última. */
export function splitEqual(total: number, count: number): number[] {
  if (count <= 0) return []
  const totalCents = toCents(total)
  const base = Math.floor(totalCents / count)
  const remainder = totalCents - base * count
  return Array.from({ length: count }, (_, index) =>
    fromCents(base + (index === count - 1 ? remainder : 0)),
  )
}

let appCurrency = 'BRL'

export function setAppCurrency(currency: string) {
  appCurrency = currency || 'BRL'
}

export function getAppCurrency() {
  return appCurrency
}

export function currencyLocale(currency = appCurrency) {
  if (currency === 'USD') return 'en-US'
  if (currency === 'EUR') return 'de-DE'
  return 'pt-BR'
}

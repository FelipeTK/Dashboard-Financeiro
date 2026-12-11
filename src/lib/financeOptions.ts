export const PAYMENT_METHODS = [
  { id: 'boleto', label: 'Boleto' },
  { id: 'pix', label: 'PIX' },
  { id: 'debito', label: 'Débito em conta' },
  { id: 'credito', label: 'Cartão de crédito' },
  { id: 'transferencia', label: 'Transferência' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'cheque', label: 'Cheque' },
  { id: 'outro', label: 'Outro' },
] as const

export const FINANCIAL_INSTITUTIONS = [
  { id: 'caixa', label: 'Caixa Econômica Federal' },
  { id: 'bb', label: 'Banco do Brasil' },
  { id: 'itau', label: 'Itaú' },
  { id: 'bradesco', label: 'Bradesco' },
  { id: 'santander', label: 'Santander' },
  { id: 'nubank', label: 'Nubank' },
  { id: 'inter', label: 'Banco Inter' },
  { id: 'sicoob', label: 'Sicoob' },
  { id: 'sicredi', label: 'Sicredi' },
  { id: 'banrisul', label: 'Banrisul' },
  { id: 'btg', label: 'BTG Pactual' },
  { id: 'safra', label: 'Safra' },
  { id: 'outra', label: 'Outra' },
] as const

export function resolveInstitutionSelection(stored: string) {
  const match = FINANCIAL_INSTITUTIONS.find(
    (item) => item.label.toLowerCase() === stored.trim().toLowerCase() || item.id === stored,
  )
  if (!stored) return { selected: '', custom: '' }
  if (match && match.id !== 'outra') return { selected: match.id, custom: '' }
  return { selected: 'outra', custom: stored }
}

export function institutionLabelFromSelection(selected: string, custom: string) {
  if (selected === 'outra') return custom.trim()
  return FINANCIAL_INSTITUTIONS.find((item) => item.id === selected)?.label ?? custom.trim()
}

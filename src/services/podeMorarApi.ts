import {
  createAsset,
  createInstallment,
  createPaymentGroup,
  registerPayment,
} from './assetsApi'
import type {
  PodeMorarConnection,
  PodeMorarInstallment,
  PodeMorarInstallmentKind,
  PodeMorarProperty,
} from '../types/podeMorar'
import type { Asset } from '../types/patrimonio'

const PORTAL_URL = 'https://direcional.my.site.com/portalcliente/s/'
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.podemorar'

export const PODE_MORAR_LINKS = {
  portal: PORTAL_URL,
  playStore: PLAY_STORE_URL,
  cliente: 'https://www.direcional.com.br/cliente/',
} as const

/**
 * A Direcional não publica API/OAuth de terceiros para o Pode Morar.
 * Portal: Salesforce Experience Cloud (login e-mail/senha).
 * Backend interno: Sensedia API Gateway (parceiros/canais oficiais apenas).
 * Play Store declara: dados não são compartilhados com terceiros.
 */
export const PODE_MORAR_API_STATUS = {
  publicApi: false,
  auth: 'email_password_portal' as const,
  reason:
    'Não há API pública do Pode Morar para apps de terceiros. A sincronização automática exige parceria oficial com a Direcional (Sensedia). Enquanto isso, importe o extrato no formato abaixo — o mesmo conjunto de dados exibido em Meu Imóvel e Financeiro.',
}

function storageKey(userId: string) {
  return `patrimonio:pode-morar:${userId}`
}

export function loadPodeMorarConnection(userId: string): PodeMorarConnection | null {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (!raw) return null
    return JSON.parse(raw) as PodeMorarConnection
  } catch {
    return null
  }
}

export function savePodeMorarConnection(userId: string, connection: PodeMorarConnection) {
  localStorage.setItem(storageKey(userId), JSON.stringify(connection))
}

export function clearPodeMorarConnection(userId: string) {
  localStorage.removeItem(storageKey(userId))
}

/** Tenta sync ao vivo — sempre falha de forma controlada até existir parceria/API. */
export async function fetchPodeMorarLive(_input: {
  email: string
  password?: string
  contractCode: string
}): Promise<never> {
  await new Promise((resolve) => setTimeout(resolve, 600))
  throw new Error(
    'Sync ao vivo indisponível: a Direcional não libera API pública do Pode Morar. Use a importação do extrato (JSON) com os dados de Meu Imóvel + Financeiro.',
  )
}

export function buildPodeMorarSamplePayload(contractCode = 'DIR-2024-001234'): PodeMorarProperty {
  const today = new Date()
  const iso = (monthsFromNow: number, day = 15) => {
    const d = new Date(today.getFullYear(), today.getMonth() + monthsFromNow, day)
    return d.toISOString().slice(0, 10)
  }

  const entrada: PodeMorarInstallment[] = Array.from({ length: 12 }, (_, i) => ({
    number: i + 1,
    description: `Entrada ${i + 1}/12`,
    dueDate: iso(i - 6),
    amount: 2500,
    paidAmount: i < 7 ? 2500 : 0,
    paidOn: i < 7 ? iso(i - 6) : null,
    status: i < 7 ? 'paga' : i === 7 ? 'atrasada' : 'pendente',
    kind: 'entrada',
  }))

  const documentacao: PodeMorarInstallment[] = Array.from({ length: 4 }, (_, i) => ({
    number: i + 1,
    description: `Documentação ${i + 1}/4`,
    dueDate: iso(i + 1),
    amount: 1800,
    paidAmount: i === 0 ? 1800 : 0,
    paidOn: i === 0 ? iso(1) : null,
    status: i === 0 ? 'paga' : 'pendente',
    kind: 'documentacao',
  }))

  const financiamento: PodeMorarInstallment[] = Array.from({ length: 6 }, (_, i) => ({
    number: i + 1,
    description: `Parcela financiamento ${i + 1}/180`,
    dueDate: iso(i + 8),
    amount: 2100.5,
    paidAmount: 0,
    paidOn: null,
    status: 'pendente',
    kind: 'financiamento',
  }))

  return {
    source: 'pode_morar',
    contractCode,
    customerEmail: 'cliente@email.com',
    developmentName: 'Residencial Exemplo Direcional',
    propertyType: 'apartamento',
    builder: 'Grupo Direcional',
    block: 'Torre A',
    unit: '1204',
    city: 'Belo Horizonte',
    state: 'MG',
    neighborhood: 'Centro',
    address: 'Av. Exemplo',
    acquisitionDate: iso(-8),
    acquisitionValue: 320000,
    marketValue: 335000,
    downPayment: 30000,
    financedAmount: 280000,
    documentationAmount: 7200,
    expectedDeliveryDate: iso(18),
    constructionStatus: 'em_construcao',
    installments: [...entrada, ...documentacao, ...financiamento],
    syncedAt: new Date().toISOString(),
  }
}

function parseBrDate(value: string): string {
  const trimmed = value.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed
  const match = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (match) return `${match[3]}-${match[2]}-${match[1]}`
  const asDate = new Date(trimmed)
  if (!Number.isNaN(asDate.getTime())) return asDate.toISOString().slice(0, 10)
  throw new Error(`Data inválida: ${value}`)
}

function normalizeKind(raw: string): PodeMorarInstallmentKind {
  const value = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (value.includes('entrada')) return 'entrada'
  if (value.includes('document')) return 'documentacao'
  if (value.includes('financ')) return 'financiamento'
  if (value.includes('intermed')) return 'intermediaria'
  if (value.includes('anual')) return 'anual'
  if (value.includes('mensal')) return 'mensal'
  if (value.includes('extra')) return 'extraordinario'
  return 'parcelas'
}

function normalizeStatus(raw: string): PodeMorarInstallment['status'] {
  const value = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (value.includes('paga') || value.includes('quitad') || value.includes('pago')) return 'paga'
  if (value.includes('atras')) return 'atrasada'
  if (value.includes('cancel')) return 'cancelada'
  return 'pendente'
}

export function parsePodeMorarPayload(raw: string): PodeMorarProperty {
  const trimmed = raw.trim()
  if (!trimmed) throw new Error('Cole o JSON exportado do Pode Morar.')

  if (trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as PodeMorarProperty
    if (!parsed.developmentName || !Array.isArray(parsed.installments)) {
      throw new Error('JSON inválido: informe developmentName e installments[].')
    }
    return {
      ...parsed,
      source: 'pode_morar',
      acquisitionValue: Number(parsed.acquisitionValue || 0),
      marketValue: Number(parsed.marketValue ?? parsed.acquisitionValue ?? 0),
      installments: parsed.installments.map((item, index) => ({
        number: Number(item.number || index + 1),
        description: String(item.description || `Parcela ${index + 1}`),
        dueDate: parseBrDate(String(item.dueDate)),
        amount: Number(item.amount),
        paidAmount: Number(item.paidAmount ?? (item.status === 'paga' ? item.amount : 0)),
        paidOn: item.paidOn ? parseBrDate(String(item.paidOn)) : null,
        status: normalizeStatus(String(item.status || 'pendente')),
        kind: normalizeKind(String(item.kind || item.description || 'parcelas')),
      })),
    }
  }

  // Formato tabular: numero | descricao | vencimento | valor | status | tipo
  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length < 2) {
    throw new Error('Use JSON do Pode Morar ou uma tabela com cabeçalho e parcelas.')
  }

  const installments: PodeMorarInstallment[] = []
  for (const line of lines.slice(1)) {
    const cols = line.split(/[|;,\t]/).map((col) => col.trim())
    if (cols.length < 5) continue
    const amount = Number(cols[3].replace(/\./g, '').replace(',', '.'))
    const status = normalizeStatus(cols[4])
    installments.push({
      number: Number(cols[0]) || installments.length + 1,
      description: cols[1],
      dueDate: parseBrDate(cols[2]),
      amount,
      paidAmount: status === 'paga' ? amount : 0,
      paidOn: status === 'paga' ? parseBrDate(cols[2]) : null,
      status,
      kind: normalizeKind(cols[5] || cols[1]),
    })
  }

  if (installments.length === 0) {
    throw new Error('Nenhuma parcela encontrada na tabela.')
  }

  const total = installments.reduce((sum, item) => sum + item.amount, 0)
  return {
    source: 'pode_morar',
    contractCode: 'IMPORTADO',
    developmentName: 'Imóvel importado do Pode Morar',
    propertyType: 'apartamento',
    builder: 'Grupo Direcional',
    acquisitionValue: total,
    marketValue: total,
    installments,
    syncedAt: new Date().toISOString(),
  }
}

function groupLabel(kind: PodeMorarInstallmentKind) {
  const map: Record<PodeMorarInstallmentKind, string> = {
    entrada: 'Entrada',
    documentacao: 'Documentação',
    mensal: 'Mensais',
    intermediaria: 'Intermediárias',
    anual: 'Anuais',
    financiamento: 'Financiamento',
    extraordinario: 'Extraordinários',
    parcelas: 'Parcelas',
    outro: 'Outros',
  }
  return map[kind]
}

export async function importPodeMorarProperty(payload: PodeMorarProperty): Promise<Asset> {
  if (!payload.installments?.length) {
    throw new Error('O extrato precisa ter ao menos uma parcela.')
  }

  const name =
    payload.unit || payload.block
      ? `${payload.developmentName} · ${[payload.block, payload.unit].filter(Boolean).join(' · ')}`
      : payload.developmentName

  const paidTotal = payload.installments.reduce(
    (sum, item) => sum + Number(item.paidAmount ?? (item.status === 'paga' ? item.amount : 0)),
    0,
  )
  const downPayment = payload.downPayment ??
    payload.installments
      .filter((item) => item.kind === 'entrada')
      .reduce((sum, item) => sum + item.amount, 0)
  const documentationAmount = payload.documentationAmount ??
    payload.installments
      .filter((item) => item.kind === 'documentacao')
      .reduce((sum, item) => sum + item.amount, 0)
  const financedAmount = payload.financedAmount ??
    payload.installments
      .filter((item) => item.kind === 'financiamento')
      .reduce((sum, item) => sum + item.amount, 0)

  const asset = await createAsset({
    kind: 'property',
    name,
    description: `Importado do Pode Morar · contrato ${payload.contractCode}`,
    status: payload.constructionStatus || 'em_financiamento',
    acquisition_date: payload.acquisitionDate || null,
    acquisition_value: payload.acquisitionValue,
    market_value: payload.marketValue ?? payload.acquisitionValue,
    notes: [
      'Fonte: Pode Morar (Grupo Direcional)',
      payload.customerEmail ? `Cliente: ${payload.customerEmail}` : null,
      `Contrato: ${payload.contractCode}`,
      payload.syncedAt ? `Sync: ${payload.syncedAt}` : null,
    ]
      .filter(Boolean)
      .join('\n'),
    property: {
      development_name: payload.developmentName,
      property_type: payload.propertyType ?? 'apartamento',
      builder: payload.builder ?? 'Grupo Direcional',
      block: payload.block ?? null,
      unit: payload.unit ?? null,
      city: payload.city ?? null,
      state: payload.state ?? null,
      neighborhood: payload.neighborhood ?? null,
      address: payload.address ?? null,
      country: 'Brasil',
      expected_delivery_date: payload.expectedDeliveryDate ?? null,
      down_payment: downPayment,
      documentation_amount: documentationAmount,
      financed_amount: financedAmount,
      paid_to_builder: paidTotal,
      acquisition_mode: 'financiamento_construtora',
    },
  })

  const byKind = new Map<PodeMorarInstallmentKind, PodeMorarInstallment[]>()
  for (const installment of payload.installments) {
    const list = byKind.get(installment.kind) ?? []
    list.push(installment)
    byKind.set(installment.kind, list)
  }

  for (const [kind, items] of byKind) {
    const group = await createPaymentGroup({
      asset_id: asset.id,
      name: groupLabel(kind),
      kind,
      institution: 'Grupo Direcional / Pode Morar',
      notes: `Importado do contrato ${payload.contractCode}`,
    })

    for (const item of items) {
      const created = await createInstallment({
        asset_id: asset.id,
        payment_group_id: group.id,
        description: item.description,
        installment_number: item.number,
        original_amount: item.amount,
        current_amount: item.amount,
        due_date: item.dueDate,
      })

      const paid = Number(item.paidAmount ?? (item.status === 'paga' ? item.amount : 0))
      if (paid > 0) {
        await registerPayment({
          asset_id: asset.id,
          amount: paid,
          installment_id: created.id,
          payment_group_id: group.id,
          paid_on: item.paidOn || item.dueDate,
          is_extraordinary: false,
          payment_method: 'pode_morar',
          notes: 'Importado do Pode Morar',
        })
      }
    }
  }

  return asset
}

export function summarizePodeMorarProperty(payload: PodeMorarProperty) {
  const paid = payload.installments.reduce(
    (sum, item) => sum + Number(item.paidAmount ?? (item.status === 'paga' ? item.amount : 0)),
    0,
  )
  const scheduled = payload.installments.reduce((sum, item) => sum + Number(item.amount), 0)
  const pending = payload.installments.filter(
    (item) => item.status === 'pendente' || item.status === 'atrasada',
  ).length
  return {
    totalInstallments: payload.installments.length,
    paid,
    remaining: Math.max(0, scheduled - paid),
    scheduled,
    pending,
  }
}

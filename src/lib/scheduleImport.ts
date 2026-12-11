import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { moneyRound } from './money'
import { emptyDraftInstallment, type DraftInstallment } from '../types/propertyPricing'

GlobalWorkerOptions.workerSrc = pdfWorker

export type ImportPreviewRow = {
  rowNumber: number
  installmentNumber: number
  dueDate: string
  amount: number
  paidAmount: number
  paidDate: string
  description: string
  valid: boolean
  issues: string[]
}

function parseMoneyCell(raw: string): number {
  const cleaned = raw.trim().replace(/[R$\s]/gi, '')
  if (!cleaned) return 0
  if (cleaned.includes(',') && cleaned.includes('.')) {
    return moneyRound(Number(cleaned.replace(/\./g, '').replace(',', '.')))
  }
  if (cleaned.includes(',')) {
    return moneyRound(Number(cleaned.replace(',', '.')))
  }
  return moneyRound(Number(cleaned))
}

function parseDateCell(raw: string): string {
  const value = raw.trim()
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const br = value.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/)
  if (br) {
    const day = br[1].padStart(2, '0')
    const month = br[2].padStart(2, '0')
    return `${br[3]}-${month}-${day}`
  }
  const parsed = new Date(value)
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10)
  return ''
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
      continue
    }
    if ((char === ',' || char === ';' || char === '\t') && !inQuotes) {
      cells.push(current.trim())
      current = ''
      continue
    }
    current += char
  }
  cells.push(current.trim())
  return cells
}

function detectColumns(header: string[]) {
  const normalized = header.map((cell) =>
    cell.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, ''),
  )
  const find = (...keys: string[]) =>
    normalized.findIndex((cell) => keys.some((key) => cell.includes(key)))

  return {
    number: find('parcela', 'nº', 'numero', 'nro', '#'),
    due: find('vencimento', 'data', 'due'),
    amount: find('valor', 'amount', 'prestacao', 'parcela valor', 'total'),
    description: find('descricao', 'historico', 'obs', 'description'),
  }
}

function makeRow(partial: Omit<ImportPreviewRow, 'valid' | 'issues' | 'rowNumber'> & {
  rowNumber?: number
}): ImportPreviewRow {
  const issues: string[] = []
  if (!partial.dueDate) issues.push('Data inválida')
  if (!(partial.amount > 0)) issues.push('Valor inválido')
  if (!Number.isFinite(partial.installmentNumber) || partial.installmentNumber <= 0) {
    issues.push('Número inválido')
  }
  return {
    rowNumber: partial.rowNumber ?? partial.installmentNumber,
    installmentNumber: partial.installmentNumber,
    dueDate: partial.dueDate,
    amount: partial.amount,
    paidAmount: partial.paidAmount ?? 0,
    paidDate: partial.paidDate ?? '',
    description: partial.description,
    valid: issues.length === 0,
    issues,
  }
}

export function parseScheduleCsv(text: string): ImportPreviewRow[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (lines.length === 0) return []

  const firstCells = splitCsvLine(lines[0])
  const looksLikeHeader = firstCells.some((cell) =>
    /parcela|valor|venc|data|descr/i.test(cell),
  )
  const start = looksLikeHeader ? 1 : 0
  const cols = looksLikeHeader
    ? detectColumns(firstCells)
    : { number: 0, due: 1, amount: 2, description: 3 }

  const rows: ImportPreviewRow[] = []

  for (let i = start; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i])
    const installmentNumber =
      cols.number >= 0 ? Number(cells[cols.number] || rows.length + 1) : rows.length + 1
    const dueDate = cols.due >= 0 ? parseDateCell(cells[cols.due] || '') : ''
    const amount = cols.amount >= 0 ? parseMoneyCell(cells[cols.amount] || '') : 0
    const description =
      cols.description >= 0
        ? cells[cols.description] || `Parcela ${installmentNumber}`
        : `Parcela ${installmentNumber}`

    rows.push(
      makeRow({
        rowNumber: i + 1,
        installmentNumber: Number.isFinite(installmentNumber)
          ? installmentNumber
          : rows.length + 1,
        dueDate,
        amount,
        paidAmount: 0,
        paidDate: '',
        description,
      }),
    )
  }

  return rows
}

/**
 * Extrato estilo Direcional / construtora:
 * "Conf.Div Carnê / 1 de 25   R$ 1.596,27   R$ 1.819,71  Pago em:  Vencimento:   15/02/2027"
 */
function cleanExtratoDescription(raw: string): string {
  let description = raw.replace(/\s+/g, ' ').trim()
  description = description.replace(/^.*?---PAGE---\s*/i, '')
  description = description.replace(
    /^.*?\b((?:Sinal|Conf\.|FGTS|Financiamento|Intermedi[aá]ria|Anual|Entrada|Carn[eê]).+)$/i,
    '$1',
  )
  return description.trim()
}

export function parseConstrutoraExtrato(text: string): ImportPreviewRow[] {
  const cleaned = text
    .replace(/\u00a0/g, ' ')
    .replace(/fi\s*le:\/\//gi, 'file://')
    .replace(/---PAGE---/gi, ' ')
    .replace(/\d{1,2}\/\d{1,2}\/\d{2},\s*\d{1,2}:\d{2}\s*[AP]M/gi, ' ')
    .replace(/Extrato\s+file:\/\/\S+/gi, ' ')
    .replace(/\bSTATUS\b[\s\S]{0,120}?\bVALOR TOTAL\b/gi, ' ')
    .replace(/\s+/g, ' ')

  const money = String.raw`R\$\s*\d{1,3}(?:\.\d{3})*,\d{2}`
  const date = String.raw`\d{1,2}\/\d{1,2}\/\d{4}`
  // Nome curto antes de "/ N de M" (ex.: Conf.Div Carnê / 1 de 25)
  const pattern = new RegExp(
    String.raw`((?:Sinal(?:\s+CC\s+Client|\s+\d+)?|Conf\.Div\s+Carn[eê]|FGTS|Financiamento|[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9 .]{0,40}?)\/\s*\d+\s+de\s+\d+)\s+(${money})(?:\s+(${money}))?(?:\s+(${money}))?\s+Pago em:\s*(${date})?\s*Vencimento:\s*(${date})`,
    'gi',
  )

  const rows: ImportPreviewRow[] = []
  let match: RegExpExecArray | null
  let index = 0

  while ((match = pattern.exec(cleaned)) !== null) {
    index += 1
    const description = cleanExtratoDescription(match[1])
    const principal = parseMoneyCell(match[2])
    const second = match[3] ? parseMoneyCell(match[3]) : 0
    const third = match[4] ? parseMoneyCell(match[4]) : 0
    const paidDate = match[5] ? parseDateCell(match[5]) : ''
    const dueDate = parseDateCell(match[6] || '')

    // Com 3 valores: principal, pago, total. Com 2: principal, total.
    const total = third > 0 ? third : second > 0 ? second : principal
    const paidAmount = paidDate
      ? third > 0
        ? second
        : second > 0
          ? second
          : principal
      : 0

    const numberMatch = description.match(/\/\s*(\d+)\s+de\s+(\d+)/i)
    const installmentNumber = numberMatch ? Number(numberMatch[1]) : index

    rows.push(
      makeRow({
        rowNumber: index,
        installmentNumber,
        dueDate,
        amount: total > 0 ? total : principal,
        paidAmount,
        paidDate,
        description,
      }),
    )
  }

  return rows
}

/** Extrai parcelas de texto livre (txt/pdf) por padrões de data + valor. */
export function extractScheduleFromText(text: string): ImportPreviewRow[] {
  const construtora = parseConstrutoraExtrato(text)
  if (construtora.filter((row) => row.valid).length >= 1) return construtora

  const csvLike = parseScheduleCsv(text)
  if (csvLike.filter((row) => row.valid).length >= 2) return csvLike

  const rows: ImportPreviewRow[] = []
  const dateMoney =
    /(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{4}-\d{2}-\d{2}).{0,40}?(R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2}|\d+[.,]\d{2})/gi
  const moneyDate =
    /(R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2}|\d+[.,]\d{2}).{0,40}?(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{4}-\d{2}-\d{2})/gi

  let match: RegExpExecArray | null
  while ((match = dateMoney.exec(text)) !== null) {
    const dueDate = parseDateCell(match[1])
    const amount = parseMoneyCell(match[3])
    const installmentNumber = rows.length + 1
    rows.push(
      makeRow({
        installmentNumber,
        dueDate,
        amount,
        paidAmount: 0,
        paidDate: '',
        description: `Parcela ${installmentNumber}`,
      }),
    )
  }

  if (rows.length === 0) {
    while ((match = moneyDate.exec(text)) !== null) {
      const amount = parseMoneyCell(match[2])
      const dueDate = parseDateCell(match[3])
      const installmentNumber = rows.length + 1
      rows.push(
        makeRow({
          installmentNumber,
          dueDate,
          amount,
          paidAmount: 0,
          paidDate: '',
          description: `Parcela ${installmentNumber}`,
        }),
      )
    }
  }

  return rows
}

async function extractPdfText(file: File): Promise<string> {
  const data = new Uint8Array(await file.arrayBuffer())
  const doc = await getDocument({ data, useSystemFonts: true }).promise
  const parts: string[] = []

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber)
    const content = await page.getTextContent()
    const line = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
    parts.push(line)
  }

  return parts.join('\n')
}

export async function readScheduleDocument(file: File): Promise<{
  text: string
  rows: ImportPreviewRow[]
  source: 'csv' | 'text' | 'pdf'
}> {
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()

  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    throw new Error('Planilha Excel: salve como CSV, TXT ou PDF e importe novamente.')
  }

  if (name.endsWith('.pdf') || type.includes('pdf')) {
    const text = await extractPdfText(file)
    const rows = extractScheduleFromText(text)
    if (rows.filter((row) => row.valid).length === 0) {
      throw new Error(
        'Não foi possível extrair parcelas do PDF. Tente um CSV/TXT ou um extrato com datas e valores legíveis.',
      )
    }
    return { text, rows, source: 'pdf' }
  }

  const text = await file.text()
  if (name.endsWith('.csv') || type.includes('csv') || text.includes(';') || text.includes(',')) {
    const csvRows = parseScheduleCsv(text)
    if (csvRows.filter((row) => row.valid).length > 0) {
      return { text, rows: csvRows, source: 'csv' }
    }
  }

  const rows = extractScheduleFromText(text)
  if (rows.filter((row) => row.valid).length === 0) {
    throw new Error(
      'Nenhuma parcela encontrada. Use um arquivo com datas (DD/MM/AAAA) e valores (R$ 0.000,00).',
    )
  }
  return { text, rows, source: 'text' }
}

export function importRowsToDraftInstallments(rows: ImportPreviewRow[]): DraftInstallment[] {
  return rows
    .filter((row) => row.valid)
    .map((row, index) =>
      emptyDraftInstallment(index + 1, {
        dueDate: row.dueDate,
        originalAmount: row.amount,
        currentAmount: row.amount,
        paidAmount: row.paidAmount,
        paidDate: row.paidDate,
        status: row.paidAmount > 0 ? 'paga' : 'pendente',
        description: row.description,
      }),
    )
}

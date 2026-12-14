import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { formatCurrency } from './format'
import type { Account, Category, Transaction } from '../services/financeApi'

export type ExportTransactionsPdfInput = {
  transactions: Transaction[]
  accounts: Account[]
  categories: Category[]
  filters: {
    start: string
    end: string
    accountLabel: string
    categoryLabel: string
    typeLabel: string
  }
}

function formatFullDate(iso: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(`${iso}T12:00:00`))
}

function typeLabel(type: Transaction['type']) {
  return type === 'income' ? 'Receita' : 'Despesa'
}

export function exportTransactionsPdf(input: ExportTransactionsPdfInput) {
  const { transactions, accounts, categories, filters } = input
  const accountById = new Map(accounts.map((item) => [item.id, item.name]))
  const categoryById = new Map(categories.map((item) => [item.id, item.name]))

  const incomeTotal = transactions
    .filter((tx) => tx.type === 'income' && !tx.is_ignored)
    .reduce((sum, tx) => sum + Number(tx.amount), 0)
  const expenseTotal = transactions
    .filter((tx) => tx.type === 'expense' && !tx.is_ignored)
    .reduce((sum, tx) => sum + Number(tx.amount), 0)

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const marginX = 14

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(15, 23, 42)
  doc.text('Prisma Nexus', marginX, 18)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.setTextColor(51, 65, 85)
  doc.text('Extrato de transações', marginX, 26)

  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  const filterLines = [
    `Período: ${formatFullDate(filters.start)} a ${formatFullDate(filters.end)}`,
    `Carteira: ${filters.accountLabel}`,
    `Categoria: ${filters.categoryLabel}`,
    `Tipo: ${filters.typeLabel}`,
    `Gerado em: ${formatFullDate(new Date().toISOString().slice(0, 10))}`,
  ]
  filterLines.forEach((line, index) => {
    doc.text(line, marginX, 34 + index * 5)
  })

  doc.setFontSize(10)
  doc.setTextColor(15, 23, 42)
  doc.text(`Receitas: ${formatCurrency(incomeTotal)}`, marginX, 62)
  doc.text(`Despesas: ${formatCurrency(expenseTotal)}`, marginX, 68)
  doc.text(`Saldo: ${formatCurrency(incomeTotal - expenseTotal)}`, marginX, 74)

  const body = transactions.map((tx) => {
    const signed =
      tx.type === 'income' ? Number(tx.amount) : -Number(tx.amount)
    return [
      formatFullDate(tx.occurred_on),
      tx.description || '—',
      categoryById.get(tx.category_id) ?? '—',
      accountById.get(tx.account_id) ?? '—',
      typeLabel(tx.type),
      formatCurrency(signed),
    ]
  })

  autoTable(doc, {
    startY: 80,
    head: [['Data', 'Descrição', 'Categoria', 'Carteira', 'Tipo', 'Valor']],
    body:
      body.length > 0
        ? body
        : [['—', 'Nenhuma transação no filtro', '—', '—', '—', '—']],
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [14, 165, 233],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 48 },
      2: { cellWidth: 32 },
      3: { cellWidth: 28 },
      4: { cellWidth: 20 },
      5: { cellWidth: 28, halign: 'right' },
    },
    margin: { left: marginX, right: marginX },
  })

  const stamp = new Date().toISOString().slice(0, 10)
  doc.save(`prisma-transacoes-${filters.start}_${filters.end}_${stamp}.pdf`)
}

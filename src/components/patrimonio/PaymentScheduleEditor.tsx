import { FileUp, Info, Plus, Trash2, Wand2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  AMORTIZATION_LABEL,
  CORRECTION_INDEX_LABEL,
  DOCUMENTATION_CATEGORIES,
  generateSchedule,
  lastDueDateISO,
  summarizeSchedule,
  type AmortizationMethod,
  type CorrectionIndex,
  type PaymentFrequency,
} from '../../lib/amortization'
import { moneyRound, moneySub } from '../../lib/money'
import { PAYMENT_METHODS } from '../../lib/financeOptions'
import {
  importRowsToDraftInstallments,
  readScheduleDocument,
  type ImportPreviewRow,
} from '../../lib/scheduleImport'
import { formatCurrency, formatDate } from '../../lib/format'
import {
  emptyDraftInstallment,
  type DraftInstallment,
  type DraftSchedule,
} from '../../types/propertyPricing'
import { MoneyInput } from '../ui/MoneyInput'
import { FieldLabel, fieldClass } from './FormSection'

type PaymentScheduleEditorProps = {
  value: DraftSchedule
  onChange: (next: DraftSchedule) => void
  title: string
  info?: string
  showCategory?: boolean
  /** Oculta o campo agregado "Valor já pago" (ex.: cronograma de entrada). */
  hideAggregatePaid?: boolean
  allowRemove?: boolean
  onRemove?: () => void
}

export function PaymentScheduleEditor({
  value,
  onChange,
  title,
  info,
  showCategory,
  hideAggregatePaid = false,
  allowRemove,
  onRemove,
}: PaymentScheduleEditorProps) {
  const [mode, setMode] = useState<'auto' | 'manual' | 'import'>(
    value.calculationMode === 'import' ? 'import' : value.calculationMode === 'auto' ? 'auto' : 'manual',
  )
  const [preview, setPreview] = useState<DraftInstallment[] | null>(null)
  const [importRows, setImportRows] = useState<ImportPreviewRow[] | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  const totals = useMemo(() => {
    const original = moneyRound(
      value.installments.reduce((sum, item) => sum + item.originalAmount, 0),
    )
    const paid = moneyRound(value.installments.reduce((sum, item) => sum + item.paidAmount, 0))
    return { original, paid, remaining: Math.max(0, moneySub(original, paid)) }
  }, [value.installments])

  const remaining = hideAggregatePaid
    ? Math.max(0, moneySub(value.originalAmount, totals.paid))
    : Math.max(0, moneySub(value.originalAmount, value.paidAmount))

  const patch = (partial: Partial<DraftSchedule>) => onChange({ ...value, ...partial })

  const patchInstallment = (localId: string, partial: Partial<DraftInstallment>) => {
    onChange({
      ...value,
      installments: value.installments.map((item) =>
        item.localId === localId ? { ...item, ...partial } : item,
      ),
    })
  }

  const generatePreview = () => {
    setMessage(null)
    const fromFixed =
      value.installmentAmount > 0 && value.installmentCount > 0
        ? moneyRound(value.installmentAmount * value.installmentCount)
        : 0
    const principal =
      remaining > 0 ? remaining : value.originalAmount > 0 ? value.originalAmount : fromFixed
    if (!(principal > 0) || !(value.installmentCount > 0) || !value.firstDueDate) {
      setMessage(
        'Informe o valor total (ou valor da parcela), a quantidade de parcelas e o primeiro vencimento.',
      )
      return
    }
    if (value.hasInterest && !(value.interestRate > 0) && value.amortizationMethod !== 'fixas') {
      setMessage('Informe a taxa de juros ou escolha parcelas fixas sem juros.')
      return
    }

    const generated = generateSchedule({
      method: value.hasInterest ? value.amortizationMethod : 'fixas',
      principal,
      count: value.installmentCount,
      firstDue: value.firstDueDate,
      frequency: value.frequency,
      interestRate: value.hasInterest ? value.interestRate : 0,
      interestPeriod: value.interestPeriod,
      installmentAmount: value.installmentAmount || undefined,
      description: value.name,
    })

    const rows = generated.map((item) =>
      emptyDraftInstallment(item.installmentNumber, {
        dueDate: item.dueDate,
        originalAmount: item.originalAmount,
        interestAmount: item.interestAmount,
        currentAmount: item.currentAmount,
        description: item.description,
      }),
    )
    setPreview(rows)
  }

  const confirmPreview = () => {
    if (!preview) return
    const summary = summarizeSchedule(
      preview.map((item) => ({
        installmentNumber: item.installmentNumber,
        dueDate: item.dueDate,
        originalAmount: item.originalAmount,
        interestAmount: item.interestAmount,
        principalAmount: item.originalAmount - item.interestAmount,
        currentAmount: item.currentAmount,
        description: item.description,
      })),
    )
    onChange({
      ...value,
      calculationMode: 'auto',
      installments: preview,
      previewConfirmed: true,
      lastDueDate: summary.lastDue,
      installmentCount: preview.length,
    })
    setPreview(null)
    setMode('manual')
    setMessage('Cronograma gerado. Você pode editar parcelas individualmente antes de salvar.')
  }

  const addManualRow = () => {
    const number = value.installments.length + 1
    onChange({
      ...value,
      calculationMode: 'manual',
      installments: [
        ...value.installments,
        emptyDraftInstallment(number, {
          description: `${value.name} ${number}`,
        }),
      ],
    })
  }

  const onImportFile = async (file: File) => {
    setMessage(null)
    setImporting(true)
    try {
      const result = await readScheduleDocument(file)
      if (result.rows.length === 0) throw new Error('Nenhuma linha encontrada no arquivo.')
      setImportRows(result.rows)
      setMessage(
        result.source === 'csv'
          ? 'Arquivo estruturado lido. Confira as parcelas antes de confirmar.'
          : 'Documento analisado automaticamente. Confira as parcelas extraídas antes de confirmar.',
      )
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Falha ao importar')
    } finally {
      setImporting(false)
    }
  }

  const confirmImport = () => {
    if (!importRows) return
    const valid = importRowsToDraftInstallments(importRows)
    if (valid.length === 0) {
      setMessage('Nenhuma linha válida para importar.')
      return
    }
    const total = moneyRound(valid.reduce((sum, item) => sum + item.originalAmount, 0))
    const paid = moneyRound(valid.reduce((sum, item) => sum + item.paidAmount, 0))
    onChange({
      ...value,
      calculationMode: 'import',
      installments: valid,
      installmentCount: valid.length,
      originalAmount: total > 0 ? total : value.originalAmount,
      paidAmount: paid,
      firstDueDate: valid[0]?.dueDate || value.firstDueDate,
      lastDueDate: valid[valid.length - 1]?.dueDate || '',
      previewConfirmed: true,
    })
    setImportRows(null)
    setMode('manual')
    setMessage(`${valid.length} parcelas importadas. Revise antes de salvar.`)
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line-soft bg-elevated/25 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-semibold text-snow">{title}</h4>
          {info && (
            <span className="group relative inline-flex">
              <button
                type="button"
                className="rounded-full p-0.5 text-fog transition hover:text-baby"
                aria-label={`Informações: ${title}`}
              >
                <Info className="h-3.5 w-3.5" />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 w-56 -translate-x-1/2 rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-fog opacity-0 shadow-xl transition group-hover:opacity-100 group-focus-within:opacity-100"
              >
                {info}
              </span>
            </span>
          )}
        </div>
        {allowRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-rose-300 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remover
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <FieldLabel label="Valor total contratado">
          <MoneyInput
            value={value.originalAmount}
            onChange={(amount) => patch({ originalAmount: amount })}
          />
        </FieldLabel>
        {!hideAggregatePaid && (
          <FieldLabel label="Valor já pago">
            <MoneyInput
              value={value.paidAmount}
              onChange={(amount) => patch({ paidAmount: amount })}
            />
          </FieldLabel>
        )}
        <FieldLabel label="Saldo restante">
          <input readOnly value={formatCurrency(remaining)} className={`${fieldClass} opacity-80`} />
        </FieldLabel>
        {showCategory && (
          <FieldLabel label="Categoria">
            <select
              value={value.category}
              onChange={(event) => patch({ category: event.target.value })}
              className={fieldClass}
            >
              {DOCUMENTATION_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </FieldLabel>
        )}
        <FieldLabel label="Forma de pagamento">
          <select
            value={value.paymentMethod}
            onChange={(event) => patch({ paymentMethod: event.target.value })}
            className={fieldClass}
          >
            <option value="">Selecione</option>
            {PAYMENT_METHODS.map((method) => (
              <option key={method.id} value={method.id}>
                {method.label}
              </option>
            ))}
          </select>
        </FieldLabel>
        <FieldLabel label="Nome do cronograma">
          <input
            value={value.name}
            onChange={(event) => patch({ name: event.target.value })}
            className={fieldClass}
          />
        </FieldLabel>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['auto', 'Gerar automaticamente'],
            ['manual', 'Cadastrar manualmente'],
            ['import', 'Importar'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              mode === id ? 'bg-sky/20 text-baby' : 'border border-line-soft text-fog'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'auto' && (
        <div className="space-y-3 rounded-xl border border-line-soft bg-panel/40 p-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FieldLabel label="Qtd. parcelas">
              <input
                type="number"
                min="1"
                value={value.installmentCount || ''}
                onChange={(event) =>
                  patch({ installmentCount: Number(event.target.value || 0) })
                }
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="1º vencimento">
              <input
                type="date"
                value={value.firstDueDate}
                onChange={(event) => patch({ firstDueDate: event.target.value })}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Frequência">
              <select
                value={value.frequency}
                onChange={(event) =>
                  patch({ frequency: event.target.value as PaymentFrequency })
                }
                className={fieldClass}
              >
                <option value="mensal">Mensal</option>
                <option value="bimestral">Bimestral</option>
                <option value="trimestral">Trimestral</option>
                <option value="semestral">Semestral</option>
                <option value="anual">Anual</option>
              </select>
            </FieldLabel>
            <FieldLabel label="Valor da parcela (opcional)">
              <MoneyInput
                value={value.installmentAmount}
                onChange={(amount) => patch({ installmentAmount: amount })}
              />
            </FieldLabel>
            <FieldLabel label="Sistema de amortização">
              <select
                value={value.amortizationMethod}
                onChange={(event) =>
                  patch({ amortizationMethod: event.target.value as AmortizationMethod })
                }
                className={fieldClass}
              >
                {(Object.keys(AMORTIZATION_LABEL) as AmortizationMethod[]).map((key) => (
                  <option key={key} value={key}>
                    {AMORTIZATION_LABEL[key]}
                  </option>
                ))}
              </select>
            </FieldLabel>
          </div>

          <label className="flex items-center gap-2 text-sm text-cloud">
            <input
              type="checkbox"
              checked={value.hasInterest}
              onChange={(event) => patch({ hasInterest: event.target.checked })}
            />
            Possui juros remuneratórios
          </label>
          {value.hasInterest && (
            <div className="grid gap-3 sm:grid-cols-3">
              <FieldLabel label="Taxa (%)">
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={value.interestRate || ''}
                  onChange={(event) => patch({ interestRate: Number(event.target.value || 0) })}
                  className={fieldClass}
                />
              </FieldLabel>
              <FieldLabel label="Periodicidade">
                <select
                  value={value.interestPeriod}
                  onChange={(event) =>
                    patch({
                      interestPeriod: event.target.value as DraftSchedule['interestPeriod'],
                    })
                  }
                  className={fieldClass}
                >
                  <option value="mensal">Ao mês</option>
                  <option value="anual">Ao ano</option>
                </select>
              </FieldLabel>
              <FieldLabel label="Tipo">
                <select
                  value={value.interestType}
                  onChange={(event) =>
                    patch({
                      interestType: event.target.value as DraftSchedule['interestType'],
                    })
                  }
                  className={fieldClass}
                >
                  <option value="composto">Compostos</option>
                  <option value="simples">Simples</option>
                </select>
              </FieldLabel>
            </div>
          )}

          <label className="flex items-center gap-2 text-sm text-cloud">
            <input
              type="checkbox"
              checked={value.hasCorrection}
              onChange={(event) => patch({ hasCorrection: event.target.checked })}
            />
            Possui correção monetária
          </label>
          {value.hasCorrection && (
            <div className="grid gap-3 sm:grid-cols-3">
              <FieldLabel label="Índice">
                <select
                  value={value.correctionIndex}
                  onChange={(event) =>
                    patch({ correctionIndex: event.target.value as CorrectionIndex })
                  }
                  className={fieldClass}
                >
                  {(Object.keys(CORRECTION_INDEX_LABEL) as CorrectionIndex[]).map((key) => (
                    <option key={key} value={key}>
                      {CORRECTION_INDEX_LABEL[key]}
                    </option>
                  ))}
                </select>
              </FieldLabel>
              {value.correctionIndex === 'outro' && (
                <FieldLabel label="Nome do índice">
                  <input
                    value={value.correctionLabel}
                    onChange={(event) => patch({ correctionLabel: event.target.value })}
                    className={fieldClass}
                  />
                </FieldLabel>
              )}
              <FieldLabel label="Início da correção">
                <input
                  type="date"
                  value={value.correctionStartDate}
                  onChange={(event) => patch({ correctionStartDate: event.target.value })}
                  className={fieldClass}
                />
              </FieldLabel>
            </div>
          )}
          {value.hasCorrection && (
            <p className="text-[11px] text-fog">
              Índices futuros (INCC/IPCA etc.) não são projetados como valor exato. Use o valor do
              boleto/demonstrativo quando disponível — ele prevalece sobre a projeção.
            </p>
          )}

          <button
            type="button"
            onClick={generatePreview}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-sky/20 px-4 text-sm text-baby"
          >
            <Wand2 className="h-4 w-4" />
            Gerar prévia do cronograma
          </button>
        </div>
      )}

      {mode === 'import' && (
        <div className="space-y-3 rounded-xl border border-line-soft bg-panel/40 p-3">
          <p className="text-xs text-fog">
            Envie CSV, TXT, PDF ou similar. O sistema lê o documento, identifica datas e valores e
            monta a prévia das parcelas para você conferir.
          </p>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line-soft bg-elevated/40 px-3 py-2 text-sm text-cloud">
            <FileUp className="h-4 w-4" />
            {importing ? 'Analisando documento...' : 'Selecionar arquivo'}
            <input
              type="file"
              accept=".csv,.txt,.pdf,text/csv,text/plain,application/pdf"
              disabled={importing}
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void onImportFile(file)
                event.target.value = ''
              }}
            />
          </label>
        </div>
      )}

      {mode === 'manual' && (
        <button
          type="button"
          onClick={addManualRow}
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-line-soft px-3 text-xs text-cloud"
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar parcela
        </button>
      )}

      {preview && (
        <PreviewTable
          title="Prévia do cronograma"
          rows={preview}
          onConfirm={confirmPreview}
          onCancel={() => setPreview(null)}
          onChangeRow={(localId, partial) =>
            setPreview((prev) =>
              prev
                ? prev.map((item) => (item.localId === localId ? { ...item, ...partial } : item))
                : prev,
            )
          }
        />
      )}

      {importRows && (
        <div className="space-y-2 rounded-xl border border-sky/30 bg-sky/5 p-3">
          <p className="text-sm font-medium text-snow">Conferência da importação</p>
          <div className="max-h-56 overflow-auto">
            <table className="min-w-full text-left text-xs">
              <thead className="text-fog">
                <tr>
                  <th className="px-2 py-1">#</th>
                  <th className="px-2 py-1">Descrição</th>
                  <th className="px-2 py-1">Vencimento</th>
                  <th className="px-2 py-1">Valor</th>
                  <th className="px-2 py-1">Status</th>
                </tr>
              </thead>
              <tbody>
                {importRows.map((row) => (
                  <tr key={row.rowNumber} className="border-t border-line-soft">
                    <td className="px-2 py-1 text-fog">{row.rowNumber}</td>
                    <td className="max-w-[12rem] truncate px-2 py-1 text-snow" title={row.description}>
                      {row.description || `Parcela ${row.installmentNumber}`}
                    </td>
                    <td className="px-2 py-1 text-fog">
                      {row.dueDate ? formatDate(row.dueDate) : '—'}
                    </td>
                    <td className="px-2 py-1 text-cloud">{formatCurrency(row.amount)}</td>
                    <td className="px-2 py-1">
                      {!row.valid ? (
                        <span className="text-rose-300">{row.issues.join(', ')}</span>
                      ) : row.paidAmount > 0 ? (
                        <span className="text-emerald-300">Paga</span>
                      ) : (
                        <span className="text-amber-200">Pendente</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={confirmImport}
              className="h-9 rounded-xl bg-sky/20 px-3 text-xs text-baby"
            >
              Confirmar importação
            </button>
            <button
              type="button"
              onClick={() => setImportRows(null)}
              className="h-9 rounded-xl border border-line-soft px-3 text-xs text-fog"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {value.installments.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3 text-xs text-fog">
            <span>Parcelas: {value.installments.length}</span>
            <span>Total: {formatCurrency(totals.original)}</span>
            <span>Pago: {formatCurrency(totals.paid)}</span>
            <span>Saldo: {formatCurrency(totals.remaining)}</span>
            {value.firstDueDate && value.installmentCount > 0 && (
              <span>
                Último venc.:{' '}
                {formatDate(
                  value.lastDueDate ||
                    lastDueDateISO(value.firstDueDate, value.installmentCount, value.frequency),
                )}
              </span>
            )}
          </div>
          <div className="max-h-72 overflow-auto rounded-xl border border-line-soft">
            <table className="min-w-full text-left text-xs">
              <thead className="bg-elevated/60 text-fog">
                <tr>
                  <th className="px-2 py-2">Nº</th>
                  <th className="px-2 py-2">Vencimento</th>
                  <th className="px-2 py-2">Valor</th>
                  <th className="px-2 py-2">Pago</th>
                  <th className="px-2 py-2">Valor amortizado</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody>
                {value.installments.map((item) => {
                  const isPaid = item.status === 'paga' || item.paidAmount > 0
                  return (
                    <tr key={item.localId} className="border-t border-line-soft">
                      <td className="px-2 py-1.5 text-snow">{item.installmentNumber}</td>
                      <td className="px-2 py-1.5">
                        <input
                          type="date"
                          value={item.dueDate}
                          onChange={(event) =>
                            patchInstallment(item.localId, { dueDate: event.target.value })
                          }
                          className="h-8 w-[9.5rem] rounded-lg border border-line-soft bg-panel px-2"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <MoneyInput
                          value={item.originalAmount}
                          onChange={(amount) =>
                            patchInstallment(item.localId, {
                              originalAmount: amount,
                              currentAmount: amount,
                              paidAmount:
                                item.status === 'paga' && item.paidAmount > 0
                                  ? item.paidAmount
                                  : item.paidAmount,
                            })
                          }
                          className="h-8 w-28 rounded-lg border border-line-soft bg-panel px-2 text-xs"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="checkbox"
                          checked={isPaid}
                          onChange={(event) => {
                            const checked = event.target.checked
                            patchInstallment(item.localId, {
                              status: checked ? 'paga' : 'pendente',
                              paidAmount: checked
                                ? item.paidAmount > 0
                                  ? item.paidAmount
                                  : item.originalAmount || item.currentAmount
                                : 0,
                              paidDate: checked
                                ? item.paidDate || new Date().toISOString().slice(0, 10)
                                : '',
                            })
                          }}
                          className="h-4 w-4 accent-sky"
                          aria-label={`Parcela ${item.installmentNumber} paga`}
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        {isPaid ? (
                          <MoneyInput
                            value={item.paidAmount}
                            onChange={(amount) =>
                              patchInstallment(item.localId, {
                                paidAmount: amount,
                                status:
                                  amount <= 0
                                    ? 'pendente'
                                    : amount >= (item.originalAmount || item.currentAmount)
                                      ? 'paga'
                                      : 'parcial',
                              })
                            }
                            className="h-8 w-28 rounded-lg border border-line-soft bg-panel px-2 text-xs"
                          />
                        ) : (
                          <span className="text-fog">—</span>
                        )}
                      </td>
                      <td className="px-2 py-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...value,
                              installments: value.installments.filter(
                                (row) => row.localId !== item.localId,
                              ),
                            })
                          }
                          className="text-rose-300"
                          aria-label="Excluir parcela"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {message && <p className="text-xs text-baby">{message}</p>}
    </div>
  )
}

function PreviewTable({
  title,
  rows,
  onConfirm,
  onCancel,
  onChangeRow,
}: {
  title: string
  rows: DraftInstallment[]
  onConfirm: () => void
  onCancel: () => void
  onChangeRow: (localId: string, partial: Partial<DraftInstallment>) => void
}) {
  const summary = summarizeSchedule(
    rows.map((item) => ({
      installmentNumber: item.installmentNumber,
      dueDate: item.dueDate,
      originalAmount: item.originalAmount,
      interestAmount: item.interestAmount,
      principalAmount: item.originalAmount - item.interestAmount,
      currentAmount: item.currentAmount,
      description: item.description,
    })),
  )

  return (
    <div className="space-y-2 rounded-xl border border-sky/30 bg-sky/5 p-3">
      <p className="text-sm font-medium text-snow">{title}</p>
      <div className="flex flex-wrap gap-3 text-xs text-fog">
        <span>{summary.count} parcelas</span>
        <span>Total {formatCurrency(summary.totalOriginal)}</span>
        <span>Juros est. {formatCurrency(summary.totalInterest)}</span>
        <span>
          {summary.firstDue ? formatDate(summary.firstDue) : '—'} →{' '}
          {summary.lastDue ? formatDate(summary.lastDue) : '—'}
        </span>
      </div>
      <div className="max-h-52 overflow-auto">
        <table className="min-w-full text-left text-xs">
          <thead className="text-fog">
            <tr>
              <th className="px-2 py-1">Nº</th>
              <th className="px-2 py-1">Vencimento</th>
              <th className="px-2 py-1">Valor</th>
              <th className="px-2 py-1">Juros</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.localId} className="border-t border-line-soft">
                <td className="px-2 py-1 text-snow">{item.installmentNumber}</td>
                <td className="px-2 py-1">
                  <input
                    type="date"
                    value={item.dueDate}
                    onChange={(event) => onChangeRow(item.localId, { dueDate: event.target.value })}
                    className="h-8 rounded-lg border border-line-soft bg-panel px-2"
                  />
                </td>
                <td className="px-2 py-1">
                  <MoneyInput
                    value={item.originalAmount}
                    onChange={(amount) =>
                      onChangeRow(item.localId, {
                        originalAmount: amount,
                        currentAmount: amount,
                      })
                    }
                    className="h-8 w-28 rounded-lg border border-line-soft bg-panel px-2 text-xs"
                  />
                </td>
                <td className="px-2 py-1 text-fog">{formatCurrency(item.interestAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onConfirm}
          className="h-9 rounded-xl bg-sky/20 px-3 text-xs text-baby"
        >
          Confirmar cronograma
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="h-9 rounded-xl border border-line-soft px-3 text-xs text-fog"
        >
          Cancelar
        </button>
      </div>
    </div>
  )
}

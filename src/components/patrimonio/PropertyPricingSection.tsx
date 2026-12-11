import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DOCUMENTATION_CATEGORIES } from '../../lib/amortization'
import {
  FINANCIAL_INSTITUTIONS,
  institutionLabelFromSelection,
  resolveInstitutionSelection,
} from '../../lib/financeOptions'
import { moneyRound, moneySub } from '../../lib/money'
import { formatCurrency } from '../../lib/format'
import {
  emptyDraftSchedule,
  summarizeDraftInstallments,
  type DraftSchedule,
  type PropertyPricingDraft,
} from '../../types/propertyPricing'
import { MoneyInput } from '../ui/MoneyInput'
import { FieldLabel, FormSection, fieldClass } from './FormSection'
import { PaymentScheduleEditor } from './PaymentScheduleEditor'

type PropertyPricingSectionProps = {
  value: PropertyPricingDraft
  onChange: (next: PropertyPricingDraft) => void
  builderName?: string
}

export function PropertyPricingSection({
  value,
  onChange,
  builderName,
}: PropertyPricingSectionProps) {
  const composition = value.composition
  const sinal = composition.downPaymentSettled ? 0 : composition.downPaymentPaid
  const downPaymentBalance = Math.max(
    0,
    moneySub(moneySub(composition.totalDownPayment, sinal), composition.fgtsAmount),
  )
  const downPaymentFromRows = summarizeDraftInstallments(value.downPayment.installments)
  const downPaymentScheduleAmount =
    downPaymentFromRows.originalAmount > 0
      ? downPaymentFromRows.originalAmount
      : downPaymentBalance > 0
        ? downPaymentBalance
        : value.downPayment.originalAmount

  const patchDownPayment = (downPayment: DraftSchedule) => {
    const summary = summarizeDraftInstallments(downPayment.installments)
    const nextAmount =
      summary.originalAmount > 0 ? summary.originalAmount : downPayment.originalAmount
    onChange({
      ...value,
      composition: {
        ...composition,
        // Se a composição ainda não tem valor de entrada, aproveita o total importado/gerado.
        totalDownPayment:
          composition.totalDownPayment > 0 ? composition.totalDownPayment : nextAmount,
      },
      downPayment: {
        ...downPayment,
        originalAmount: nextAmount,
        paidAmount: summary.paidAmount,
        installmentCount: summary.installmentCount || downPayment.installmentCount,
        firstDueDate: summary.firstDueDate || downPayment.firstDueDate,
        lastDueDate: summary.lastDueDate || downPayment.lastDueDate,
      },
    })
  }

  const institutionState = resolveInstitutionSelection(value.financing.institution)
  const [institutionSelected, setInstitutionSelected] = useState(
    institutionState.selected || '',
  )
  const [institutionCustom, setInstitutionCustom] = useState(institutionState.custom)

  const patchComposition = (partial: Partial<PropertyPricingDraft['composition']>) => {
    const nextComposition = { ...composition, ...partial }
    if (builderName) nextComposition.builder = builderName

    if (partial.downPaymentSettled === true) {
      nextComposition.downPaymentPaid = nextComposition.totalDownPayment
    }
    if (partial.downPaymentSettled === false && composition.downPaymentSettled) {
      nextComposition.downPaymentPaid = 0
    }
    if (nextComposition.downPaymentSettled && partial.totalDownPayment !== undefined) {
      nextComposition.downPaymentPaid = partial.totalDownPayment
    }

    onChange({
      ...value,
      composition: nextComposition,
      downPayment: {
        ...value.downPayment,
        originalAmount: nextComposition.totalDownPayment,
        paidAmount: nextComposition.downPaymentSettled
          ? nextComposition.totalDownPayment
          : nextComposition.downPaymentPaid,
      },
      financing: {
        ...value.financing,
        originalAmount:
          partial.financingAmount !== undefined
            ? partial.financingAmount
            : value.financing.originalAmount,
      },
    })
  }

  const documentationTotal = useMemo(
    () =>
      moneyRound(
        value.documentationItems.reduce((sum, item) => sum + item.originalAmount, 0),
      ),
    [value.documentationItems],
  )

  const addDocumentationItem = () => {
    const category = DOCUMENTATION_CATEGORIES[0]
    onChange({
      ...value,
      documentationItems: [
        ...value.documentationItems,
        emptyDraftSchedule('documentacao', category.label, {
          category: category.id,
        }),
      ],
    })
  }

  const setInstitution = (selected: string, custom = institutionCustom) => {
    setInstitutionSelected(selected)
    if (selected !== 'outra') setInstitutionCustom('')
    onChange({
      ...value,
      financing: {
        ...value.financing,
        institution: institutionLabelFromSelection(selected, custom),
      },
    })
  }

  return (
    <div className="space-y-4">
      <FormSection
        title="1. Composição do valor do imóvel"
        info="A aquisição deve fechar com entrada + financiamento. O FGTS reduz o saldo da entrada a parcelar e não entra de novo na soma da composição."
      >
        <FieldLabel label="Valor de aquisição *">
          <MoneyInput
            required
            value={composition.acquisitionValue}
            onChange={(amount) => patchComposition({ acquisitionValue: amount })}
          />
        </FieldLabel>
        <FieldLabel label="Valor total da entrada">
          <MoneyInput
            value={composition.totalDownPayment}
            onChange={(amount) => patchComposition({ totalDownPayment: amount })}
          />
        </FieldLabel>
        <FieldLabel label="FGTS utilizado">
          <MoneyInput
            value={composition.fgtsAmount}
            onChange={(amount) => patchComposition({ fgtsAmount: amount })}
          />
        </FieldLabel>
        <FieldLabel label="Valor financiado">
          <MoneyInput
            value={composition.financingAmount}
            onChange={(amount) => patchComposition({ financingAmount: amount })}
          />
        </FieldLabel>

        <div className="flex h-10 items-center gap-3 sm:col-span-2 lg:col-span-3">
          <span className="text-xs text-fog">Entrada Quitada / Paga à Vista</span>
          <button
            type="button"
            role="switch"
            aria-checked={composition.downPaymentSettled}
            aria-label="Entrada quitada ou paga à vista"
            onClick={() =>
              patchComposition({ downPaymentSettled: !composition.downPaymentSettled })
            }
            className={`relative h-6 w-11 shrink-0 rounded-full transition ${
              composition.downPaymentSettled ? 'bg-sky' : 'bg-mist'
            }`}
          >
            <span
              className={`absolute top-1 h-4 w-4 rounded-full bg-snow transition ${
                composition.downPaymentSettled ? 'left-6' : 'left-1'
              }`}
            />
          </button>
        </div>

        {!composition.downPaymentSettled && (
          <FieldLabel label="Sinal">
            <MoneyInput
              value={composition.downPaymentPaid}
              onChange={(amount) => patchComposition({ downPaymentPaid: amount })}
            />
          </FieldLabel>
        )}
        <FieldLabel label="Construtora" className="sm:col-span-2 lg:col-span-3">
          <input
            readOnly
            value={builderName || composition.builder || 'Informe na seção Dados do imóvel'}
            className={`${fieldClass} opacity-80`}
          />
        </FieldLabel>
      </FormSection>

      {!composition.downPaymentSettled && (
        <FormSection
          title="2. Entrada e parcelas da construtora"
          info={`Saldo a parcelar = entrada − sinal − FGTS. Atual: ${formatCurrency(downPaymentBalance)}.`}
        >
          <div className="sm:col-span-2 lg:col-span-3">
            <PaymentScheduleEditor
              title="Cronograma da entrada"
              info={
                downPaymentFromRows.installmentCount > 0
                  ? `Parcelas no cronograma: ${formatCurrency(downPaymentScheduleAmount)}. Saldo da composição: ${formatCurrency(downPaymentBalance)}.`
                  : `Saldo a parcelar: ${formatCurrency(downPaymentBalance)} (entrada − sinal − FGTS).`
              }
              hideAggregatePaid
              value={{
                ...value.downPayment,
                originalAmount: downPaymentScheduleAmount,
                paidAmount: downPaymentFromRows.paidAmount,
              }}
              onChange={patchDownPayment}
            />
          </div>
        </FormSection>
      )}

      <FormSection
        title="3. Documentação e taxas cartoriais"
        info="Cadastre ITBI, registro, escritura e outras despesas com cronogramas independentes da entrada e do financiamento."
      >
        <div className="sm:col-span-2 lg:col-span-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-fog">
              Total documentação: {formatCurrency(documentationTotal)}
            </p>
            <button
              type="button"
              onClick={addDocumentationItem}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-sky/20 px-3 text-xs text-baby"
            >
              <Plus className="h-3.5 w-3.5" />
              Adicionar despesa
            </button>
          </div>
          {value.documentationItems.length === 0 ? (
            <p className="text-xs text-fog">Nenhuma despesa de documentação cadastrada.</p>
          ) : (
            value.documentationItems.map((item, index) => (
              <PaymentScheduleEditor
                key={item.localId}
                title={item.name || `Despesa ${index + 1}`}
                showCategory
                allowRemove
                onRemove={() =>
                  onChange({
                    ...value,
                    documentationItems: value.documentationItems.filter(
                      (row) => row.localId !== item.localId,
                    ),
                  })
                }
                value={item}
                onChange={(nextItem) =>
                  onChange({
                    ...value,
                    documentationItems: value.documentationItems.map((row) =>
                      row.localId === item.localId ? nextItem : row,
                    ),
                  })
                }
              />
            ))
          )}
        </div>
      </FormSection>

      <FormSection
        title="4. Financiamento bancário"
        info="Informe a instituição e o cronograma. Você pode gerar parcelas, cadastrar manualmente ou importar um documento."
      >
        <FieldLabel label="Instituição financeira">
          <select
            value={institutionSelected}
            onChange={(event) => setInstitution(event.target.value)}
            className={fieldClass}
          >
            <option value="">Selecione</option>
            {FINANCIAL_INSTITUTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </FieldLabel>
        {institutionSelected === 'outra' && (
          <FieldLabel label="Nome da instituição">
            <input
              value={institutionCustom}
              onChange={(event) => {
                setInstitutionCustom(event.target.value)
                setInstitution('outra', event.target.value)
              }}
              placeholder="Digite o nome"
              className={fieldClass}
            />
          </FieldLabel>
        )}
        <FieldLabel label="Nº do contrato">
          <input
            value={value.financing.contractNumber}
            onChange={(event) =>
              onChange({
                ...value,
                financing: { ...value.financing, contractNumber: event.target.value },
              })
            }
            className={fieldClass}
          />
        </FieldLabel>
        <FieldLabel label="Data de contratação">
          <input
            type="date"
            value={value.financing.contractDate}
            onChange={(event) =>
              onChange({
                ...value,
                financing: { ...value.financing, contractDate: event.target.value },
              })
            }
            className={fieldClass}
          />
        </FieldLabel>
        <FieldLabel label="FGTS na aquisição (referência)">
          <input
            readOnly
            value={formatCurrency(composition.fgtsAmount)}
            className={`${fieldClass} opacity-80`}
          />
        </FieldLabel>
        <div className="sm:col-span-2 lg:col-span-3">
          <PaymentScheduleEditor
            title="Cronograma do financiamento"
            value={{
              ...value.financing,
              originalAmount: composition.financingAmount || value.financing.originalAmount,
            }}
            onChange={(financing) =>
              onChange({
                ...value,
                composition: {
                  ...composition,
                  financingAmount: financing.originalAmount,
                },
                financing,
              })
            }
          />
        </div>
      </FormSection>

      <label className="flex items-center gap-2 text-sm text-cloud">
        <input
          type="checkbox"
          checked={value.generateOnSave}
          onChange={(event) => onChange({ ...value, generateOnSave: event.target.checked })}
        />
        Persistir os cronogramas ao salvar o imóvel
      </label>
    </div>
  )
}

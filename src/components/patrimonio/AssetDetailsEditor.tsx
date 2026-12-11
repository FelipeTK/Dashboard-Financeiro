import { useEffect, useState, type FormEvent } from 'react'
import { updateAsset, updateAssetDetails } from '../../services/assetsApi'
import type { Asset } from '../../types/patrimonio'
import { MoneyInput } from '../ui/MoneyInput'
import { AddressFields } from './AddressFields'
import { FieldLabel, FormSection, areaClass, fieldClass } from './FormSection'

type AssetDetailsEditorProps = {
  asset: Asset
  details: Record<string, unknown> | null
  onSaved: () => Promise<void> | void
}

function str(value: unknown) {
  return value == null ? '' : String(value)
}

function num(value: unknown) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

export function AssetDetailsEditor({ asset, details, onSaved }: AssetDetailsEditorProps) {
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [base, setBase] = useState({
    name: asset.name,
    status: asset.status,
    description: asset.description ?? '',
    notes: asset.notes ?? '',
    acquisition_date: asset.acquisition_date ?? '',
    acquisition_value: Number(asset.acquisition_value ?? 0),
    market_value: Number(asset.market_value ?? 0),
  })
  const [fields, setFields] = useState<Record<string, string>>({})
  const [money, setMoney] = useState<Record<string, number>>({})

  useEffect(() => {
    setBase({
      name: asset.name,
      status: asset.status,
      description: asset.description ?? '',
      notes: asset.notes ?? '',
      acquisition_date: asset.acquisition_date ?? '',
      acquisition_value: Number(asset.acquisition_value ?? 0),
      market_value: Number(asset.market_value ?? 0),
    })
    const next: Record<string, string> = {}
    const nextMoney: Record<string, number> = {}
    for (const [key, value] of Object.entries(details ?? {})) {
      if (key === 'asset_id' || key === 'user_id') continue
      if (
        [
          'down_payment',
          'down_payment_paid',
          'fgts_amount',
          'financed_amount',
          'paid_to_builder',
          'documentation_amount',
          'documentation_paid',
          'financing_installment_value',
          'installment_value',
          'financing_interest_rate',
        ].includes(key)
      ) {
        nextMoney[key] = num(value)
        continue
      }
      next[key] = str(value)
    }
    setFields(next)
    setMoney(nextMoney)
  }, [asset, details])

  const setField = (key: string, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }))
  }

  const setMoneyField = (key: string, value: number) => {
    setMoney((prev) => ({ ...prev, [key]: value }))
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await updateAsset(asset.id, {
        name: base.name.trim(),
        status: base.status,
        description: base.description.trim() || null,
        notes: base.notes.trim() || null,
        acquisition_date: base.acquisition_date || null,
        acquisition_value: base.acquisition_value,
        market_value: base.market_value,
      })

      const parsed: Record<string, unknown> = { ...money }
      for (const [key, value] of Object.entries(fields)) {
        if (value === '') {
          parsed[key] = null
          continue
        }
        if (
          [
            'bedrooms',
            'bathrooms',
            'parking_spots',
            'manufacture_year',
            'model_year',
            'mileage',
            'installment_count',
            'down_payment_installments',
            'documentation_installments',
            'financing_installments',
          ].includes(key)
        ) {
          parsed[key] = Number(value)
          continue
        }
        if (['built_area', 'private_area'].includes(key)) {
          parsed[key] = Number(value)
          continue
        }
        parsed[key] = value
      }

      await updateAssetDetails(asset, parsed)
      setMessage('Informações salvas.')
      await onSaved()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao salvar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-snow">Editar informações</p>
        {message && <p className="text-xs text-baby">{message}</p>}
      </div>

      {asset.kind === 'property' ? (
        <>
          <FormSection title="Dados do imóvel" info="Identificação e características principais do imóvel.">
            <FieldLabel label="Nome do imóvel">
              <input
                required
                value={base.name}
                onChange={(event) => setBase((prev) => ({ ...prev, name: event.target.value }))}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Status">
              <select
                value={base.status}
                onChange={(event) => setBase((prev) => ({ ...prev, status: event.target.value }))}
                className={fieldClass}
              >
                {statusOptions(asset.kind).map((option) => (
                  <option key={option} value={option}>
                    {option.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </FieldLabel>
            <FieldLabel label="Tipo de imóvel">
              <select
                value={fields.property_type ?? 'apartamento'}
                onChange={(event) => setField('property_type', event.target.value)}
                className={fieldClass}
              >
                <option value="apartamento">Apartamento</option>
                <option value="casa">Casa</option>
                <option value="terreno">Terreno</option>
                <option value="sala_comercial">Sala comercial</option>
                <option value="outro">Outro</option>
              </select>
            </FieldLabel>
            {(fields.property_type ?? 'apartamento') === 'apartamento' && (
              <>
                <FieldLabel label="Bloco / torre">
                  <input
                    value={fields.block ?? ''}
                    onChange={(event) => setField('block', event.target.value)}
                    className={fieldClass}
                  />
                </FieldLabel>
                <FieldLabel label="Unidade">
                  <input
                    value={fields.unit ?? ''}
                    onChange={(event) => setField('unit', event.target.value)}
                    className={fieldClass}
                  />
                </FieldLabel>
              </>
            )}
            <FieldLabel label="Data de aquisição">
              <input
                type="date"
                value={base.acquisition_date}
                onChange={(event) =>
                  setBase((prev) => ({ ...prev, acquisition_date: event.target.value }))
                }
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Empreendimento">
              <input
                value={fields.development_name ?? ''}
                onChange={(event) => setField('development_name', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Construtora">
              <input
                value={fields.builder ?? ''}
                onChange={(event) => setField('builder', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
          </FormSection>

          <FormSection title="Localização">
            <AddressFields
              value={{
                country: fields.country ?? 'Brasil',
                state: fields.state ?? '',
                city: fields.city ?? '',
                neighborhood: fields.neighborhood ?? '',
                address: fields.address ?? '',
                street_number: fields.street_number ?? '',
                zip_code: fields.zip_code ?? '',
              }}
              onChange={(next) =>
                setFields((prev) => ({
                  ...prev,
                  country: next.country,
                  state: next.state,
                  city: next.city,
                  neighborhood: next.neighborhood,
                  address: next.address,
                  street_number: next.street_number,
                  zip_code: next.zip_code,
                }))
              }
            />
          </FormSection>

          <FormSection
            title="Composição do valor"
            info="Cronogramas detalhados (entrada, documentação e financiamento) ficam na aba Pagamentos."
          >
            <FieldLabel label="Valor de aquisição">
              <MoneyInput
                value={base.acquisition_value}
                onChange={(value) => setBase((prev) => ({ ...prev, acquisition_value: value }))}
              />
            </FieldLabel>
            <FieldLabel label="Entrada total">
              <MoneyInput
                value={money.down_payment ?? 0}
                onChange={(value) => setMoneyField('down_payment', value)}
              />
            </FieldLabel>
            <FieldLabel label="Sinal">
              <MoneyInput
                value={money.down_payment_paid ?? 0}
                onChange={(value) => setMoneyField('down_payment_paid', value)}
              />
            </FieldLabel>
            <FieldLabel label="FGTS">
              <MoneyInput
                value={money.fgts_amount ?? 0}
                onChange={(value) => setMoneyField('fgts_amount', value)}
              />
            </FieldLabel>
            <FieldLabel label="Valor financiado">
              <MoneyInput
                value={money.financed_amount ?? 0}
                onChange={(value) => setMoneyField('financed_amount', value)}
              />
            </FieldLabel>
            <FieldLabel label="Documentação (total)">
              <MoneyInput
                value={money.documentation_amount ?? 0}
                onChange={(value) => setMoneyField('documentation_amount', value)}
              />
            </FieldLabel>
            <FieldLabel label="Documentação já paga">
              <MoneyInput
                value={money.documentation_paid ?? 0}
                onChange={(value) => setMoneyField('documentation_paid', value)}
              />
            </FieldLabel>
            <FieldLabel label="Instituição financeira">
              <input
                value={fields.financial_institution ?? ''}
                onChange={(event) => setField('financial_institution', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Nº contrato financiamento">
              <input
                value={fields.financing_contract_number ?? ''}
                onChange={(event) => setField('financing_contract_number', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Data contratação">
              <input
                type="date"
                value={fields.financing_contract_date ?? ''}
                onChange={(event) => setField('financing_contract_date', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Forma de aquisição">
              <select
                value={fields.acquisition_mode ?? ''}
                onChange={(event) => setField('acquisition_mode', event.target.value)}
                className={fieldClass}
              >
                <option value="">Selecione</option>
                <option value="avista">À vista</option>
                <option value="parcelado">Parcelado</option>
                <option value="financiamento_bancario">Financiamento bancário</option>
                <option value="financiamento_construtora">Financiamento construtora</option>
              </select>
            </FieldLabel>
          </FormSection>

          <FormSection title="Características">
            <FieldLabel label="Quartos">
              <input
                type="number"
                min="0"
                value={fields.bedrooms ?? ''}
                onChange={(event) => setField('bedrooms', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Banheiros">
              <input
                type="number"
                min="0"
                value={fields.bathrooms ?? ''}
                onChange={(event) => setField('bathrooms', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Vagas">
              <input
                type="number"
                min="0"
                value={fields.parking_spots ?? ''}
                onChange={(event) => setField('parking_spots', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Área construída (m²)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={fields.built_area ?? ''}
                onChange={(event) => setField('built_area', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Área privativa (m²)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={fields.private_area ?? ''}
                onChange={(event) => setField('private_area', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Entrega prevista">
              <input
                type="date"
                value={fields.expected_delivery_date ?? ''}
                onChange={(event) => setField('expected_delivery_date', event.target.value)}
                className={fieldClass}
              />
            </FieldLabel>
          </FormSection>

          <FormSection title="Descrição">
            <FieldLabel label="Descrição" className="sm:col-span-2 lg:col-span-3">
              <textarea
                value={base.description}
                onChange={(event) =>
                  setBase((prev) => ({ ...prev, description: event.target.value }))
                }
                className={areaClass}
              />
            </FieldLabel>
            <FieldLabel label="Observações" className="sm:col-span-2 lg:col-span-3">
              <textarea
                value={base.notes}
                onChange={(event) => setBase((prev) => ({ ...prev, notes: event.target.value }))}
                className={areaClass}
              />
            </FieldLabel>
          </FormSection>
        </>
      ) : (
        <>
          <FormSection title="Dados gerais">
            <FieldLabel label="Nome">
              <input
                required
                value={base.name}
                onChange={(event) => setBase((prev) => ({ ...prev, name: event.target.value }))}
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Status">
              <select
                value={base.status}
                onChange={(event) => setBase((prev) => ({ ...prev, status: event.target.value }))}
                className={fieldClass}
              >
                {statusOptions(asset.kind).map((option) => (
                  <option key={option} value={option}>
                    {option.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </FieldLabel>
            <FieldLabel label="Data de aquisição">
              <input
                type="date"
                value={base.acquisition_date}
                onChange={(event) =>
                  setBase((prev) => ({ ...prev, acquisition_date: event.target.value }))
                }
                className={fieldClass}
              />
            </FieldLabel>
            <FieldLabel label="Valor de aquisição">
              <MoneyInput
                value={base.acquisition_value}
                onChange={(value) => setBase((prev) => ({ ...prev, acquisition_value: value }))}
              />
            </FieldLabel>
            <FieldLabel label="Valor de mercado">
              <MoneyInput
                value={base.market_value}
                onChange={(value) => setBase((prev) => ({ ...prev, market_value: value }))}
              />
            </FieldLabel>
          </FormSection>

          {asset.kind === 'vehicle' && (
            <FormSection title="Veículo">
              <TextField label="Marca" value={fields.brand} onChange={(v) => setField('brand', v)} />
              <TextField label="Modelo" value={fields.model} onChange={(v) => setField('model', v)} />
              <TextField label="Versão" value={fields.version} onChange={(v) => setField('version', v)} />
              <TextField
                label="Ano fabricação"
                value={fields.manufacture_year}
                onChange={(v) => setField('manufacture_year', v)}
                type="number"
              />
              <TextField
                label="Ano modelo"
                value={fields.model_year}
                onChange={(v) => setField('model_year', v)}
                type="number"
              />
              <TextField label="Cor" value={fields.color} onChange={(v) => setField('color', v)} />
              <TextField label="Placa" value={fields.plate} onChange={(v) => setField('plate', v)} />
              <TextField
                label="Quilometragem"
                value={fields.mileage}
                onChange={(v) => setField('mileage', v)}
                type="number"
              />
              <TextField label="Chassi" value={fields.chassis} onChange={(v) => setField('chassis', v)} />
              <FieldLabel label="Entrada">
                <MoneyInput
                  value={money.down_payment ?? 0}
                  onChange={(value) => setMoneyField('down_payment', value)}
                />
              </FieldLabel>
              <FieldLabel label="Financiado">
                <MoneyInput
                  value={money.financed_amount ?? 0}
                  onChange={(value) => setMoneyField('financed_amount', value)}
                />
              </FieldLabel>
              <TextField
                label="Instituição"
                value={fields.financial_institution}
                onChange={(v) => setField('financial_institution', v)}
              />
              <TextField
                label="Qtd. parcelas"
                value={fields.installment_count}
                onChange={(v) => setField('installment_count', v)}
                type="number"
              />
              <FieldLabel label="Valor parcela">
                <MoneyInput
                  value={money.installment_value ?? 0}
                  onChange={(value) => setMoneyField('installment_value', value)}
                />
              </FieldLabel>
              <TextField
                label="1ª parcela"
                value={fields.first_due_date}
                onChange={(v) => setField('first_due_date', v)}
                type="date"
              />
              <TextField
                label="Quitação prevista"
                value={fields.expected_payoff_date}
                onChange={(v) => setField('expected_payoff_date', v)}
                type="date"
              />
            </FormSection>
          )}

          {asset.kind === 'household' && (
            <FormSection title="Móvel / eletrodoméstico">
              <TextField
                label="Categoria"
                value={fields.category}
                onChange={(v) => setField('category', v)}
              />
              <TextField label="Marca" value={fields.brand} onChange={(v) => setField('brand', v)} />
              <TextField label="Modelo" value={fields.model} onChange={(v) => setField('model', v)} />
              <TextField
                label="Localização"
                value={fields.location}
                onChange={(v) => setField('location', v)}
              />
              <TextField
                label="Conservação"
                value={fields.condition}
                onChange={(v) => setField('condition', v)}
              />
              <TextField
                label="Nº de série"
                value={fields.serial_number}
                onChange={(v) => setField('serial_number', v)}
              />
              <TextField
                label="Garantia até"
                value={fields.warranty_until}
                onChange={(v) => setField('warranty_until', v)}
                type="date"
              />
            </FormSection>
          )}

          {asset.kind === 'other' && (
            <FormSection title="Outros bens">
              <TextField
                label="Categoria"
                value={fields.category}
                onChange={(v) => setField('category', v)}
              />
              <TextField
                label="Conservação"
                value={fields.condition}
                onChange={(v) => setField('condition', v)}
              />
            </FormSection>
          )}

          <FormSection title="Descrição">
            <FieldLabel label="Descrição" className="sm:col-span-2 lg:col-span-3">
              <textarea
                value={base.description}
                onChange={(event) =>
                  setBase((prev) => ({ ...prev, description: event.target.value }))
                }
                className={areaClass}
              />
            </FieldLabel>
            <FieldLabel label="Observações" className="sm:col-span-2 lg:col-span-3">
              <textarea
                value={base.notes}
                onChange={(event) => setBase((prev) => ({ ...prev, notes: event.target.value }))}
                className={areaClass}
              />
            </FieldLabel>
          </FormSection>
        </>
      )}

      <button
        type="submit"
        disabled={saving}
        className="h-10 rounded-xl bg-sky/20 px-4 text-sm font-medium text-baby disabled:opacity-50"
      >
        {saving ? 'Salvando...' : 'Salvar informações'}
      </button>
    </form>
  )
}

function TextField({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string
  value?: string
  onChange: (value: string) => void
  type?: string
}) {
  return (
    <FieldLabel label={label}>
      <input
        type={type}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        className={fieldClass}
      />
    </FieldLabel>
  )
}

function statusOptions(kind: Asset['kind']) {
  if (kind === 'property') {
    return ['em_construcao', 'em_financiamento', 'quitado', 'alugado', 'vendido', 'ativo']
  }
  if (kind === 'vehicle') {
    return ['proprio', 'financiado', 'quitado', 'vendido', 'ativo']
  }
  return ['ativo', 'quitado', 'vendido']
}

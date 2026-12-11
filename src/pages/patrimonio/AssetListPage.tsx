import { motion } from 'framer-motion'
import { Building2, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { StateBlock } from '../../components/financeiro/StateBlock'
import {
  AssetImagePicker,
  type PendingImage,
} from '../../components/patrimonio/AssetImagePicker'
import { BuilderIntegrationModal } from '../../components/patrimonio/BuilderIntegrationModal'
import { AddressFields } from '../../components/patrimonio/AddressFields'
import { FieldLabel, FormSection, areaClass, fieldClass } from '../../components/patrimonio/FormSection'
import { PropertyPricingSection } from '../../components/patrimonio/PropertyPricingSection'
import { FormModal } from '../../components/ui/FormModal'
import { MoneyInput } from '../../components/ui/MoneyInput'
import { useAsyncData } from '../../hooks/useAsyncData'
import { formatCurrency, formatDate } from '../../lib/format'
import { moneyRound } from '../../lib/money'
import {
  createAsset,
  listAssets,
  savePropertyPricingSchedules,
  uploadPendingAssetImages,
} from '../../services/assetsApi'
import {
  ASSET_KIND_LABEL,
  ASSET_KIND_PATH,
  type AssetKind,
} from '../../types/patrimonio'
import {
  emptyPropertyPricingDraft,
  prepareScheduleForPersist,
  type PropertyPricingDraft,
} from '../../types/propertyPricing'

type AssetListPageProps = {
  kind: AssetKind
}

const emptyPropertyForm = {
  name: '',
  property_type: 'apartamento',
  block: '',
  unit: '',
  acquisition_date: '',
  status: 'em_financiamento',
  development_name: '',
  builder: '',
  country: 'Brasil',
  city: '',
  state: '',
  neighborhood: '',
  address: '',
  street_number: '',
  zip_code: '',
  acquisition_mode: 'financiamento_construtora',
  description: '',
}

const emptyGenericForm = {
  name: '',
  description: '',
  status: 'ativo',
  acquisition_date: '',
  acquisition_value: 0,
  market_value: 0,
  brand: '',
  model: '',
  category: '',
}

export function AssetListPage({ kind }: AssetListPageProps) {
  const { data, error, loading, reload } = useAsyncData(() => listAssets(kind), [kind])
  const [openForm, setOpenForm] = useState(false)
  const [openBuilders, setOpenBuilders] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [images, setImages] = useState<PendingImage[]>([])
  const [propertyForm, setPropertyForm] = useState(emptyPropertyForm)
  const [pricing, setPricing] = useState<PropertyPricingDraft>(emptyPropertyPricingDraft())
  const [form, setForm] = useState(emptyGenericForm)

  const path = ASSET_KIND_PATH[kind]
  const isProperty = kind === 'property'

  const resetForms = () => {
    setPropertyForm(emptyPropertyForm)
    setPricing(emptyPropertyPricingDraft())
    setForm({ ...emptyGenericForm, status: kind === 'property' ? 'em_financiamento' : 'ativo' })
    setImages([])
  }

  const onCreate = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      if (isProperty) {
        if (images.length < 1) {
          throw new Error('Adicione pelo menos 1 foto do imóvel.')
        }
        const documentationTotal = moneyRound(
          pricing.documentationItems.reduce((sum, item) => sum + item.originalAmount, 0),
        )
        const asset = await createAsset({
          kind,
          name: propertyForm.name,
          description: propertyForm.description,
          status: propertyForm.status,
          acquisition_date: propertyForm.acquisition_date || null,
          acquisition_value: pricing.composition.acquisitionValue,
          market_value: pricing.composition.acquisitionValue,
          property: {
            property_type: propertyForm.property_type,
            block: propertyForm.block || null,
            unit: propertyForm.unit || null,
            development_name: propertyForm.development_name || null,
            builder: propertyForm.builder || null,
            country: propertyForm.country || 'Brasil',
            city: propertyForm.city || null,
            state: propertyForm.state || null,
            neighborhood: propertyForm.neighborhood || null,
            address: propertyForm.address || null,
            street_number: propertyForm.street_number || null,
            zip_code: propertyForm.zip_code || null,
            down_payment: pricing.composition.totalDownPayment,
            down_payment_paid: pricing.composition.downPaymentSettled
              ? pricing.composition.totalDownPayment
              : pricing.composition.downPaymentPaid,
            documentation_amount: documentationTotal,
            documentation_paid: moneyRound(
              pricing.documentationItems.reduce((sum, item) => sum + item.paidAmount, 0),
            ),
            financed_amount: pricing.composition.financingAmount,
            fgts_amount: pricing.composition.fgtsAmount,
            down_payment_installments: pricing.downPayment.installments.length || null,
            documentation_installments: pricing.documentationItems.reduce(
              (sum, item) => sum + item.installments.length,
              0,
            ) || null,
            financing_installments: pricing.financing.installments.length || null,
            financing_installment_value:
              pricing.financing.installments[0]?.currentAmount || null,
            first_installment_date:
              pricing.downPayment.firstDueDate ||
              pricing.financing.firstDueDate ||
              pricing.downPayment.installments[0]?.dueDate ||
              null,
            financial_institution: pricing.financing.institution || null,
            acquisition_mode: propertyForm.acquisition_mode || null,
            financing_contract_number: pricing.financing.contractNumber || null,
            financing_contract_date: pricing.financing.contractDate || null,
            financing_interest_rate: pricing.financing.hasInterest
              ? pricing.financing.interestRate
              : null,
            financing_amortization_method: pricing.financing.amortizationMethod || null,
          },
        })

        await uploadPendingAssetImages(
          asset.id,
          images.map((item) => item.file),
        )

        if (pricing.generateOnSave) {
          const sinal = pricing.composition.downPaymentSettled
            ? 0
            : pricing.composition.downPaymentPaid
          const downPaymentBalance = Math.max(
            0,
            moneyRound(
              pricing.composition.totalDownPayment -
                sinal -
                pricing.composition.fgtsAmount,
            ),
          )

          const downPaymentSchedule =
            !pricing.composition.downPaymentSettled
              ? prepareScheduleForPersist(pricing.downPayment, downPaymentBalance)
              : null

          const documentationSchedules = pricing.documentationItems
            .map((item) => prepareScheduleForPersist(item))
            .filter((item): item is NonNullable<typeof item> => item != null)

          const financingSchedule = prepareScheduleForPersist(
            pricing.financing,
            pricing.composition.financingAmount,
          )

          const schedules = [
            ...(downPaymentSchedule ? [downPaymentSchedule] : []),
            ...documentationSchedules,
            ...(financingSchedule ? [financingSchedule] : []),
          ]
          if (schedules.length > 0) {
            await savePropertyPricingSchedules(asset.id, schedules)
          }
        }
      } else {
        const asset = await createAsset({
          kind,
          name: form.name,
          description: form.description,
          status: form.status,
          acquisition_date: form.acquisition_date || null,
          acquisition_value: form.acquisition_value,
          market_value: form.market_value || form.acquisition_value,
          vehicle:
            kind === 'vehicle'
              ? {
                  brand: form.brand || null,
                  model: form.model || null,
                }
              : undefined,
          household:
            kind === 'household'
              ? {
                  category: form.category || null,
                  brand: form.brand || null,
                  model: form.model || null,
                }
              : undefined,
          other:
            kind === 'other'
              ? {
                  category: form.category || null,
                }
              : undefined,
        })
        if (images.length > 0) {
          await uploadPendingAssetImages(
            asset.id,
            images.map((item) => item.file),
          )
        }
      }

      setOpenForm(false)
      resetForms()
      setMessage('Bem cadastrado.')
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao cadastrar')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="pb-12">
      <PageHeader
        eyebrow="Patrimônio"
        title={ASSET_KIND_LABEL[kind]}
        description="Cadastre, acompanhe valores e pagamentos deste tipo de bem."
        showPeriodPicker={false}
      />

      <StateBlock loading={loading} error={error} />
      {message && (
        <p className="mb-4 rounded-xl border border-sky/20 bg-sky/10 px-3 py-2 text-sm text-baby">
          {message}
        </p>
      )}

      {!loading && !error && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-end gap-2">
            {isProperty && (
              <button
                type="button"
                onClick={() => setOpenBuilders(true)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-line-soft bg-panel px-4 text-sm font-medium text-cloud"
              >
                <Building2 className="h-4 w-4" />
                Integrar construtora
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpenForm(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-sky/20 px-4 text-sm font-medium text-baby"
            >
              <Plus className="h-4 w-4" />
              Novo cadastro
            </button>
          </div>

          <BuilderIntegrationModal open={openBuilders} onClose={() => setOpenBuilders(false)} />

          <FormModal
            open={openForm}
            onClose={() => setOpenForm(false)}
            title={`Novo · ${ASSET_KIND_LABEL[kind]}`}
            eyebrow="Patrimônio"
            maxWidthClassName={isProperty ? 'max-w-4xl' : 'max-w-3xl'}
          >
            <form onSubmit={onCreate} className="space-y-4">
              {isProperty ? (
                <>
                  <FormSection title="Dados do imóvel">
                    <FieldLabel label="Nome do imóvel">
                      <input
                        required
                        value={propertyForm.name}
                        onChange={(event) =>
                          setPropertyForm((prev) => ({ ...prev, name: event.target.value }))
                        }
                        className={fieldClass}
                      />
                    </FieldLabel>
                    <FieldLabel label="Tipo de imóvel">
                      <select
                        value={propertyForm.property_type}
                        onChange={(event) =>
                          setPropertyForm((prev) => ({
                            ...prev,
                            property_type: event.target.value,
                          }))
                        }
                        className={fieldClass}
                      >
                        <option value="apartamento">Apartamento</option>
                        <option value="casa">Casa</option>
                        <option value="terreno">Terreno</option>
                        <option value="sala_comercial">Sala comercial</option>
                        <option value="outro">Outro</option>
                      </select>
                    </FieldLabel>
                    {propertyForm.property_type === 'apartamento' && (
                      <>
                        <FieldLabel label="Bloco / torre">
                          <input
                            value={propertyForm.block}
                            onChange={(event) =>
                              setPropertyForm((prev) => ({ ...prev, block: event.target.value }))
                            }
                            className={fieldClass}
                          />
                        </FieldLabel>
                        <FieldLabel label="Unidade">
                          <input
                            value={propertyForm.unit}
                            onChange={(event) =>
                              setPropertyForm((prev) => ({ ...prev, unit: event.target.value }))
                            }
                            className={fieldClass}
                          />
                        </FieldLabel>
                      </>
                    )}
                    <FieldLabel label="Data de aquisição">
                      <input
                        type="date"
                        value={propertyForm.acquisition_date}
                        onChange={(event) =>
                          setPropertyForm((prev) => ({
                            ...prev,
                            acquisition_date: event.target.value,
                          }))
                        }
                        className={fieldClass}
                      />
                    </FieldLabel>
                    <FieldLabel label="Empreendimento">
                      <input
                        value={propertyForm.development_name}
                        onChange={(event) =>
                          setPropertyForm((prev) => ({
                            ...prev,
                            development_name: event.target.value,
                          }))
                        }
                        className={fieldClass}
                      />
                    </FieldLabel>
                    <FieldLabel label="Construtora">
                      <input
                        value={propertyForm.builder}
                        onChange={(event) =>
                          setPropertyForm((prev) => ({ ...prev, builder: event.target.value }))
                        }
                        placeholder="Ex.: Grupo Direcional"
                        className={fieldClass}
                      />
                    </FieldLabel>
                  </FormSection>

                  <FormSection title="Localização">
                    <AddressFields
                      value={{
                        country: propertyForm.country,
                        state: propertyForm.state,
                        city: propertyForm.city,
                        neighborhood: propertyForm.neighborhood,
                        address: propertyForm.address,
                        street_number: propertyForm.street_number,
                        zip_code: propertyForm.zip_code,
                      }}
                      onChange={(next) =>
                        setPropertyForm((prev) => ({
                          ...prev,
                          ...next,
                        }))
                      }
                    />
                  </FormSection>

                  <PropertyPricingSection
                    value={pricing}
                    onChange={setPricing}
                    builderName={propertyForm.builder}
                  />

                  <FormSection title="Descrição">
                    <FieldLabel label="Descrição" className="sm:col-span-2 lg:col-span-3">
                      <textarea
                        value={propertyForm.description}
                        onChange={(event) =>
                          setPropertyForm((prev) => ({
                            ...prev,
                            description: event.target.value,
                          }))
                        }
                        className={areaClass}
                      />
                    </FieldLabel>
                  </FormSection>

                  <div className="rounded-2xl border border-line-soft bg-elevated/30 p-4">
                    <AssetImagePicker files={images} onChange={setImages} maxFiles={20} />
                  </div>
                </>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <input
                    required
                    value={form.name}
                    onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                    placeholder="Nome"
                    className={fieldClass}
                  />
                  <input
                    type="date"
                    value={form.acquisition_date}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, acquisition_date: event.target.value }))
                    }
                    className={fieldClass}
                  />
                  <MoneyInput
                    value={form.acquisition_value}
                    onChange={(value) =>
                      setForm((prev) => ({ ...prev, acquisition_value: value }))
                    }
                    placeholder="Valor de aquisição"
                  />
                  <MoneyInput
                    value={form.market_value}
                    onChange={(value) => setForm((prev) => ({ ...prev, market_value: value }))}
                    placeholder="Valor de mercado"
                  />
                  {(kind === 'vehicle' || kind === 'household') && (
                    <>
                      <input
                        value={form.brand}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, brand: event.target.value }))
                        }
                        placeholder="Marca"
                        className={fieldClass}
                      />
                      <input
                        value={form.model}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, model: event.target.value }))
                        }
                        placeholder="Modelo"
                        className={fieldClass}
                      />
                    </>
                  )}
                  {(kind === 'household' || kind === 'other') && (
                    <input
                      value={form.category}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, category: event.target.value }))
                      }
                      placeholder="Categoria"
                      className={fieldClass}
                    />
                  )}
                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, description: event.target.value }))
                    }
                    placeholder="Descrição / observações"
                    className={`${areaClass} sm:col-span-2`}
                  />
                  <div className="sm:col-span-2 lg:col-span-3">
                    <AssetImagePicker
                      files={images}
                      onChange={setImages}
                      maxFiles={20}
                      hint="Opcional: até 20 fotos (arrastar, colar ou selecionar)."
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="h-10 w-full rounded-xl bg-sky/20 text-sm font-medium text-baby disabled:opacity-50"
              >
                {saving ? 'Salvando...' : 'Salvar'}
              </button>
            </form>
          </FormModal>

          {(data ?? []).length === 0 ? (
            <StateBlock
              empty
              emptyTitle="Nenhum item"
              emptyDescription="Cadastre o primeiro bem nesta categoria."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {(data ?? []).map((asset, index) => (
                <motion.div
                  key={asset.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.03 }}
                >
                  <Link
                    to={`/patrimonio/${path}/${asset.id}`}
                    className="block rounded-2xl border border-line-soft bg-elevated/45 p-4 transition hover:border-sky/35"
                  >
                    <div className="mb-3 flex h-28 items-center justify-center overflow-hidden rounded-xl bg-mist/40">
                      {asset.cover_image_url ? (
                        <img
                          src={asset.cover_image_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-xs uppercase tracking-wide text-fog">Sem capa</span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-snow">{asset.name}</p>
                    <p className="text-xs capitalize text-fog">
                      {asset.status.replaceAll('_', ' ')}
                    </p>
                    <div className="mt-3 flex justify-between text-xs">
                      <span className="text-cloud">
                        {formatCurrency(Number(asset.market_value))}
                      </span>
                      <span className="text-fog">
                        {asset.acquisition_date
                          ? formatDate(asset.acquisition_date)
                          : 'Sem data'}
                      </span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

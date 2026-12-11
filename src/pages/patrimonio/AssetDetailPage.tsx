import { ArrowLeft, FileUp, Plus } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../components/financeiro/PageHeader'
import { ProgressBar } from '../../components/financeiro/ProgressBar'
import { StateBlock } from '../../components/financeiro/StateBlock'
import { AssetDetailsEditor } from '../../components/patrimonio/AssetDetailsEditor'
import {
  AssetImagePicker,
  type PendingImage,
} from '../../components/patrimonio/AssetImagePicker'
import { PropertyFinanceDashboard } from '../../components/patrimonio/PropertyFinanceDashboard'
import { FormModal } from '../../components/ui/FormModal'
import { MoneyInput } from '../../components/ui/MoneyInput'
import { useAsyncData } from '../../hooks/useAsyncData'
import { formatCurrency, formatDate } from '../../lib/format'
import {
  importRowsToDraftInstallments,
  readScheduleDocument,
  type ImportPreviewRow,
} from '../../lib/scheduleImport'
import {
  addAssetDocument,
  archiveAsset,
  createAssetExpense,
  createAssetMaintenance,
  createPaymentGroup,
  deleteAssetDocument,
  deleteAssetImage,
  generateInstallments,
  getAsset,
  getAssetDetails,
  getAssetFinanceSummary,
  getPropertyFinancialDashboard,
  getSignedUrl,
  listAssetDocuments,
  listAssetExpenses,
  listAssetHistory,
  listAssetImages,
  listAssetMaintenance,
  listPaymentGroups,
  registerPayment,
  resolveInstallmentStatus,
  savePropertyPricingSchedules,
  setAssetCoverImage,
  updateAsset,
  uploadPendingAssetImages,
} from '../../services/assetsApi'
import { ASSET_KIND_LABEL, ASSET_KIND_PATH, type AssetKind, type PaymentGroupKind } from '../../types/patrimonio'
import {
  emptyDraftSchedule,
  prepareScheduleForPersist,
} from '../../types/propertyPricing'

const TABS = [
  'Visão geral',
  'Pagamentos',
  'Galeria',
  'Documentos',
  'Histórico',
  'Custos',
] as const

type Tab = (typeof TABS)[number]

type AssetDetailPageProps = {
  kind: AssetKind
}

export function AssetDetailPage({ kind }: AssetDetailPageProps) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('Visão geral')
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [openGroup, setOpenGroup] = useState(false)
  const [openGenerate, setOpenGenerate] = useState(false)
  const [openImportSchedule, setOpenImportSchedule] = useState(false)
  const [openPayment, setOpenPayment] = useState(false)
  const [importScheduleForm, setImportScheduleForm] = useState({
    kind: 'entrada' as PaymentGroupKind,
    name: 'Entrada / Construtora',
    replaceExisting: true,
  })
  const [importPreviewRows, setImportPreviewRows] = useState<ImportPreviewRow[] | null>(null)
  const [importingSchedule, setImportingSchedule] = useState(false)
  const [openExpense, setOpenExpense] = useState(false)
  const [openMaintenance, setOpenMaintenance] = useState(false)
  const [installmentFilter, setInstallmentFilter] = useState<
    'all' | 'paga' | 'pendente' | 'parcial' | 'atrasada'
  >('all')

  const [groupForm, setGroupForm] = useState({ name: '', kind: 'parcelas' })
  const [generateForm, setGenerateForm] = useState({
    payment_group_id: '',
    count: '12',
    amount: 0,
    first_due_date: '',
    periodicity: 'mensal' as const,
  })
  const [paymentForm, setPaymentForm] = useState({
    amount: 0,
    installment_id: '',
    paid_on: '',
    extraordinary: false,
  })
  const [expenseForm, setExpenseForm] = useState({
    description: '',
    category: 'outro',
    amount: 0,
    occurred_on: '',
  })
  const [maintenanceForm, setMaintenanceForm] = useState({
    description: '',
    category: 'outro',
    amount: 0,
    occurred_on: '',
    mileage: '',
  })
  const [marketValue, setMarketValue] = useState(0)
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([])

  const { data, error, loading, reload } = useAsyncData(async () => {
    const asset = await getAsset(id)
    if (asset.kind !== kind) throw new Error('Bem não encontrado nesta categoria.')
    const [details, finance, groups, images, documents, history, expenses, maintenance, propertyDashboard] =
      await Promise.all([
        getAssetDetails(asset),
        getAssetFinanceSummary(asset.id),
        listPaymentGroups(asset.id),
        listAssetImages(asset.id),
        listAssetDocuments(asset.id),
        listAssetHistory(asset.id),
        listAssetExpenses(asset.id),
        listAssetMaintenance(asset.id),
        asset.kind === 'property'
          ? getPropertyFinancialDashboard(asset.id)
          : Promise.resolve(null),
      ])

    const imageUrls = await Promise.all(
      images.map(async (image) => ({
        ...image,
        url: await getSignedUrl(image.storage_path).catch(() => null),
      })),
    )

    return {
      asset,
      details,
      finance,
      groups,
      images: imageUrls,
      documents,
      history,
      expenses,
      maintenance,
      propertyDashboard,
    }
  }, [id, kind])

  const filteredInstallments = useMemo(() => {
    if (!data) return []
    return data.finance.installments.filter((item) => {
      const paid = data.finance.payments
        .filter((payment) => payment.installment_id === item.id)
        .reduce((sum, payment) => sum + Number(payment.amount), 0)
      const status = resolveInstallmentStatus(item, paid)
      if (installmentFilter === 'all') return true
      return status === installmentFilter
    })
  }, [data, installmentFilter])

  const groupSummaries = useMemo(() => {
    if (!data) return []
    return data.groups.map((group) => {
      const installments = data.finance.installments.filter(
        (item) => item.payment_group_id === group.id && item.status !== 'cancelada',
      )
      const scheduled = installments.reduce((sum, item) => sum + Number(item.current_amount), 0)
      const installmentIds = new Set(installments.map((item) => item.id))
      const paidMap = new Map(
        data.finance.payments
          .filter(
            (payment) =>
              payment.payment_group_id === group.id ||
              (payment.installment_id != null && installmentIds.has(payment.installment_id)),
          )
          .map((payment) => [payment.id, payment]),
      )
      const paid = [...paidMap.values()].reduce((sum, payment) => sum + Number(payment.amount), 0)
      const paidCount = installments.filter((item) => {
        const installmentPaid = data.finance.payments
          .filter((payment) => payment.installment_id === item.id)
          .reduce((sum, payment) => sum + Number(payment.amount), 0)
        return resolveInstallmentStatus(item, installmentPaid) === 'paga'
      }).length
      const next = installments
        .filter((item) => {
          const installmentPaid = data.finance.payments
            .filter((payment) => payment.installment_id === item.id)
            .reduce((sum, payment) => sum + Number(payment.amount), 0)
          const status = resolveInstallmentStatus(item, installmentPaid)
          return status === 'pendente' || status === 'atrasada'
        })
        .sort((a, b) => a.due_date.localeCompare(b.due_date))[0]
      return {
        group,
        scheduled,
        paid,
        remaining: Math.max(0, scheduled - paid),
        paidCount,
        totalCount: installments.length,
        next,
        percent: scheduled > 0 ? Math.min(100, (paid / scheduled) * 100) : paid > 0 ? 100 : 0,
      }
    })
  }, [data])

  const path = ASSET_KIND_PATH[kind]

  const run = async (fn: () => Promise<void>, okMessage: string) => {
    setSaving(true)
    setMessage(null)
    try {
      await fn()
      setMessage(okMessage)
      await reload()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Falha na operação')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="pb-16">
      <Link
        to={`/patrimonio/${path}`}
        className="mb-3 inline-flex items-center gap-2 text-sm text-fog hover:text-baby"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para {ASSET_KIND_LABEL[kind]}
      </Link>

      <StateBlock loading={loading} error={error} />
      {message && (
        <p className="mb-4 rounded-xl border border-sky/20 bg-sky/10 px-3 py-2 text-sm text-baby">
          {message}
        </p>
      )}

      {!loading && !error && data && (
        <>
          <PageHeader
            eyebrow="Patrimônio"
            title={data.asset.name}
            description={data.asset.description || ASSET_KIND_LABEL[kind]}
            showPeriodPicker={false}
          />

          <div className="mb-4 flex flex-wrap gap-2">
            {TABS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  tab === item
                    ? 'bg-sky/20 text-baby'
                    : 'border border-line-soft bg-panel text-fog'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          {tab === 'Visão geral' && (
            <div className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="overflow-hidden rounded-2xl border border-line-soft bg-elevated/40">
                  <div className="flex h-52 items-center justify-center bg-mist/40">
                    {data.asset.cover_image_url || data.images[0]?.url ? (
                      <img
                        src={data.asset.cover_image_url || data.images[0]?.url || ''}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-sm text-fog">Sem imagem de capa</span>
                    )}
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Info label="Status" value={data.asset.status.replaceAll('_', ' ')} />
                      <Info
                        label="Aquisição"
                        value={
                          data.asset.acquisition_date
                            ? formatDate(data.asset.acquisition_date)
                            : '—'
                        }
                      />
                      <Info
                        label="Valor de aquisição"
                        value={formatCurrency(Number(data.asset.acquisition_value))}
                      />
                      <Info
                        label="Valor de mercado"
                        value={formatCurrency(Number(data.asset.market_value))}
                      />
                      <Info label="Total pago" value={formatCurrency(data.finance.totalPaid)} />
                      <Info label="Saldo restante" value={formatCurrency(data.finance.remaining)} />
                      {data.finance.nextDue && (
                        <Info
                          label="Próximo vencimento"
                          value={`${formatDate(data.finance.nextDue.due_date)} · ${formatCurrency(Number(data.finance.nextDue.current_amount))}`}
                        />
                      )}
                      <Info
                        label="Percentual quitado"
                        value={`${data.finance.percentPaid.toFixed(0)}%`}
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs text-fog">
                        <span>Pagamento</span>
                        <span>{data.finance.percentPaid.toFixed(0)}%</span>
                      </div>
                      <ProgressBar value={data.finance.percentPaid} tone="emerald" />
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <form
                    onSubmit={(event) => {
                      event.preventDefault()
                      void run(async () => {
                        await updateAsset(id, { market_value: marketValue })
                        setMarketValue(0)
                      }, 'Valor de mercado atualizado.')
                    }}
                    className="rounded-2xl border border-line-soft bg-elevated/40 p-4"
                  >
                    <p className="mb-2 text-sm font-medium text-snow">Atualizar valor de mercado</p>
                    <div className="flex gap-2">
                      <MoneyInput
                        required
                        value={marketValue}
                        onChange={setMarketValue}
                        className="h-10 flex-1 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
                      />
                      <button
                        type="submit"
                        disabled={saving}
                        className="h-10 rounded-xl bg-sky/20 px-3 text-sm text-baby"
                      >
                        Salvar
                      </button>
                    </div>
                  </form>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void run(async () => {
                        await archiveAsset(id)
                        navigate(`/patrimonio/${path}`)
                      }, 'Bem removido.')
                    }
                    className="w-full rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200"
                  >
                    Remover bem
                  </button>
                </div>
              </div>

              {kind === 'property' && data.propertyDashboard && (
                <PropertyFinanceDashboard
                  dashboard={data.propertyDashboard}
                  acquisitionValue={Number(data.asset.acquisition_value)}
                  marketValue={Number(data.asset.market_value)}
                />
              )}

              <AssetDetailsEditor
                asset={data.asset}
                details={(data.details as Record<string, unknown> | null) ?? null}
                onSaved={reload}
              />
            </div>
          )}

          {tab === 'Pagamentos' && (
            <div className="space-y-4">
              {kind === 'property' && data.propertyDashboard && (
                <PropertyFinanceDashboard
                  dashboard={data.propertyDashboard}
                  acquisitionValue={Number(data.asset.acquisition_value)}
                  marketValue={Number(data.asset.market_value)}
                />
              )}

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Info label="Parcelas" value={String(data.finance.installments.length)} />
                <Info label="Pagas" value={String(data.finance.paidCount)} />
                <Info label="Pendentes" value={String(data.finance.pendingCount)} />
                <Info label="Atrasadas" value={String(data.finance.overdueCount)} />
              </div>

              {groupSummaries.length > 0 && (
                <div className="grid gap-3 lg:grid-cols-3">
                  {groupSummaries.map((item) => (
                    <div
                      key={item.group.id}
                      className="rounded-2xl border border-line-soft bg-elevated/40 p-4"
                    >
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-snow">{item.group.name}</p>
                          <p className="text-[11px] capitalize text-fog">
                            {item.group.kind.replaceAll('_', ' ')}
                          </p>
                        </div>
                        <span className="text-xs text-baby">{item.percent.toFixed(0)}%</span>
                      </div>
                      <ProgressBar value={item.percent} tone="emerald" />
                      <div className="mt-3 grid gap-1 text-xs">
                        <p className="text-fog">
                          Pago:{' '}
                          <span className="text-cloud">{formatCurrency(item.paid)}</span>
                        </p>
                        <p className="text-fog">
                          Restante:{' '}
                          <span className="text-cloud">{formatCurrency(item.remaining)}</span>
                        </p>
                        <p className="text-fog">
                          Parcelas: {item.paidCount}/{item.totalCount}
                        </p>
                        {item.next && (
                          <p className="text-fog">
                            Próxima: {formatDate(item.next.due_date)} ·{' '}
                            {formatCurrency(Number(item.next.current_amount))}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setOpenGroup(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-sky/20 px-3 text-sm text-baby"
                >
                  <Plus className="h-4 w-4" />
                  Novo grupo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportPreviewRows(null)
                    setOpenImportSchedule(true)
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-line-soft bg-panel px-3 text-sm text-cloud"
                >
                  <FileUp className="h-4 w-4" />
                  Importar cronograma
                </button>
                <button
                  type="button"
                  onClick={() => setOpenGenerate(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-line-soft bg-panel px-3 text-sm text-cloud"
                >
                  <Plus className="h-4 w-4" />
                  Gerar parcelas
                </button>
                <button
                  type="button"
                  onClick={() => setOpenPayment(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-line-soft bg-panel px-3 text-sm text-cloud"
                >
                  <Plus className="h-4 w-4" />
                  Registrar pagamento
                </button>
              </div>

              <FormModal
                open={openGroup}
                onClose={() => setOpenGroup(false)}
                title="Novo grupo de pagamentos"
                eyebrow="Patrimônio"
              >
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    void run(async () => {
                      await createPaymentGroup({
                        asset_id: id,
                        name: groupForm.name,
                        kind: groupForm.kind,
                      })
                      setGroupForm({ name: '', kind: 'parcelas' })
                      setOpenGroup(false)
                    }, 'Grupo criado.')
                  }}
                  className="grid gap-3"
                >
                  <input
                    required
                    value={groupForm.name}
                    onChange={(event) =>
                      setGroupForm((prev) => ({ ...prev, name: event.target.value }))
                    }
                    placeholder="Ex.: Financiamento bancário"
                    className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
                  />
                  <select
                    value={groupForm.kind}
                    onChange={(event) =>
                      setGroupForm((prev) => ({ ...prev, kind: event.target.value }))
                    }
                    className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
                  >
                    <option value="entrada">Entrada</option>
                    <option value="documentacao">Documentação</option>
                    <option value="mensal">Mensal</option>
                    <option value="intermediaria">Intermediária</option>
                    <option value="anual">Anual</option>
                    <option value="financiamento">Financiamento</option>
                    <option value="extraordinario">Extraordinário</option>
                    <option value="parcelas">Parcelas</option>
                  </select>
                  <button type="submit" className="h-10 rounded-xl bg-sky/20 text-sm text-baby">
                    Criar grupo
                  </button>
                </form>
              </FormModal>

              <FormModal
                open={openImportSchedule}
                onClose={() => {
                  setOpenImportSchedule(false)
                  setImportPreviewRows(null)
                }}
                title="Importar cronograma"
                eyebrow="Patrimônio"
              >
                <div className="grid gap-3">
                  <label className="grid gap-1 text-xs text-fog">
                    Tipo
                    <select
                      value={importScheduleForm.kind}
                      onChange={(event) => {
                        const kind = event.target.value as PaymentGroupKind
                        const defaultName =
                          kind === 'entrada'
                            ? 'Entrada / Construtora'
                            : kind === 'documentacao'
                              ? 'Documentação'
                              : kind === 'financiamento'
                                ? 'Financiamento bancário'
                                : 'Cronograma'
                        setImportScheduleForm((prev) => ({
                          ...prev,
                          kind,
                          name: prev.name.trim() ? prev.name : defaultName,
                        }))
                      }}
                      className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none"
                    >
                      <option value="entrada">Entrada</option>
                      <option value="documentacao">Documentação</option>
                      <option value="financiamento">Financiamento</option>
                      <option value="mensal">Mensal</option>
                      <option value="intermediaria">Intermediária</option>
                      <option value="anual">Anual</option>
                      <option value="parcelas">Parcelas</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-xs text-fog">
                    Nome do grupo
                    <input
                      value={importScheduleForm.name}
                      onChange={(event) =>
                        setImportScheduleForm((prev) => ({
                          ...prev,
                          name: event.target.value,
                        }))
                      }
                      className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-sm text-cloud">
                    <input
                      type="checkbox"
                      checked={importScheduleForm.replaceExisting}
                      onChange={(event) =>
                        setImportScheduleForm((prev) => ({
                          ...prev,
                          replaceExisting: event.target.checked,
                        }))
                      }
                    />
                    Substituir grupos existentes deste tipo
                  </label>
                  <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-soft bg-panel px-3 text-sm text-baby">
                    <FileUp className="h-4 w-4" />
                    {importingSchedule ? 'Lendo arquivo…' : 'Selecionar PDF/CSV/TXT'}
                    <input
                      type="file"
                      accept=".pdf,.csv,.txt,application/pdf,text/csv,text/plain"
                      className="hidden"
                      disabled={importingSchedule}
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        event.target.value = ''
                        if (!file) return
                        void (async () => {
                          setImportingSchedule(true)
                          setMessage(null)
                          try {
                            const result = await readScheduleDocument(file)
                            setImportPreviewRows(result.rows)
                          } catch (err) {
                            setImportPreviewRows(null)
                            setMessage(
                              err instanceof Error ? err.message : 'Falha ao importar cronograma',
                            )
                          } finally {
                            setImportingSchedule(false)
                          }
                        })()
                      }}
                    />
                  </label>
                  {importPreviewRows && (
                    <div className="max-h-48 space-y-2 overflow-auto rounded-xl border border-line-soft bg-elevated/30 p-3">
                      <p className="text-xs text-fog">
                        {importPreviewRows.filter((row) => row.valid).length} parcelas válidas de{' '}
                        {importPreviewRows.length}
                      </p>
                      <table className="min-w-full text-left text-xs">
                        <thead className="text-fog">
                          <tr>
                            <th className="px-1 py-1">Descrição</th>
                            <th className="px-1 py-1">Venc.</th>
                            <th className="px-1 py-1">Valor</th>
                          </tr>
                        </thead>
                        <tbody>
                          {importPreviewRows.slice(0, 12).map((row) => (
                            <tr key={row.rowNumber} className="border-t border-line-soft">
                              <td className="max-w-[10rem] truncate px-1 py-1 text-snow">
                                {row.description}
                              </td>
                              <td className="px-1 py-1 text-fog">
                                {row.dueDate ? formatDate(row.dueDate) : '—'}
                              </td>
                              <td className="px-1 py-1 text-cloud">
                                {formatCurrency(row.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {importPreviewRows.length > 12 && (
                        <p className="text-[11px] text-fog">
                          +{importPreviewRows.length - 12} parcelas…
                        </p>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={!importPreviewRows?.some((row) => row.valid)}
                    onClick={() => {
                      if (!importPreviewRows) return
                      void run(async () => {
                        const installments = importRowsToDraftInstallments(importPreviewRows)
                        const draft = prepareScheduleForPersist(
                          emptyDraftSchedule(importScheduleForm.kind, importScheduleForm.name, {
                            calculationMode: 'import',
                            installments,
                            previewConfirmed: true,
                          }),
                        )
                        if (!draft) throw new Error('Nenhuma parcela válida para salvar.')
                        await savePropertyPricingSchedules(id, [draft], {
                          replaceKinds: importScheduleForm.replaceExisting
                            ? [importScheduleForm.kind]
                            : undefined,
                        })
                        setImportPreviewRows(null)
                        setOpenImportSchedule(false)
                      }, 'Cronograma importado.')
                    }}
                    className="h-10 rounded-xl bg-sky/20 text-sm text-baby disabled:opacity-40"
                  >
                    Confirmar importação
                  </button>
                </div>
              </FormModal>

              <FormModal
                open={openGenerate}
                onClose={() => setOpenGenerate(false)}
                title="Gerar parcelas"
                eyebrow="Patrimônio"
              >
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    void run(async () => {
                      await generateInstallments({
                        asset_id: id,
                        payment_group_id: generateForm.payment_group_id,
                        count: Number(generateForm.count),
                        amount: generateForm.amount,
                        first_due_date: generateForm.first_due_date,
                        periodicity: generateForm.periodicity,
                      })
                      setOpenGenerate(false)
                    }, 'Parcelas geradas.')
                  }}
                  className="grid gap-3 sm:grid-cols-2"
                >
                  {data.groups.length === 0 ? (
                    <p className="sm:col-span-2 text-xs text-amber-200">
                      Crie um grupo (ex.: Entrada) ou use “Importar cronograma” antes de gerar
                      parcelas.
                    </p>
                  ) : null}
                  <select
                    required
                    value={generateForm.payment_group_id}
                    onChange={(event) =>
                      setGenerateForm((prev) => ({
                        ...prev,
                        payment_group_id: event.target.value,
                      }))
                    }
                    className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none sm:col-span-2"
                  >
                    <option value="">Grupo</option>
                    {data.groups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    type="number"
                    min="1"
                    value={generateForm.count}
                    onChange={(event) =>
                      setGenerateForm((prev) => ({ ...prev, count: event.target.value }))
                    }
                    placeholder="Qtd"
                    className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
                  />
                  <MoneyInput
                    required
                    value={generateForm.amount}
                    onChange={(value) =>
                      setGenerateForm((prev) => ({ ...prev, amount: value }))
                    }
                    placeholder="Valor"
                  />
                  <input
                    required
                    type="date"
                    value={generateForm.first_due_date}
                    onChange={(event) =>
                      setGenerateForm((prev) => ({
                        ...prev,
                        first_due_date: event.target.value,
                      }))
                    }
                    className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
                  />
                  <select
                    value={generateForm.periodicity}
                    onChange={(event) =>
                      setGenerateForm((prev) => ({
                        ...prev,
                        periodicity: event.target.value as typeof prev.periodicity,
                      }))
                    }
                    className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
                  >
                    <option value="mensal">Mensal</option>
                    <option value="bimestral">Bimestral</option>
                    <option value="trimestral">Trimestral</option>
                    <option value="semestral">Semestral</option>
                    <option value="anual">Anual</option>
                  </select>
                  <button type="submit" className="h-10 rounded-xl bg-sky/20 text-sm text-baby sm:col-span-2">
                    Gerar
                  </button>
                </form>
              </FormModal>

              <FormModal
                open={openPayment}
                onClose={() => setOpenPayment(false)}
                title="Registrar pagamento"
                eyebrow="Patrimônio"
              >
                <form
                  onSubmit={(event: FormEvent) => {
                    event.preventDefault()
                    void run(async () => {
                      const installment = data.finance.installments.find(
                        (item) => item.id === paymentForm.installment_id,
                      )
                      await registerPayment({
                        asset_id: id,
                        amount: paymentForm.amount,
                        installment_id: paymentForm.installment_id || null,
                        payment_group_id: installment?.payment_group_id ?? null,
                        paid_on: paymentForm.paid_on || undefined,
                        is_extraordinary:
                          paymentForm.extraordinary || !paymentForm.installment_id,
                      })
                      setPaymentForm({
                        amount: 0,
                        installment_id: '',
                        paid_on: '',
                        extraordinary: false,
                      })
                      setOpenPayment(false)
                    }, 'Pagamento registrado.')
                  }}
                  className="grid gap-3 sm:grid-cols-2"
                >
                  <MoneyInput
                    required
                    value={paymentForm.amount}
                    onChange={(value) =>
                      setPaymentForm((prev) => ({ ...prev, amount: value }))
                    }
                    placeholder="Valor"
                  />
                  <select
                    value={paymentForm.installment_id}
                    onChange={(event) =>
                      setPaymentForm((prev) => ({
                        ...prev,
                        installment_id: event.target.value,
                      }))
                    }
                    className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
                  >
                    <option value="">Extraordinário / sem parcela</option>
                    {data.finance.installments.map((item) => (
                      <option key={item.id} value={item.id}>
                        #{item.installment_number} · {item.description}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={paymentForm.paid_on}
                    onChange={(event) =>
                      setPaymentForm((prev) => ({ ...prev, paid_on: event.target.value }))
                    }
                    className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none sm:col-span-2"
                  />
                  <button type="submit" className="h-10 rounded-xl bg-sky/20 text-sm text-baby sm:col-span-2">
                    Registrar
                  </button>
                </form>
              </FormModal>

              <div className="flex flex-wrap gap-2">
                {(['all', 'pendente', 'parcial', 'atrasada', 'paga'] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setInstallmentFilter(filter)}
                    className={`rounded-full px-3 py-1 text-xs ${
                      installmentFilter === filter
                        ? 'bg-sky/20 text-baby'
                        : 'border border-line-soft text-fog'
                    }`}
                  >
                    {filter === 'all' ? 'Todas' : filter}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto rounded-2xl border border-line-soft">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-elevated/60 text-xs uppercase tracking-wide text-fog">
                    <tr>
                      <th className="px-3 py-2">Grupo</th>
                      <th className="px-3 py-2">Parcela</th>
                      <th className="px-3 py-2">Vencimento</th>
                      <th className="px-3 py-2">Valor</th>
                      <th className="px-3 py-2">Pago</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInstallments.map((item) => {
                      const paid = data.finance.payments
                        .filter((payment) => payment.installment_id === item.id)
                        .reduce((sum, payment) => sum + Number(payment.amount), 0)
                      const status = resolveInstallmentStatus(item, paid)
                      const groupName =
                        data.groups.find((group) => group.id === item.payment_group_id)?.name ??
                        '—'
                      return (
                        <tr key={item.id} className="border-t border-line-soft">
                          <td className="px-3 py-2 text-fog">{groupName}</td>
                          <td className="px-3 py-2 text-snow">
                            #{item.installment_number} {item.description}
                          </td>
                          <td className="px-3 py-2 text-fog">{formatDate(item.due_date)}</td>
                          <td className="px-3 py-2 text-cloud">
                            {formatCurrency(Number(item.current_amount))}
                          </td>
                          <td className="px-3 py-2 text-cloud">{formatCurrency(paid)}</td>
                          <td className="px-3 py-2 capitalize text-fog">{status}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'Galeria' && (
            <div className="space-y-4 rounded-2xl border border-line-soft bg-elevated/30 p-4">
              <AssetImagePicker
                files={pendingImages}
                onChange={setPendingImages}
                maxFiles={20}
                existing={data.images.map((image) => ({
                  id: image.id,
                  url: image.url,
                  isCover: image.is_cover,
                }))}
                onRemoveExisting={(imageId) => {
                  const image = data.images.find((item) => item.id === imageId)
                  if (!image) return
                  void run(async () => {
                    await deleteAssetImage(image.id, image.storage_path)
                  }, 'Imagem removida.')
                }}
                onSetCover={(imageId) => {
                  const image = data.images.find((item) => item.id === imageId)
                  if (!image) return
                  void run(async () => {
                    await setAssetCoverImage(id, image.id, image.storage_path)
                  }, 'Capa atualizada.')
                }}
              />
              {pendingImages.length > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void run(async () => {
                      await uploadPendingAssetImages(
                        id,
                        pendingImages.map((item) => item.file),
                      )
                      setPendingImages([])
                    }, 'Fotos enviadas.')
                  }
                  className="h-10 rounded-xl bg-sky/20 px-4 text-sm font-medium text-baby disabled:opacity-50"
                >
                  Enviar {pendingImages.length} foto(s)
                </button>
              )}
            </div>
          )}

          {tab === 'Documentos' && (
            <div className="space-y-4">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky/20 px-4 py-2 text-sm text-baby">
                Enviar documento
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    void run(async () => {
                      await addAssetDocument({ asset_id: id, file })
                    }, 'Documento enviado.')
                  }}
                />
              </label>
              <ul className="space-y-2">
                {data.documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line-soft bg-elevated/40 px-3 py-2"
                  >
                    <div>
                      <p className="text-sm text-snow">{doc.file_name}</p>
                      <p className="text-[11px] text-fog">{doc.category}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void getSignedUrl(doc.storage_path).then((url) =>
                            window.open(url, '_blank'),
                          )
                        }
                        className="text-xs text-baby"
                      >
                        Abrir
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void run(async () => {
                            await deleteAssetDocument(doc.id, doc.storage_path)
                          }, 'Documento removido.')
                        }
                        className="text-xs text-rose-300"
                      >
                        Excluir
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === 'Histórico' && (
            <div className="space-y-4">
              {kind === 'vehicle' && (
                <>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setOpenMaintenance(true)}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-sky/20 px-3 text-sm text-baby"
                    >
                      <Plus className="h-4 w-4" />
                      Registrar manutenção
                    </button>
                  </div>
                  <FormModal
                    open={openMaintenance}
                    onClose={() => setOpenMaintenance(false)}
                    title="Registrar manutenção"
                    eyebrow="Veículo"
                  >
                    <form
                      onSubmit={(event) => {
                        event.preventDefault()
                        void run(async () => {
                          await createAssetMaintenance({
                            asset_id: id,
                            description: maintenanceForm.description,
                            category: maintenanceForm.category,
                            amount: maintenanceForm.amount,
                            occurred_on: maintenanceForm.occurred_on,
                            mileage: maintenanceForm.mileage
                              ? Number(maintenanceForm.mileage)
                              : null,
                          })
                          setMaintenanceForm({
                            description: '',
                            category: 'outro',
                            amount: 0,
                            occurred_on: '',
                            mileage: '',
                          })
                          setOpenMaintenance(false)
                        }, 'Manutenção registrada.')
                      }}
                      className="grid gap-3 sm:grid-cols-2"
                    >
                      <input
                        required
                        value={maintenanceForm.description}
                        onChange={(event) =>
                          setMaintenanceForm((prev) => ({
                            ...prev,
                            description: event.target.value,
                          }))
                        }
                        placeholder="Manutenção / revisão"
                        className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none sm:col-span-2"
                      />
                      <input
                        required
                        type="date"
                        value={maintenanceForm.occurred_on}
                        onChange={(event) =>
                          setMaintenanceForm((prev) => ({
                            ...prev,
                            occurred_on: event.target.value,
                          }))
                        }
                        className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
                      />
                      <input
                        type="number"
                        value={maintenanceForm.mileage}
                        onChange={(event) =>
                          setMaintenanceForm((prev) => ({ ...prev, mileage: event.target.value }))
                        }
                        placeholder="Km"
                        className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
                      />
                      <button type="submit" className="h-10 rounded-xl bg-sky/20 text-sm text-baby sm:col-span-2">
                        Registrar
                      </button>
                    </form>
                  </FormModal>
                </>
              )}

              <ul className="space-y-2">
                {[
                  ...data.history.map((item) => ({
                    id: item.id,
                    title: item.title,
                    details: item.details,
                    date: item.occurred_on.slice(0, 10),
                  })),
                  ...data.maintenance.map((item) => ({
                    id: item.id,
                    title: item.description,
                    details: `${item.category}${item.mileage ? ` · ${item.mileage} km` : ''}`,
                    date: item.occurred_on,
                  })),
                ]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((item) => (
                    <li
                      key={item.id}
                      className="rounded-xl border border-line-soft bg-elevated/40 px-3 py-2"
                    >
                      <p className="text-sm text-snow">{item.title}</p>
                      <p className="text-[11px] text-fog">
                        {formatDate(item.date)}
                        {item.details ? ` · ${item.details}` : ''}
                      </p>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {tab === 'Custos' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setOpenExpense(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-sky/20 px-3 text-sm text-baby"
                >
                  <Plus className="h-4 w-4" />
                  Adicionar custo
                </button>
              </div>

              <FormModal
                open={openExpense}
                onClose={() => setOpenExpense(false)}
                title="Adicionar custo"
                eyebrow="Patrimônio"
              >
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    void run(async () => {
                      await createAssetExpense({
                        asset_id: id,
                        description: expenseForm.description,
                        category: expenseForm.category,
                        amount: expenseForm.amount,
                        occurred_on: expenseForm.occurred_on,
                      })
                      setExpenseForm({
                        description: '',
                        category: 'outro',
                        amount: 0,
                        occurred_on: '',
                      })
                      setOpenExpense(false)
                    }, 'Custo registrado.')
                  }}
                  className="grid gap-3 sm:grid-cols-2"
                >
                  <input
                    required
                    value={expenseForm.description}
                    onChange={(event) =>
                      setExpenseForm((prev) => ({ ...prev, description: event.target.value }))
                    }
                    placeholder="Descrição"
                    className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none sm:col-span-2"
                  />
                  <MoneyInput
                    required
                    value={expenseForm.amount}
                    onChange={(value) =>
                      setExpenseForm((prev) => ({ ...prev, amount: value }))
                    }
                    placeholder="Valor"
                  />
                  <input
                    required
                    type="date"
                    value={expenseForm.occurred_on}
                    onChange={(event) =>
                      setExpenseForm((prev) => ({ ...prev, occurred_on: event.target.value }))
                    }
                    className="h-10 rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
                  />
                  <button type="submit" className="h-10 rounded-xl bg-sky/20 text-sm text-baby sm:col-span-2">
                    Adicionar custo
                  </button>
                </form>
              </FormModal>

              <ul className="space-y-2">
                {data.expenses.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-line-soft bg-elevated/40 px-3 py-2"
                  >
                    <div>
                      <p className="text-sm text-snow">{item.description}</p>
                      <p className="text-[11px] text-fog">
                        {formatDate(item.occurred_on)} · {item.category}
                      </p>
                    </div>
                    <p className="text-sm text-cloud">{formatCurrency(Number(item.amount))}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line-soft bg-panel/55 px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-fog">{label}</p>
      <p className="text-sm font-medium capitalize text-snow">{value}</p>
    </div>
  )
}

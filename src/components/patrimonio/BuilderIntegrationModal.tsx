import { Building2, CheckCircle2, Link2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../context/AuthContext'
import { FormModal } from '../ui/FormModal'

type BuilderId = 'direcional' | 'mrv' | 'cyrela' | 'outra'

type BuilderConnection = {
  builderId: BuilderId
  contractCode: string
  document: string
  status: 'disconnected' | 'pending' | 'connected'
  connectedAt?: string
}

const BUILDERS: Array<{ id: BuilderId; name: string; blurb: string }> = [
  {
    id: 'direcional',
    name: 'Grupo Direcional',
    blurb: 'Importe empreendimentos na planta e acompanhe o andamento do contrato.',
  },
  {
    id: 'mrv',
    name: 'MRV',
    blurb: 'Conexão preparada para sincronizar unidades e cronograma de obra.',
  },
  {
    id: 'cyrela',
    name: 'Cyrela',
    blurb: 'Integração para consulta de contrato e status do imóvel.',
  },
  {
    id: 'outra',
    name: 'Outra construtora',
    blurb: 'Cadastre manualmente o código do contrato para sincronização futura.',
  },
]

function storageKey(userId: string) {
  return `patrimonio:builder-integrations:${userId}`
}

function loadConnections(userId: string): BuilderConnection[] {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (!raw) return []
    return JSON.parse(raw) as BuilderConnection[]
  } catch {
    return []
  }
}

function saveConnections(userId: string, items: BuilderConnection[]) {
  localStorage.setItem(storageKey(userId), JSON.stringify(items))
}

type BuilderIntegrationModalProps = {
  open: boolean
  onClose: () => void
  onConnected?: (builder: BuilderConnection) => void
}

export function BuilderIntegrationModal({
  open,
  onClose,
  onConnected,
}: BuilderIntegrationModalProps) {
  const { user } = useAuth()
  const userId = user?.id ?? 'anon'
  const [selected, setSelected] = useState<BuilderId>('direcional')
  const [contractCode, setContractCode] = useState('')
  const [document, setDocument] = useState('')
  const [connections, setConnections] = useState<BuilderConnection[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setConnections(loadConnections(userId))
    setMessage(null)
  }, [open, userId])

  const current = connections.find((item) => item.builderId === selected)

  const onConnect = (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      const nextItem: BuilderConnection = {
        builderId: selected,
        contractCode: contractCode.trim(),
        document: document.trim(),
        status: 'connected',
        connectedAt: new Date().toISOString(),
      }
      const next = [
        ...connections.filter((item) => item.builderId !== selected),
        nextItem,
      ]
      saveConnections(userId, next)
      setConnections(next)
      setMessage('Integração salva. A sincronização automática será liberada em breve.')
      onConnected?.(nextItem)
    } finally {
      setSaving(false)
    }
  }

  const onDisconnect = () => {
    const next = connections.filter((item) => item.builderId !== selected)
    saveConnections(userId, next)
    setConnections(next)
    setContractCode('')
    setDocument('')
    setMessage('Integração removida.')
  }

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Integrar construtoras"
      eyebrow="Imóveis na planta"
      maxWidthClassName="max-w-3xl"
    >
      <div className="space-y-4">
        <p className="text-sm text-fog">
          Conecte sua conta de cliente para importar imóveis na planta (ex.: Grupo Direcional) e
          acompanhar parcelas, documentação e andamento da obra.
        </p>

        <div className="grid gap-2 sm:grid-cols-2">
          {BUILDERS.map((builder) => {
            const connected = connections.some(
              (item) => item.builderId === builder.id && item.status === 'connected',
            )
            return (
              <button
                key={builder.id}
                type="button"
                onClick={() => {
                  setSelected(builder.id)
                  const found = connections.find((item) => item.builderId === builder.id)
                  setContractCode(found?.contractCode ?? '')
                  setDocument(found?.document ?? '')
                  setMessage(null)
                }}
                className={`rounded-2xl border p-3 text-left transition ${
                  selected === builder.id
                    ? 'border-sky/50 bg-sky/10'
                    : 'border-line-soft bg-panel/50 hover:border-sky/30'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-snow">
                    <Building2 className="h-4 w-4 text-sky" />
                    {builder.name}
                  </span>
                  {connected && <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
                </div>
                <p className="text-xs text-fog">{builder.blurb}</p>
              </button>
            )
          })}
        </div>

        <form onSubmit={onConnect} className="grid gap-3 rounded-2xl border border-line-soft bg-elevated/35 p-4">
          <p className="text-sm font-medium text-snow">
            Configurar · {BUILDERS.find((item) => item.id === selected)?.name}
          </p>
          <label className="block text-xs text-fog">
            <span className="mb-1 block">CPF / CNPJ do comprador</span>
            <input
              required
              value={document}
              onChange={(event) => setDocument(event.target.value)}
              placeholder="Somente números"
              className="h-10 w-full rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
            />
          </label>
          <label className="block text-xs text-fog">
            <span className="mb-1 block">Código do contrato / proposta</span>
            <input
              required
              value={contractCode}
              onChange={(event) => setContractCode(event.target.value)}
              placeholder="Ex.: DIR-2024-001234"
              className="h-10 w-full rounded-xl border border-line-soft bg-panel px-3 text-sm outline-none"
            />
          </label>
          {message && <p className="text-xs text-baby">{message}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-sky/20 px-4 text-sm font-medium text-baby disabled:opacity-50"
            >
              <Link2 className="h-4 w-4" />
              {current?.status === 'connected' ? 'Atualizar conexão' : 'Conectar'}
            </button>
            {current?.status === 'connected' && (
              <button
                type="button"
                onClick={onDisconnect}
                className="h-10 rounded-xl border border-line-soft px-4 text-sm text-fog"
              >
                Desconectar
              </button>
            )}
          </div>
        </form>
      </div>
    </FormModal>
  )
}

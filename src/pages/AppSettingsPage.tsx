import { motion } from 'framer-motion'
import { FileText, Moon, Shield, Sun } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/financeiro/PageHeader'
import { useTheme } from '../context/ThemeContext'

export function AppSettingsPage() {
  const { theme, setTheme } = useTheme()

  return (
    <section>
      <PageHeader
        eyebrow="Sistema"
        title="Configurações"
        description="Personalize a aparência da plataforma e preferências gerais da interface."
      />

      <div className="space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-xl rounded-2xl border border-line-soft bg-elevated/45 p-5"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-fog">Tema</p>
          <p className="mt-1 text-sm text-cloud">Escolha entre o tema escuro padrão ou o tema claro.</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex items-center gap-3 rounded-2xl border px-4 py-4 text-left transition ${
                theme === 'dark'
                  ? 'border-sky/40 bg-sky/15 text-baby glow-sky'
                  : 'border-line-soft bg-panel/60 text-fog hover:border-line hover:text-cloud'
              }`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/40">
                <Moon size={18} />
              </span>
              <span>
                <span className="block text-sm font-semibold text-snow">Escuro</span>
                <span className="block text-xs text-fog">Identidade azul-noturna</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center gap-3 rounded-2xl border px-4 py-4 text-left transition ${
                theme === 'light'
                  ? 'border-sky/40 bg-sky/15 text-baby glow-sky'
                  : 'border-line-soft bg-panel/60 text-fog hover:border-line hover:text-cloud'
              }`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/40">
                <Sun size={18} />
              </span>
              <span>
                <span className="block text-sm font-semibold text-snow">Claro</span>
                <span className="block text-xs text-fog">Fundo claro com azuis suaves</span>
              </span>
            </button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="max-w-xl rounded-2xl border border-line-soft bg-elevated/45 p-5"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-fog">Legal</p>
          <p className="mt-1 text-sm text-cloud">
            Consulte os documentos oficiais da plataforma a qualquer momento.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Link
              to="/termos"
              className="flex items-center gap-3 rounded-2xl border border-line-soft bg-panel/60 px-4 py-4 text-left transition hover:border-sky/40 hover:text-cloud"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/40 text-sky">
                <FileText size={18} />
              </span>
              <span>
                <span className="block text-sm font-semibold text-snow">Termos de Uso</span>
                <span className="block text-xs text-fog">Regras da plataforma</span>
              </span>
            </Link>

            <Link
              to="/privacidade"
              className="flex items-center gap-3 rounded-2xl border border-line-soft bg-panel/60 px-4 py-4 text-left transition hover:border-sky/40 hover:text-cloud"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/40 text-sky">
                <Shield size={18} />
              </span>
              <span>
                <span className="block text-sm font-semibold text-snow">Privacidade</span>
                <span className="block text-xs text-fog">Como tratamos seus dados</span>
              </span>
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

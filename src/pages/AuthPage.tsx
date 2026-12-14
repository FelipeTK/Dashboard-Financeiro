import { AnimatePresence, motion } from 'framer-motion'
import { CircleDollarSign, PiggyBank, Wallet } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { AuthMobileView } from '../components/auth/AuthMobileView'
import { PasswordField } from '../components/auth/PasswordField'
import { SecurityVerification } from '../components/auth/SecurityVerification'
import { BrandMark } from '../components/brand/BrandMark'
import { LegalDocumentModal } from '../components/legal/LegalDocumentModal'
import { ToggleSwitch } from '../components/ui/ToggleSwitch'
import { APP_NAME, APP_TAGLINE } from '../config/brand'
import type { LegalDocument } from '../content/legal'
import { useAuth } from '../context/AuthContext'
import { getRememberMePreference } from '../lib/authStorage'
import { isPasswordStrong } from '../lib/passwordRules'

type AuthMode = 'login' | 'signup'
type AuthView = 'form' | 'verify'

const slideSpring = { type: 'spring' as const, stiffness: 72, damping: 18, mass: 0.85 }

function useDesktopSplit(minWidth = 768) {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(`(min-width: ${minWidth}px)`).matches : false,
  )

  useEffect(() => {
    const media = window.matchMedia(`(min-width: ${minWidth}px)`)
    const onChange = () => setDesktop(media.matches)
    onChange()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [minWidth])

  return desktop
}

function FloatingDecor() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <motion.div
        className="absolute left-[8%] top-[18%] text-white/25"
        animate={{ y: [0, -14, 0], rotate: [-6, 4, -6] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <CircleDollarSign className="h-14 w-14 sm:h-16 sm:w-16" strokeWidth={1.4} />
      </motion.div>
      <motion.div
        className="absolute bottom-[16%] right-[10%] text-white/30"
        animate={{ y: [0, 12, 0], rotate: [8, -5, 8] }}
        transition={{ duration: 6.2, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
      >
        <PiggyBank className="h-16 w-16 sm:h-20 sm:w-20" strokeWidth={1.35} />
      </motion.div>
      <motion.div
        className="absolute right-[18%] top-[22%] text-white/18"
        animate={{ y: [0, -10, 0], x: [0, 6, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
      >
        <Wallet className="h-10 w-10 sm:h-12 sm:w-12" strokeWidth={1.4} />
      </motion.div>
      <motion.span
        className="absolute bottom-[28%] left-[14%] font-display text-4xl font-bold text-white/15 sm:text-5xl"
        animate={{ y: [0, 10, 0], scale: [1, 1.06, 1] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
      >
        R$
      </motion.span>
    </div>
  )
}

function AuthIntroPanel({
  mode,
  onToggle,
}: {
  mode: AuthMode
  onToggle: () => void
}) {
  const isLogin = mode === 'login'

  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-azure via-sky to-cobalt px-8 text-center text-white">
      <FloatingDecor />
      <div className="relative z-10 max-w-xs">
        <AnimatePresence mode="wait">
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.28 }}
          >
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/70">
              {APP_NAME}
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">
              {isLogin ? 'Comece a organizar suas finanças' : 'Que bom ter você de volta'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/80">
              {isLogin
                ? `${APP_TAGLINE}. Crie sua conta e acompanhe gastos, metas e patrimônio em um só lugar.`
                : 'Entre para continuar de onde parou — seus dados ficam isolados e seguros.'}
            </p>
            <button
              type="button"
              onClick={onToggle}
              className="mt-8 inline-flex h-11 items-center justify-center rounded-xl border-2 border-white/80 px-6 text-sm font-semibold text-white transition hover:bg-white hover:text-cobalt"
            >
              {isLogin ? 'Criar conta' : 'Entrar'}
            </button>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

export function AuthPage() {
  const {
    signIn,
    signUp,
    verifyEmailOtp,
    resendSignupOtp,
    sendPhoneOtp,
    verifyPhoneOtp,
    user,
    loading,
    configured,
  } = useAuth()
  const desktop = useDesktopSplit()
  const [view, setView] = useState<AuthView>('form')
  const [mode, setMode] = useState<AuthMode>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(() => getRememberMePreference())
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [legalDoc, setLegalDoc] = useState<LegalDocument['id'] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  if (!loading && user) {
    return <Navigate to="/financeiro/visao-geral" replace />
  }

  const toggleMode = () => {
    setMode((prev) => (prev === 'login' ? 'signup' : 'login'))
    setAcceptedTerms(false)
    setError(null)
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (mode === 'signup') {
      if (!isPasswordStrong(password)) {
        setError('A senha não atende a todos os requisitos de segurança.')
        return
      }
      if (!acceptedTerms) {
        setError('Marque a caixa para aceitar os Termos de Uso e a Política de Privacidade.')
        return
      }
    }

    setPending(true)

    if (mode === 'login') {
      const result = await signIn(email.trim(), password, rememberMe)
      setPending(false)
      if (result.error) setError(result.error)
      return
    }

    const result = await signUp(
      email.trim(),
      password,
      fullName.trim() || email.split('@')[0],
      rememberMe,
    )
    setPending(false)

    if (result.error) {
      setError(result.error)
      return
    }

    if (result.needsVerification) {
      setView('verify')
    }
  }

  return (
    <>
      <AnimatePresence mode="wait">
        {view === 'verify' ? (
          <div
            key="verify"
            className="fixed inset-0 flex items-center justify-center overflow-auto bg-ink px-4 py-6"
          >
            <div
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--color-line)_40%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--color-line)_40%,transparent)_1px,transparent_1px)] bg-[size:48px_48px] opacity-20"
              aria-hidden
            />
            <SecurityVerification
              email={email.trim()}
              onVerifyEmail={async (code) => {
                const result = await verifyEmailOtp(email.trim(), code)
                return result.error
              }}
              onResendEmail={async () => {
                const result = await resendSignupOtp(email.trim())
                return result.error
              }}
              onSendSms={async (phone) => {
                const result = await sendPhoneOtp(phone)
                return result.error
              }}
              onVerifySms={async (phone, code) => {
                const result = await verifyPhoneOtp(phone, code)
                return result.error
              }}
              onBack={() => {
                setView('form')
                setMode('signup')
                setError(null)
              }}
              onOpenLegal={setLegalDoc}
            />
          </div>
        ) : !desktop ? (
          <motion.div
            key="mobile-form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 overflow-y-auto"
          >
            <AuthMobileView
              mode={mode}
              fullName={fullName}
              email={email}
              password={password}
              rememberMe={rememberMe}
              acceptedTerms={acceptedTerms}
              configured={configured}
              pending={pending}
              error={error}
              onFullNameChange={setFullName}
              onEmailChange={setEmail}
              onPasswordChange={setPassword}
              onRememberMeChange={setRememberMe}
              onAcceptedTermsChange={setAcceptedTerms}
              onOpenTerms={() => setLegalDoc('terms')}
              onOpenPrivacy={() => setLegalDoc('privacy')}
              onToggleMode={toggleMode}
              onSubmit={onSubmit}
            />
          </motion.div>
        ) : (
          <div
            key="desktop-form"
            className="fixed inset-0 flex items-center justify-center overflow-hidden bg-ink px-4 py-6 sm:py-8"
          >
            <div
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--color-line)_40%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--color-line)_40%,transparent)_1px,transparent_1px)] bg-[size:48px_48px] opacity-20"
              aria-hidden
            />

            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 h-[640px] w-full max-w-4xl overflow-hidden rounded-3xl border border-line-soft bg-surface shadow-xl shadow-black/10"
            >
              <div className="relative h-full">
                <motion.div
                  className="absolute inset-y-0 left-0 z-10 w-1/2 overflow-y-auto bg-surface"
                  initial={false}
                  animate={{ x: mode === 'login' ? '0%' : '100%' }}
                  transition={slideSpring}
                >
                  <div className="flex min-h-full flex-col justify-center p-9">
                    <div className="mb-5">
                      <BrandMark size="md" showWordmark stacked className="[&_img]:shadow-none" />
                    </div>

                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={mode}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.28 }}
                      >
                        <h1 className="font-display text-3xl font-bold text-snow">
                          {mode === 'login' ? 'Entrar' : 'Criar conta'}
                        </h1>
                        <p className="mt-2 text-sm text-fog">
                          {mode === 'login'
                            ? 'Acesse sua conta para continuar.'
                            : 'Preencha os dados para começar no Prisma Nexus.'}
                        </p>

                        {!configured && (
                          <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
                            Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no arquivo `.env`.
                          </div>
                        )}

                        <form onSubmit={onSubmit} className="mt-5 space-y-3">
                          {mode === 'signup' && (
                            <label className="block">
                              <span className="mb-1.5 block text-xs uppercase tracking-[0.16em] text-fog">
                                Nome
                              </span>
                              <input
                                value={fullName}
                                onChange={(event) => setFullName(event.target.value)}
                                className="h-11 w-full rounded-xl border border-line-soft bg-elevated/70 px-3 text-sm text-snow outline-none focus:border-sky/40"
                                placeholder="Seu nome"
                                autoComplete="name"
                              />
                            </label>
                          )}

                          <label className="block">
                            <span className="mb-1.5 block text-xs uppercase tracking-[0.16em] text-fog">
                              E-mail
                            </span>
                            <input
                              type="email"
                              required
                              value={email}
                              onChange={(event) => setEmail(event.target.value)}
                              className="h-11 w-full rounded-xl border border-line-soft bg-elevated/70 px-3 text-sm text-snow outline-none focus:border-sky/40"
                              placeholder="voce@email.com"
                              autoComplete="email"
                            />
                          </label>

                          <PasswordField
                            value={password}
                            onChange={setPassword}
                            showRequirements={mode === 'signup'}
                            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                            placeholder={mode === 'signup' ? 'Crie uma senha forte' : 'Sua senha'}
                          />

                          {mode === 'signup' && (
                            <label className="flex items-start gap-3 rounded-xl border border-line-soft bg-elevated/40 px-3 py-3 text-sm text-fog">
                              <input
                                type="checkbox"
                                checked={acceptedTerms}
                                onChange={(event) => setAcceptedTerms(event.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-line-soft accent-sky"
                              />
                              <span>
                                Li e aceito os{' '}
                                <button
                                  type="button"
                                  onClick={() => setLegalDoc('terms')}
                                  className="font-semibold text-sky hover:underline"
                                >
                                  Termos de Uso
                                </button>{' '}
                                e a{' '}
                                <button
                                  type="button"
                                  onClick={() => setLegalDoc('privacy')}
                                  className="font-semibold text-sky hover:underline"
                                >
                                  Política de Privacidade
                                </button>
                                .
                              </span>
                            </label>
                          )}

                          <div className="flex items-center justify-between gap-3 pt-1">
                            <span className="text-sm text-fog">Manter-me conectado</span>
                            <ToggleSwitch
                              checked={rememberMe}
                              onChange={setRememberMe}
                              aria-label="Manter-me conectado"
                            />
                          </div>

                          {error && (
                            <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm text-rose-200">
                              {error}
                            </p>
                          )}

                          <button
                            type="submit"
                            disabled={
                              pending ||
                              !configured ||
                              (mode === 'signup' && !acceptedTerms)
                            }
                            className="flex h-11 w-full items-center justify-center rounded-xl bg-sky/90 text-sm font-semibold text-ink transition hover:bg-baby disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {pending
                              ? 'Aguarde...'
                              : mode === 'login'
                                ? 'Entrar'
                                : 'Criar conta'}
                          </button>
                        </form>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </motion.div>

                <motion.div
                  className="absolute inset-y-0 left-0 z-20 w-1/2 overflow-hidden"
                  initial={false}
                  animate={{ x: mode === 'login' ? '100%' : '0%' }}
                  transition={slideSpring}
                >
                  <AuthIntroPanel mode={mode} onToggle={toggleMode} />
                </motion.div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <LegalDocumentModal
        open={legalDoc != null}
        documentId={legalDoc}
        onClose={() => setLegalDoc(null)}
      />
    </>
  )
}

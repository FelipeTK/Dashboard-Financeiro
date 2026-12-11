import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import type { FormEvent, ReactNode } from 'react'
import { APP_LOGO_SRC, APP_NAME, APP_TAGLINE } from '../../config/brand'
import { PasswordField } from './PasswordField'
import { ToggleSwitch } from '../ui/ToggleSwitch'

type AuthMode = 'login' | 'signup'

type AuthMobileViewProps = {
  mode: AuthMode
  fullName: string
  email: string
  password: string
  rememberMe: boolean
  acceptedTerms: boolean
  configured: boolean
  pending: boolean
  error: string | null
  onFullNameChange: (value: string) => void
  onEmailChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onRememberMeChange: (value: boolean) => void
  onAcceptedTermsChange: (value: boolean) => void
  onOpenTerms: () => void
  onOpenPrivacy: () => void
  onToggleMode: () => void
  onSubmit: (event: FormEvent) => void
}

const softField =
  'h-14 w-full rounded-2xl border border-line-soft/80 bg-elevated px-4 text-sm text-snow shadow-[0_10px_30px_-18px_rgba(15,23,42,0.45)] outline-none transition focus:border-sky/50 focus:shadow-[0_12px_32px_-16px_rgba(59,130,246,0.45)]'
const softLabel = 'mb-2 block text-sm font-medium text-fog'

const fieldMotion = {
  hidden: { opacity: 0, y: 18 },
  show: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.08 * index,
      duration: 0.35,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }),
}

function FieldShell({
  index,
  children,
}: {
  index: number
  children: ReactNode
}) {
  return (
    <motion.div custom={index} variants={fieldMotion} initial="hidden" animate="show">
      {children}
    </motion.div>
  )
}

function HeaderPattern() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <motion.span
        className="absolute -left-8 top-6 h-28 w-28 rounded-full border border-white/10"
        animate={{ y: [0, 8, 0], rotate: [0, 12, 0] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.span
        className="absolute right-6 top-10 h-16 w-16 rounded-full border border-white/15"
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
      />
      <motion.span
        className="absolute bottom-16 left-1/3 h-20 w-20 rounded-full bg-white/5"
        animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.span
        className="absolute -right-6 bottom-24 h-32 w-32 rounded-full border border-white/10"
        animate={{ x: [0, -6, 0], y: [0, 6, 0] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(159,208,255,0.22),transparent_45%),radial-gradient(circle_at_80%_10%,rgba(42,108,176,0.35),transparent_40%)]" />
    </div>
  )
}

export function AuthMobileView({
  mode,
  fullName,
  email,
  password,
  rememberMe,
  acceptedTerms,
  configured,
  pending,
  error,
  onFullNameChange,
  onEmailChange,
  onPasswordChange,
  onRememberMeChange,
  onAcceptedTermsChange,
  onOpenTerms,
  onOpenPrivacy,
  onToggleMode,
  onSubmit,
}: AuthMobileViewProps) {
  const isLogin = mode === 'login'
  const canSubmit = configured && !pending && (isLogin || acceptedTerms)

  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-x-hidden bg-surface md:hidden">
      <motion.header
        layout
        className="relative shrink-0 overflow-hidden bg-gradient-to-br from-azure via-sky to-cobalt text-white"
        initial={{ opacity: 0, y: -24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <HeaderPattern />

        <div className="relative z-10 px-5 pb-14 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <AnimatePresence mode="wait" initial={false}>
            {isLogin ? (
              <motion.div
                key="login-header"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28 }}
                className="flex flex-col items-center pt-8"
              >
                <motion.img
                  src={APP_LOGO_SRC}
                  alt={APP_NAME}
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                  className="h-16 w-16 rounded-2xl object-cover shadow-xl shadow-void/30"
                  draggable={false}
                />
                <motion.p
                  className="mt-4 font-display text-lg font-bold tracking-wide"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.15 }}
                >
                  {APP_NAME}
                </motion.p>
                <p className="mt-1 text-xs uppercase tracking-[0.22em] text-white/70">
                  {APP_TAGLINE}
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="signup-header"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28 }}
                className="flex items-center gap-3 pt-3"
              >
                <button
                  type="button"
                  onClick={onToggleMode}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition active:scale-95"
                  aria-label="Voltar para entrar"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="flex-1 text-center pr-10">
                  <h1 className="font-display text-xl font-bold">Criar conta</h1>
                  <p className="mt-0.5 text-xs text-white/75">Comece no {APP_NAME}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <svg
          className="pointer-events-none absolute -bottom-px left-0 block w-[calc(100%+2px)] -translate-x-px text-surface"
          viewBox="0 0 1440 90"
          preserveAspectRatio="none"
          aria-hidden
        >
          <path
            fill="currentColor"
            d="M0,48 C180,90 360,10 540,36 C720,62 900,96 1080,52 C1260,8 1380,28 1440,40 L1440,90 L0,90 Z"
          />
        </svg>
      </motion.header>

      <div className="relative z-10 flex flex-1 flex-col bg-surface px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode}
            initial={{ opacity: 0, x: isLogin ? -28 : 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: isLogin ? 28 : -28 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-1 flex-col"
          >
            {isLogin && (
              <motion.h1
                className="mb-6 text-center font-display text-3xl font-bold text-snow"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                Entrar
              </motion.h1>
            )}

            {!configured && (
              <div className="mb-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
                Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no arquivo `.env`.
              </div>
            )}

            <form onSubmit={onSubmit} className="space-y-4">
              {!isLogin && (
                <FieldShell index={0}>
                  <label className="block">
                    <span className={softLabel}>Nome</span>
                    <input
                      value={fullName}
                      onChange={(event) => onFullNameChange(event.target.value)}
                      className={softField}
                      placeholder="Seu nome"
                      autoComplete="name"
                    />
                  </label>
                </FieldShell>
              )}

              <FieldShell index={isLogin ? 0 : 1}>
                <label className="block">
                  <span className={softLabel}>E-mail</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(event) => onEmailChange(event.target.value)}
                    className={softField}
                    placeholder="voce@email.com"
                    autoComplete="email"
                  />
                </label>
              </FieldShell>

              <FieldShell index={isLogin ? 1 : 2}>
                <PasswordField
                  value={password}
                  onChange={onPasswordChange}
                  showRequirements={!isLogin}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  placeholder={isLogin ? 'Sua senha' : 'Crie uma senha forte'}
                  inputClassName={`${softField} pr-12`}
                  labelClassName={softLabel}
                />
              </FieldShell>

              <div className="space-y-4 pt-5">
                {!isLogin && (
                  <FieldShell index={3}>
                    <label className="flex items-start gap-3 rounded-2xl border border-line-soft bg-elevated/50 px-4 py-3.5 text-sm text-fog shadow-[0_10px_30px_-20px_rgba(15,23,42,0.4)]">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(event) => onAcceptedTermsChange(event.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-line-soft accent-sky"
                      />
                      <span>
                        Li e aceito os{' '}
                        <button
                          type="button"
                          onClick={onOpenTerms}
                          className="font-semibold text-sky"
                        >
                          Termos de Uso
                        </button>{' '}
                        e a{' '}
                        <button
                          type="button"
                          onClick={onOpenPrivacy}
                          className="font-semibold text-sky"
                        >
                          Política de Privacidade
                        </button>
                        .
                      </span>
                    </label>
                  </FieldShell>
                )}

                <FieldShell index={isLogin ? 2 : 4}>
                  <div className="flex items-center justify-between gap-3 px-1 py-1">
                    <span className="text-sm text-fog">Manter-me conectado</span>
                    <ToggleSwitch
                      checked={rememberMe}
                      onChange={onRememberMeChange}
                      aria-label="Manter-me conectado"
                    />
                  </div>
                </FieldShell>

                {error && (
                  <motion.p
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm text-rose-200"
                  >
                    {error}
                  </motion.p>
                )}

                <FieldShell index={isLogin ? 3 : 5}>
                  <motion.button
                    type="submit"
                    disabled={!canSubmit}
                    whileTap={canSubmit ? { scale: 0.98 } : undefined}
                    className="flex h-14 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-azure via-sky to-cobalt text-sm font-semibold text-white shadow-[0_16px_40px_-18px_rgba(59,130,246,0.85)] transition disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {pending ? 'Aguarde...' : isLogin ? 'Entrar' : 'Criar conta'}
                  </motion.button>
                </FieldShell>
              </div>
            </form>

            <motion.button
              type="button"
              onClick={onToggleMode}
              className="mt-auto pt-8 pb-2 text-center text-sm text-fog"
              whileTap={{ scale: 0.98 }}
            >
              {isLogin ? (
                <>
                  Não tem conta?{' '}
                  <span className="font-semibold text-sky">Criar agora</span>
                </>
              ) : (
                <>
                  Já tem conta?{' '}
                  <span className="font-semibold text-sky">Entrar</span>
                </>
              )}
            </motion.button>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

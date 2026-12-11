import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { LegalDocument } from '../../content/legal'
import { OtpInput } from './OtpInput'

type Step = 'email-code' | 'phone' | 'sms-code'

type SecurityVerificationProps = {
  email: string
  onVerifyEmail: (code: string) => Promise<string | null>
  onResendEmail: () => Promise<string | null>
  onSendSms: (phoneE164: string) => Promise<string | null>
  onVerifySms: (phoneE164: string, code: string) => Promise<string | null>
  onBack: () => void
  onOpenLegal: (documentId: LegalDocument['id']) => void
}

function onlyDigits(value: string) {
  return value.replace(/\D/g, '')
}

function formatPhoneMask(digits: string) {
  const d = digits.slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

function toE164Br(localDigits: string) {
  const digits = onlyDigits(localDigits)
  return `+55${digits}`
}

export function SecurityVerification({
  email,
  onVerifyEmail,
  onResendEmail,
  onSendSms,
  onVerifySms,
  onBack,
  onOpenLegal,
}: SecurityVerificationProps) {
  const [step, setStep] = useState<Step>('email-code')
  const [code, setCode] = useState('')
  const [phoneDigits, setPhoneDigits] = useState('')
  const [phoneE164, setPhoneE164] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [resendIn, setResendIn] = useState(0)

  useEffect(() => {
    if (resendIn <= 0) return
    const id = window.setTimeout(() => setResendIn((value) => value - 1), 1000)
    return () => window.clearTimeout(id)
  }, [resendIn])

  const phoneReady = onlyDigits(phoneDigits).length >= 10
  const codeReady = code.length === 6

  const title = useMemo(() => {
    if (step === 'phone') return 'Cadastre seu número para validar a conta:'
    if (step === 'sms-code') return 'Enviamos um código de segurança por SMS.'
    return 'Enviamos um código de segurança para o e-mail:'
  }, [step])

  const submitLabel = useMemo(() => {
    if (step === 'phone') return pending ? 'Enviando...' : 'Enviar código'
    return pending ? 'Validando...' : 'Validar código'
  }, [pending, step])

  const canSubmit =
    !pending &&
    ((step === 'phone' && phoneReady) || ((step === 'email-code' || step === 'sms-code') && codeReady))

  const handleResendEmail = async () => {
    if (resendIn > 0 || pending) return
    setError(null)
    setInfo(null)
    setPending(true)
    const result = await onResendEmail()
    setPending(false)
    if (result) {
      setError(result)
      return
    }
    setInfo('Código reenviado. Confira sua caixa de entrada e o spam.')
    setResendIn(60)
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!canSubmit) return
    setError(null)
    setInfo(null)
    setPending(true)

    if (step === 'email-code') {
      const result = await onVerifyEmail(code)
      setPending(false)
      if (result) {
        setError(result)
        setCode('')
        return
      }
      return
    }

    if (step === 'phone') {
      const e164 = toE164Br(phoneDigits)
      const result = await onSendSms(e164)
      setPending(false)
      if (result) {
        setError(result)
        return
      }
      setPhoneE164(e164)
      setCode('')
      setStep('sms-code')
      setResendIn(60)
      setInfo('Código enviado por SMS.')
      return
    }

    const result = await onVerifySms(phoneE164, code)
    setPending(false)
    if (result) {
      setError(result)
      setCode('')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className="relative z-10 w-full max-w-md rounded-3xl border border-line-soft bg-surface p-6 shadow-xl shadow-black/10 sm:p-8"
    >
      <h1 className="font-display text-2xl font-bold text-snow sm:text-3xl">
        Verificação de segurança
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-fog">
        {title}{' '}
        {step === 'email-code' && (
          <span className="font-semibold text-snow">{email}</span>
        )}
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-6">
        <AnimatePresence mode="wait">
          {step === 'phone' ? (
            <motion.div
              key="phone"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
            >
              <label className="flex items-end gap-3 border-b border-line-soft pb-2">
                <span className="flex items-center gap-2 pb-1 text-sm font-medium text-snow">
                  <span
                    aria-hidden
                    className="inline-block h-3.5 w-5 overflow-hidden rounded-[2px] border border-black/10"
                    style={{
                      background:
                        'linear-gradient(180deg, #009c3b 0 33%, #ffdf00 33% 66%, #002776 66% 100%)',
                    }}
                  />
                  +55
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={formatPhoneMask(phoneDigits)}
                  onChange={(event) => setPhoneDigits(onlyDigits(event.target.value))}
                  placeholder="(00) 00000-0000"
                  className="h-10 w-full border-0 bg-transparent text-sm text-snow outline-none placeholder:text-fog"
                  autoFocus
                />
              </label>
            </motion.div>
          ) : (
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
            >
              <OtpInput value={code} onChange={setCode} disabled={pending} />
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm text-rose-200">
            {error}
          </p>
        )}
        {info && (
          <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">
            {info}
          </p>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="flex h-12 w-full items-center justify-center rounded-full bg-sky text-sm font-semibold uppercase tracking-wide text-ink transition hover:bg-baby disabled:cursor-not-allowed disabled:bg-mist disabled:text-fog"
        >
          {submitLabel}
        </button>
      </form>

      <div className="mt-6 space-y-3 text-center text-sm text-fog">
        {step === 'email-code' && (
          <>
            <p>
              Não recebeu o código?{' '}
              <button
                type="button"
                disabled={pending || resendIn > 0}
                onClick={() => void handleResendEmail()}
                className="font-semibold text-sky transition hover:text-baby disabled:opacity-50"
              >
                {resendIn > 0 ? `Reenviar em ${resendIn}s` : 'Reenviar código'}
              </button>
            </p>
            <p>Problemas com o código?</p>
            <p>
              ou{' '}
              <button
                type="button"
                onClick={() => {
                  setStep('phone')
                  setError(null)
                  setInfo(null)
                  setCode('')
                }}
                className="font-semibold text-sky transition hover:text-baby"
              >
                Receber código por SMS
              </button>
            </p>
          </>
        )}

        {step === 'sms-code' && (
          <p>
            Não recebeu o SMS?{' '}
            <button
              type="button"
              disabled={pending || resendIn > 0}
              onClick={() => {
                setStep('phone')
                setError(null)
                setInfo(null)
                setCode('')
              }}
              className="font-semibold text-sky transition hover:text-baby disabled:opacity-50"
            >
              {resendIn > 0 ? `Aguarde ${resendIn}s` : 'Alterar número'}
            </button>
          </p>
        )}

        {step === 'phone' && (
          <button
            type="button"
            onClick={() => {
              setStep('email-code')
              setError(null)
              setInfo(null)
            }}
            className="font-semibold text-sky transition hover:text-baby"
          >
            Voltar para o código por e-mail
          </button>
        )}

        <button
          type="button"
          onClick={onBack}
          className="block w-full text-fog transition hover:text-snow"
        >
          Voltar ao cadastro
        </button>

        <p className="pt-2 text-xs text-fog/80">
          Ao continuar, você concorda com os{' '}
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="font-semibold text-sky hover:underline"
          >
            Termos de Uso
          </button>{' '}
          e a{' '}
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="font-semibold text-sky hover:underline"
          >
            Política de Privacidade
          </button>
          .
        </p>
      </div>
    </motion.div>
  )
}

import { AnimatePresence, motion } from 'framer-motion'
import { Check, Eye, EyeOff, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { evaluatePassword, isPasswordStrong } from '../../lib/passwordRules'

type PasswordFieldProps = {
  value: string
  onChange: (value: string) => void
  showRequirements?: boolean
  placeholder?: string
  required?: boolean
  autoComplete?: string
  inputClassName?: string
  labelClassName?: string
}

const defaultInputClass =
  'h-11 w-full rounded-xl border border-line-soft bg-elevated/70 px-3 pr-11 text-sm text-snow outline-none focus:border-sky/40'

export function PasswordField({
  value,
  onChange,
  showRequirements = false,
  placeholder = 'Digite sua senha',
  required = true,
  autoComplete = 'current-password',
  inputClassName,
  labelClassName = 'mb-1.5 block text-xs uppercase tracking-[0.16em] text-fog',
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const [focused, setFocused] = useState(false)
  const [hideWhenStrong, setHideWhenStrong] = useState(false)
  const inputId = useId()
  const rules = evaluatePassword(value)
  const started = value.length > 0
  const strong = isPasswordStrong(value)

  useEffect(() => {
    if (!started || !strong) {
      setHideWhenStrong(false)
      return
    }

    if (!focused) {
      setHideWhenStrong(true)
      return
    }

    const timer = window.setTimeout(() => setHideWhenStrong(true), 700)
    return () => window.clearTimeout(timer)
  }, [started, strong, focused])

  const requirementsVisible =
    showRequirements && started && !(strong && hideWhenStrong)

  return (
    <div>
      <label htmlFor={inputId} className="block">
        <span className={labelClassName}>Senha</span>
        <div className="relative">
          <input
            id={inputId}
            type={visible ? 'text' : 'password'}
            required={required}
            value={value}
            onChange={(event) => onChange(event.target.value.replace(/\s/g, ''))}
            onKeyDown={(event) => {
              if (event.key === ' ') event.preventDefault()
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoComplete={autoComplete}
            className={inputClassName ?? defaultInputClass}
            placeholder={placeholder}
          />
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-fog transition hover:bg-mist/50 hover:text-snow"
            aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </label>

      <AnimatePresence initial={false}>
        {requirementsVisible && (
          <motion.ul
            key="password-rules"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="mt-3 space-y-1.5 overflow-hidden"
            aria-live="polite"
          >
            {rules.map((rule) => {
              const tone = rule.passed ? 'text-emerald-600' : 'text-rose-500'

              return (
                <li key={rule.id} className={`flex items-center gap-2 text-xs ${tone}`}>
                  {rule.passed ? (
                    <Check className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <X className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{rule.label}</span>
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

import { useAuth } from '../../context/AuthContext'
import { formatMoneyDigits, parseMoneyDigits } from '../../lib/format'

type MoneyInputProps = {
  value: number
  onChange: (value: number) => void
  placeholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
  id?: string
  name?: string
}

const defaultClass =
  'h-10 w-full rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none focus:border-sky/40'

export function MoneyInput({
  value,
  onChange,
  placeholder = '0,00',
  required,
  disabled,
  className = defaultClass,
  id,
  name,
}: MoneyInputProps) {
  const { profile } = useAuth()
  const currency = profile?.currency ?? 'BRL'
  const display = value > 0 ? formatMoneyDigits(value, currency) : ''

  return (
    <input
      id={id}
      name={name}
      inputMode="decimal"
      autoComplete="off"
      required={required}
      disabled={disabled}
      value={display}
      placeholder={placeholder}
      onChange={(event) => onChange(parseMoneyDigits(event.target.value))}
      className={className}
    />
  )
}

import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MONTH_LABELS } from '../../lib/period'

type DatePickerProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
  id?: string
  name?: string
  'aria-label'?: string
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const

function parseISODate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T12:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function toISODate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatDisplay(value: string) {
  const date = parseISODate(value)
  if (!date) return ''
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

const triggerClass =
  'flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-line-soft bg-panel px-3 text-left text-sm outline-none transition focus:border-sky/40 disabled:cursor-not-allowed disabled:opacity-50'

export function DatePicker({
  value,
  onChange,
  placeholder = 'Data',
  required,
  disabled,
  className = '',
  id,
  name,
  'aria-label': ariaLabel,
}: DatePickerProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const selected = parseISODate(value)
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(() => selected ?? new Date())

  useEffect(() => {
    const next = parseISODate(value)
    if (next) setCursor(next)
  }, [value])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const cells = useMemo(() => {
    const year = cursor.getFullYear()
    const month = cursor.getMonth()
    const startOffset = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const prevMonthDays = new Date(year, month, 0).getDate()
    const items: Array<{ date: Date; inMonth: boolean; key: string }> = []

    for (let i = startOffset - 1; i >= 0; i -= 1) {
      const day = prevMonthDays - i
      const date = new Date(year, month - 1, day)
      items.push({ date, inMonth: false, key: `p-${toISODate(date)}` })
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, month, day)
      items.push({ date, inMonth: true, key: `c-${toISODate(date)}` })
    }
    let nextDay = 1
    while (items.length < 42) {
      const date = new Date(year, month + 1, nextDay)
      items.push({ date, inMonth: false, key: `n-${toISODate(date)}` })
      nextDay += 1
    }
    return items
  }, [cursor])

  const today = new Date()
  const title = `${MONTH_LABELS[cursor.getMonth()]} ${cursor.getFullYear()}`

  const choose = (date: Date) => {
    onChange(toISODate(date))
    setOpen(false)
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {name ? <input type="hidden" name={name} value={value} required={required} /> : null}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel || placeholder}
        aria-required={required || undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={`${triggerClass} ${open ? 'border-sky/40' : ''}`}
      >
        <span className={selected ? 'truncate text-snow' : 'truncate text-fog'}>
          {selected ? formatDisplay(value) : placeholder}
        </span>
        <CalendarDays
          size={16}
          className={`shrink-0 transition ${open ? 'text-sky' : 'text-fog'}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Selecionar data"
          className="absolute left-0 right-0 z-50 mt-1 rounded-2xl border border-line bg-surface p-3 shadow-xl shadow-void/30 sm:left-auto sm:right-0 sm:w-[19rem]"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Mês anterior"
              onClick={() =>
                setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
              }
              className="rounded-lg p-1.5 text-fog transition hover:bg-sky/15 hover:text-baby"
            >
              <ChevronLeft size={16} />
            </button>
            <p className="font-display text-sm font-semibold text-snow">{title}</p>
            <button
              type="button"
              aria-label="Próximo mês"
              onClick={() =>
                setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
              }
              className="rounded-lg p-1.5 text-fog transition hover:bg-sky/15 hover:text-baby"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 gap-1">
            {WEEKDAYS.map((day) => (
              <span
                key={day}
                className="py-1 text-center text-[10px] font-semibold uppercase tracking-wide text-fog"
              >
                {day}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map(({ date, inMonth, key }) => {
              const isSelected = selected ? sameDay(date, selected) : false
              const isToday = sameDay(date, today)
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => choose(date)}
                  className={`flex h-9 items-center justify-center rounded-lg text-sm transition ${
                    isSelected
                      ? 'bg-sky/90 font-semibold text-ink'
                      : isToday
                        ? 'border border-sky/50 text-baby hover:bg-sky/15'
                        : inMonth
                          ? 'text-snow hover:bg-sky/15 hover:text-baby'
                          : 'text-fog/45 hover:bg-mist/50'
                  }`}
                >
                  {date.getDate()}
                </button>
              )
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line-soft pt-3">
            <button
              type="button"
              onClick={() => {
                onChange('')
                setOpen(false)
              }}
              className="rounded-lg px-2 py-1 text-xs font-medium text-fog transition hover:bg-mist/60 hover:text-cloud"
            >
              Limpar
            </button>
            <button
              type="button"
              onClick={() => choose(new Date())}
              className="rounded-lg px-2 py-1 text-xs font-medium text-baby transition hover:bg-sky/15"
            >
              Hoje
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

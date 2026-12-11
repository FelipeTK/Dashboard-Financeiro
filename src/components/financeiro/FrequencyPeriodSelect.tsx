import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { MONTH_LABELS } from '../../lib/period'

export type FrequencyPreset = '7d' | '30d' | '1y' | 'custom'

type FrequencyPeriodSelectProps = {
  preset: FrequencyPreset
  start: string
  end: string
  onPresetChange: (preset: Exclude<FrequencyPreset, 'custom'>) => void
  onCustomChange: (range: { start: string; end: string }) => void
  className?: string
}

const PRESETS: Array<{ value: Exclude<FrequencyPreset, 'custom'>; label: string }> = [
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
  { value: '1y', label: 'Último 1 ano' },
]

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

function isBetween(date: Date, start: Date, end: Date) {
  const t = date.getTime()
  return t > start.getTime() && t < end.getTime()
}

const triggerClass =
  'flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-line-soft bg-panel px-3 text-left text-sm outline-none transition focus:border-sky/40'

export function FrequencyPeriodSelect({
  preset,
  start,
  end,
  onPresetChange,
  onCustomChange,
  className = '',
}: FrequencyPeriodSelectProps) {
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [panel, setPanel] = useState<'presets' | 'calendar'>('presets')
  const startDate = parseISODate(start)
  const endDate = parseISODate(end)
  const [cursor, setCursor] = useState(() => endDate ?? startDate ?? new Date())
  const [draftStart, setDraftStart] = useState<string | null>(null)
  const [hoverDate, setHoverDate] = useState<Date | null>(null)

  useEffect(() => {
    if (!open) {
      setPanel('presets')
      setDraftStart(null)
      setHoverDate(null)
      return
    }
    if (preset === 'custom') {
      setPanel('calendar')
      setDraftStart(null)
      const next = endDate ?? startDate
      if (next) setCursor(next)
    } else {
      setPanel('presets')
    }
  }, [open, preset, start, end])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (panel === 'calendar' && preset !== 'custom') {
          setPanel('presets')
          setDraftStart(null)
          setHoverDate(null)
          return
        }
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, panel, preset])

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

  const title = `${MONTH_LABELS[cursor.getMonth()]} ${cursor.getFullYear()}`
  const presetLabel = PRESETS.find((item) => item.value === preset)?.label
  const customLabel =
    start && end
      ? start === end
        ? formatDisplay(start)
        : `${formatDisplay(start)} – ${formatDisplay(end)}`
      : 'Personalizado'

  const triggerLabel = preset === 'custom' ? customLabel : presetLabel ?? 'Período'

  const previewStart = draftStart ? parseISODate(draftStart) : startDate
  const previewEnd = draftStart ? hoverDate : endDate

  const chooseDay = (date: Date) => {
    const iso = toISODate(date)
    if (!draftStart) {
      setDraftStart(iso)
      setHoverDate(date)
      return
    }

    let nextStart = draftStart
    let nextEnd = iso
    if (nextEnd < nextStart) {
      nextStart = iso
      nextEnd = draftStart
    }
    onCustomChange({ start: nextStart, end: nextEnd })
    setDraftStart(null)
    setHoverDate(null)
    setOpen(false)
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label="Período da frequência"
        onClick={() => setOpen((prev) => !prev)}
        className={`${triggerClass} ${open ? 'border-sky/40' : ''}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {preset === 'custom' ? (
            <CalendarDays size={15} className="shrink-0 text-sky" />
          ) : null}
          <span className="truncate text-snow">{triggerLabel}</span>
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-fog transition ${open ? 'rotate-180 text-sky' : ''}`}
        />
      </button>

      {open && panel === 'presets' ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute right-0 z-50 mt-1 w-full min-w-[14rem] overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-xl shadow-void/30"
        >
          {PRESETS.map((option) => {
            const selected = option.value === preset
            return (
              <li key={option.value} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onPresetChange(option.value)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                    selected
                      ? 'bg-sky/90 font-medium text-ink'
                      : 'text-snow hover:bg-sky/15 hover:text-baby'
                  }`}
                >
                  {option.label}
                </button>
              </li>
            )
          })}
          <li role="presentation">
            <button
              type="button"
              role="option"
              aria-selected={preset === 'custom'}
              onClick={() => {
                setPanel('calendar')
                setDraftStart(null)
                setHoverDate(null)
                const next = endDate ?? startDate ?? new Date()
                setCursor(next)
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                preset === 'custom'
                  ? 'bg-sky/90 font-medium text-ink'
                  : 'text-snow hover:bg-sky/15 hover:text-baby'
              }`}
            >
              <span>Personalizado</span>
              <CalendarDays size={15} className="shrink-0 opacity-90" />
            </button>
          </li>
        </ul>
      ) : null}

      {open && panel === 'calendar' ? (
        <div
          id={listId}
          role="dialog"
          aria-label="Selecionar período personalizado"
          className="absolute right-0 z-50 mt-1 w-[19rem] rounded-2xl border border-line bg-surface p-3 shadow-xl shadow-void/30"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setPanel('presets')
                setDraftStart(null)
                setHoverDate(null)
              }}
              className="rounded-lg px-2 py-1 text-xs font-medium text-fog transition hover:bg-mist/60 hover:text-cloud"
            >
              Voltar
            </button>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-baby">
              Personalizado
              <CalendarDays size={13} />
            </p>
          </div>

          <p className="mb-2 text-center text-[11px] text-fog">
            {draftStart ? 'Agora escolha a data final' : 'Escolha a data inicial e depois a final'}
          </p>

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
              const rangeStart =
                previewStart && previewEnd
                  ? previewStart.getTime() <= previewEnd.getTime()
                    ? previewStart
                    : previewEnd
                  : previewStart
              const rangeEnd =
                previewStart && previewEnd
                  ? previewStart.getTime() <= previewEnd.getTime()
                    ? previewEnd
                    : previewStart
                  : null

              const isStart = rangeStart ? sameDay(date, rangeStart) : false
              const isEnd = rangeEnd ? sameDay(date, rangeEnd) : false
              const inRange =
                rangeStart && rangeEnd ? isBetween(date, rangeStart, rangeEnd) : false
              const isEdge = isStart || isEnd

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => chooseDay(date)}
                  onMouseEnter={() => {
                    if (draftStart) setHoverDate(date)
                  }}
                  className={`flex h-9 items-center justify-center rounded-lg text-sm transition ${
                    isEdge
                      ? 'bg-sky font-semibold text-ink'
                      : inRange
                        ? 'bg-sky/20 text-baby'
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
        </div>
      ) : null}
    </div>
  )
}

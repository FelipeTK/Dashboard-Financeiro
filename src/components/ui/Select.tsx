import { ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { CategoryGlyph } from '../financeiro/CategoryGlyph'

export type SelectOption = {
  value: string
  label: string
  disabled?: boolean
  color?: string
  icon?: string
}

type SelectProps = {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
  id?: string
  name?: string
  'aria-label'?: string
}

const triggerClass =
  'flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-line-soft bg-panel px-3 text-left text-sm outline-none transition focus:border-sky/40 disabled:cursor-not-allowed disabled:opacity-50'

function OptionMark({
  color,
  icon,
  size = 'sm',
}: {
  color?: string
  icon?: string
  size?: 'sm' | 'md'
}) {
  if (icon) {
    return <CategoryGlyph icon={icon} color={color} size={size} />
  }
  if (!color) return null
  return (
    <span
      aria-hidden
      className={`shrink-0 rounded-full border border-white/15 ${
        size === 'md' ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'
      }`}
      style={{ backgroundColor: color }}
    />
  )
}

export function Select({
  value,
  onChange,
  options,
  placeholder = 'Selecione',
  required,
  disabled,
  className = '',
  id,
  name,
  'aria-label': ariaLabel,
}: SelectProps) {
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const selected = options.find((option) => option.value === value)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const choose = (next: string) => {
    onChange(next)
    setOpen(false)
  }

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setOpen(true)
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      {name ? <input type="hidden" name={name} value={value} required={required} /> : null}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-required={required || undefined}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={onTriggerKeyDown}
        className={`${triggerClass} ${open ? 'border-sky/40' : ''}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <OptionMark color={selected?.color} icon={selected?.icon} size="md" />
          <span className={selected ? 'truncate text-snow' : 'truncate text-fog'}>
            {selected?.label || placeholder}
          </span>
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-fog transition ${open ? 'rotate-180 text-sky' : ''}`}
        />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-activedescendant={selected ? `${listId}-${selected.value}` : undefined}
          className="absolute left-0 right-0 z-50 mt-1 max-h-56 overflow-auto rounded-xl border border-line bg-surface p-1 shadow-xl shadow-void/30"
        >
          {options.map((option) => {
            const isSelected = option.value === value
            return (
              <li key={option.value || '__empty'} role="presentation">
                <button
                  id={`${listId}-${option.value || 'empty'}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={option.disabled}
                  onClick={() => choose(option.value)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition disabled:opacity-40 ${
                    isSelected
                      ? 'bg-sky/90 font-medium text-ink'
                      : 'text-snow hover:bg-sky/15 hover:text-baby'
                  }`}
                >
                  <OptionMark color={option.color} icon={option.icon} size="md" />
                  <span className="truncate">{option.label}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

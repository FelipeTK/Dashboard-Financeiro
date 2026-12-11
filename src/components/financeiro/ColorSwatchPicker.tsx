import { ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'

export const CATEGORY_COLOR_PRESETS = [
  '#7eb8ff',
  '#4ade80',
  '#fb7185',
  '#fbbf24',
  '#a78bfa',
  '#38bdf8',
  '#f472b6',
  '#94a3b8',
  '#34d399',
  '#f97316',
  '#ef4444',
  '#22d3ee',
  '#818cf8',
  '#e879f9',
  '#14b8a6',
  '#64748b',
]

type ColorSwatchPickerProps = {
  value: string
  onChange: (color: string) => void
  visibleCount?: number
  className?: string
}

export function ColorSwatchPicker({
  value,
  onChange,
  visibleCount = 3,
  className = '',
}: ColorSwatchPickerProps) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  const rootRef = useRef<HTMLDivElement>(null)
  const colorInputRef = useRef<HTMLInputElement>(null)
  const onChangeRef = useRef(onChange)
  const panelId = useId()
  const visible = CATEGORY_COLOR_PRESETS.slice(0, visibleCount)
  const extras = CATEGORY_COLOR_PRESETS.slice(visibleCount)
  const preview = open ? draft : value
  const selectedInVisible = visible.some(
    (color) => color.toLowerCase() === value.toLowerCase(),
  )

  onChangeRef.current = onChange

  useEffect(() => {
    setDraft(value)
  }, [value])

  useEffect(() => {
    const input = colorInputRef.current
    if (!input) return

    // `change` só dispara ao fechar o seletor nativo — evita re-render a cada pixel.
    const commit = () => {
      onChangeRef.current(input.value)
    }
    input.addEventListener('change', commit)
    return () => input.removeEventListener('change', commit)
  }, [open])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setDraft(value)
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDraft(value)
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, value])

  return (
    <div ref={rootRef} className={`relative flex h-10 items-center gap-2 ${className}`}>
      <div className="flex items-center gap-1.5">
        {visible.map((color) => {
          const selected = color.toLowerCase() === value.toLowerCase()
          return (
            <button
              key={color}
              type="button"
              onClick={() => onChange(color)}
              className={`h-6 w-6 rounded-full border ${
                selected
                  ? 'border-snow ring-2 ring-sky/40 ring-offset-1 ring-offset-panel'
                  : 'border-white/25'
              }`}
              style={{ backgroundColor: color }}
              aria-label={`Usar cor ${color}`}
              aria-pressed={selected}
            />
          )
        })}
      </div>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-7 items-center gap-1.5 rounded-full border px-2 text-xs ${
          open || !selectedInVisible
            ? 'border-sky/40 bg-sky/15 text-baby'
            : 'border-line-soft bg-panel text-fog hover:text-snow'
        }`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Mais cores"
      >
        <span
          className="h-3.5 w-3.5 rounded-full border border-white/30"
          style={{ backgroundColor: preview }}
        />
        <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute left-0 top-[calc(100%+0.4rem)] z-30 w-56 rounded-2xl border border-line-soft bg-elevated p-3 shadow-xl shadow-black/20"
        >
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-fog">
            Mais cores
          </p>
          <div className="grid grid-cols-6 gap-2">
            {extras.map((color) => {
              const selected = color.toLowerCase() === value.toLowerCase()
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => {
                    setDraft(color)
                    onChange(color)
                    setOpen(false)
                  }}
                  className={`h-6 w-6 rounded-full border ${
                    selected
                      ? 'border-snow ring-2 ring-sky/40'
                      : 'border-white/25'
                  }`}
                  style={{ backgroundColor: color }}
                  aria-label={`Usar cor ${color}`}
                />
              )
            })}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <label
              className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full border-2 border-sky/70 ring-2 ring-sky/25 ring-offset-2 ring-offset-elevated"
              style={{ backgroundColor: draft }}
              title="Cor personalizada"
            >
              <input
                ref={colorInputRef}
                type="color"
                value={draft}
                onInput={(event) => setDraft(event.currentTarget.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                aria-label="Cor personalizada"
              />
            </label>
            <span className="text-xs text-fog">Personalizada</span>
          </div>
        </div>
      )}
    </div>
  )
}

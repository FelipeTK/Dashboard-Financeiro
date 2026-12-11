import { Info } from 'lucide-react'
import type { ReactNode } from 'react'

export function FormSection({
  title,
  info,
  children,
}: {
  title: string
  /** Texto exibido no tooltip do ícone de informação. */
  info?: string
  children: ReactNode
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-line-soft bg-elevated/30 p-4">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold text-snow">{title}</h3>
        {info && (
          <span className="group relative inline-flex">
            <button
              type="button"
              className="rounded-full p-0.5 text-fog transition hover:text-baby"
              aria-label={`Informações: ${title}`}
            >
              <Info className="h-3.5 w-3.5" />
            </button>
            <span
              role="tooltip"
              className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 w-64 -translate-x-1/2 rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-fog opacity-0 shadow-xl transition group-hover:opacity-100 group-focus-within:opacity-100"
            >
              {info}
            </span>
          </span>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  )
}

export function FieldLabel({
  label,
  children,
  className = '',
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`block text-xs text-fog ${className}`}>
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  )
}

export const fieldClass =
  'h-10 w-full rounded-xl border border-line-soft bg-panel px-3 text-sm text-snow outline-none focus:border-sky/40'

export const areaClass =
  'min-h-24 w-full rounded-xl border border-line-soft bg-panel px-3 py-2 text-sm text-snow outline-none focus:border-sky/40'

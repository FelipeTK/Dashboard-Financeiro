import { Loader2 } from 'lucide-react'

type LoadingStateProps = {
  label?: string
  /** compact = inline/card; screen = tela cheia */
  variant?: 'compact' | 'screen' | 'inline'
  className?: string
}

export function LoadingState({
  label = 'Carregando',
  variant = 'compact',
  className = '',
}: LoadingStateProps) {
  if (variant === 'inline') {
    return (
      <span
        className={`inline-flex items-center gap-2 text-sm text-fog ${className}`}
        role="status"
        aria-live="polite"
      >
        <Loader2 size={16} className="animate-spin text-sky" aria-hidden />
        <span>{label}</span>
      </span>
    )
  }

  if (variant === 'screen') {
    return (
      <div
        className={`flex min-h-dvh flex-col items-center justify-center gap-4 bg-ink ${className}`}
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="relative flex h-14 w-14 items-center justify-center">
          <span className="absolute inset-0 rounded-full border-2 border-sky/20" />
          <Loader2 size={28} className="animate-spin text-sky" aria-hidden />
        </div>
        <p className="text-sm font-medium text-fog">{label}</p>
      </div>
    )
  }

  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 rounded-2xl border border-line-soft bg-elevated/40 px-4 py-12 ${className}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="relative flex h-12 w-12 items-center justify-center">
        <span className="absolute inset-0 animate-pulse rounded-full bg-sky/10" />
        <Loader2 size={24} className="animate-spin text-sky" aria-hidden />
      </div>
      <p className="text-sm font-medium text-fog">{label}</p>
    </div>
  )
}

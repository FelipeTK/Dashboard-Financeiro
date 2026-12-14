import { APP_LOGO_SRC, APP_NAME, APP_SHORT_NAME, APP_SUBTITLE } from '../../config/brand'

type BrandMarkProps = {
  size?: 'sm' | 'md' | 'lg'
  showWordmark?: boolean
  stacked?: boolean
  className?: string
}

const sizeMap = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
} as const

export function BrandMark({
  size = 'md',
  showWordmark = false,
  stacked = false,
  className = '',
}: BrandMarkProps) {
  return (
    <div className={`flex min-w-0 items-center gap-3 ${className}`}>
      <img
        src={APP_LOGO_SRC}
        alt={APP_NAME}
        className={`${sizeMap[size]} shrink-0 rounded-xl object-cover shadow-[0_0_18px_rgba(126,184,255,0.28)]`}
        draggable={false}
      />
      {showWordmark && (
        <div className="min-w-0">
          <p
            className={`truncate font-display font-bold tracking-wide text-snow ${
              size === 'lg' ? 'text-xl' : 'text-sm'
            }`}
          >
            {APP_SHORT_NAME}
          </p>
          <p
            className={`truncate font-medium uppercase text-fog ${
              stacked ? 'text-xs tracking-[0.2em]' : 'text-[11px] tracking-[0.18em]'
            }`}
          >
            {APP_SUBTITLE}
          </p>
        </div>
      )}
    </div>
  )
}

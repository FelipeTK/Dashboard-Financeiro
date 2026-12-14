import { resolveCategoryIcon } from '../../lib/categoryIcons'

type CategoryGlyphProps = {
  icon?: string | null
  color?: string | null
  size?: 'sm' | 'md'
  className?: string
}

const boxSize = {
  sm: 'h-6 w-6 rounded-lg',
  md: 'h-8 w-8 rounded-xl',
} as const

const iconSize = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
} as const

export function CategoryGlyph({
  icon,
  color,
  size = 'sm',
  className = '',
}: CategoryGlyphProps) {
  const Icon = resolveCategoryIcon(icon)
  const tone = color || '#7eb8ff'

  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center ${boxSize[size]} ${className}`}
      style={{ backgroundColor: `${tone}22`, color: tone }}
    >
      <Icon className={iconSize[size]} />
    </span>
  )
}

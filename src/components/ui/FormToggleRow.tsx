import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { ToggleSwitch } from './ToggleSwitch'

type FormToggleRowProps = {
  icon: LucideIcon
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  children?: ReactNode
}

export function FormToggleRow({
  icon: Icon,
  label,
  checked,
  onChange,
  children,
}: FormToggleRowProps) {
  return (
    <div className="rounded-xl border border-line-soft bg-panel/60 px-3 py-2.5">
      <div className="flex items-center gap-3">
        <Icon size={16} className="shrink-0 text-fog" />
        <span className="flex-1 text-sm text-cloud">{label}</span>
        <ToggleSwitch checked={checked} onChange={onChange} aria-label={label} />
      </div>
      {children ? <div className="mt-3 border-t border-line-soft/70 pt-3">{children}</div> : null}
    </div>
  )
}

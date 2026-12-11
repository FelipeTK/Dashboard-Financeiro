import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { useFinancePeriodOptional } from '../../context/FinancePeriodContext'
import { MonthYearPicker } from './MonthYearPicker'

type PageHeaderProps = {
  eyebrow?: string
  title: string
  description: string
  actions?: ReactNode
  showPeriodPicker?: boolean
}

export function PageHeader({
  eyebrow = 'Financeiro',
  title,
  description,
  actions,
  showPeriodPicker,
}: PageHeaderProps) {
  const periodCtx = useFinancePeriodOptional()
  const shouldShowPeriod = showPeriodPicker ?? Boolean(periodCtx)

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-8 flex flex-col gap-4"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-sky">
            {eyebrow}
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-snow sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-fog">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {shouldShowPeriod && periodCtx && (
        <div className="flex justify-center pt-1">
          <MonthYearPicker />
        </div>
      )}
    </motion.div>
  )
}

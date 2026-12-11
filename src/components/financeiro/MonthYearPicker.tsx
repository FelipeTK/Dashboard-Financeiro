import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useFinancePeriod } from '../../context/FinancePeriodContext'
import {
  currentPeriod,
  formatPeriodLabel,
  isSamePeriod,
  MONTH_SHORT,
  type FinancePeriod,
} from '../../lib/period'

export function MonthYearPicker() {
  const { period, setPeriod, goToCurrentMonth } = useFinancePeriod()
  const [open, setOpen] = useState(false)
  const [draftYear, setDraftYear] = useState(period.year)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) setDraftYear(period.year)
  }, [open, period.year])

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  const selectMonth = (month: number) => {
    const next: FinancePeriod = { year: draftYear, month }
    setPeriod(next)
    setOpen(false)
  }

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 rounded-full border border-line-soft bg-elevated/80 px-4 py-2 text-sm font-medium capitalize text-snow shadow-sm transition hover:border-sky/40 hover:bg-elevated"
        aria-expanded={open}
      >
        <span>{formatPeriodLabel(period)}</span>
        <ChevronDown
          size={16}
          className={`text-fog transition ${open ? 'rotate-180 text-sky' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute left-1/2 top-[calc(100%+0.55rem)] z-50 w-[min(100vw-2rem,20rem)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl shadow-void/40"
          >
            <div className="flex items-center justify-between bg-sky px-3 py-3 text-ink">
              <button
                type="button"
                onClick={() => setDraftYear((year) => year - 1)}
                className="rounded-lg p-1.5 transition hover:bg-white/20"
                aria-label="Ano anterior"
              >
                <ChevronLeft size={18} />
              </button>
              <p className="font-display text-lg font-bold tracking-wide text-ink">{draftYear}</p>
              <button
                type="button"
                onClick={() => setDraftYear((year) => year + 1)}
                className="rounded-lg p-1.5 transition hover:bg-white/20"
                aria-label="Próximo ano"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1 bg-panel p-3">
              {MONTH_SHORT.map((label, index) => {
                const month = index + 1
                const selected = period.year === draftYear && period.month === month
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => selectMonth(month)}
                    className={`rounded-xl px-2 py-3 text-xs font-semibold tracking-wide transition ${
                      selected
                        ? 'bg-sky/20 text-sky'
                        : 'text-fog hover:bg-mist/60 hover:text-snow'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            <div className="flex items-center justify-between border-t border-line-soft bg-panel px-4 py-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs font-semibold uppercase tracking-[0.14em] text-sky transition hover:text-baby"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  goToCurrentMonth()
                  setOpen(false)
                }}
                className="text-xs font-semibold uppercase tracking-[0.14em] text-sky transition hover:text-baby"
              >
                Mês atual
              </button>
            </div>

            {!isSamePeriod(period, currentPeriod()) && (
              <p className="border-t border-line-soft px-4 py-2 text-center text-[11px] text-fog">
                Visualizando período diferente do mês atual
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

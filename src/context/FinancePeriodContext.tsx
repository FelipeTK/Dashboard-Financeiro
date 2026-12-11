import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  currentPeriod,
  type FinancePeriod,
} from '../lib/period'

type FinancePeriodContextValue = {
  period: FinancePeriod
  setPeriod: (period: FinancePeriod) => void
  goToCurrentMonth: () => void
}

const STORAGE_KEY = 'df-finance-period'
const FinancePeriodContext = createContext<FinancePeriodContextValue | null>(null)

function readStoredPeriod(): FinancePeriod {
  if (typeof window === 'undefined') return currentPeriod()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return currentPeriod()
    const parsed = JSON.parse(raw) as FinancePeriod
    if (
      typeof parsed.year === 'number' &&
      typeof parsed.month === 'number' &&
      parsed.month >= 1 &&
      parsed.month <= 12
    ) {
      return parsed
    }
  } catch {
    // ignore
  }
  return currentPeriod()
}

export function FinancePeriodProvider({ children }: { children: ReactNode }) {
  const [period, setPeriodState] = useState<FinancePeriod>(() => readStoredPeriod())

  const setPeriod = useCallback((next: FinancePeriod) => {
    setPeriodState(next)
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }, [])

  const goToCurrentMonth = useCallback(() => {
    setPeriod(currentPeriod())
  }, [setPeriod])

  const value = useMemo(
    () => ({ period, setPeriod, goToCurrentMonth }),
    [period, setPeriod, goToCurrentMonth],
  )

  return (
    <FinancePeriodContext.Provider value={value}>{children}</FinancePeriodContext.Provider>
  )
}

export function useFinancePeriod() {
  const ctx = useContext(FinancePeriodContext)
  if (!ctx) throw new Error('useFinancePeriod must be used within FinancePeriodProvider')
  return ctx
}

export function useFinancePeriodOptional() {
  return useContext(FinancePeriodContext)
}

import { Outlet } from 'react-router-dom'
import { FinancePeriodProvider } from '../../context/FinancePeriodContext'

export function FinanceLayout() {
  return (
    <FinancePeriodProvider>
      <Outlet />
    </FinancePeriodProvider>
  )
}

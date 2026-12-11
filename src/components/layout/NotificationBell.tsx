import { AnimatePresence, motion } from 'framer-motion'
import { Bell, CheckCircle2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDueReminders } from '../../hooks/useDueReminders'
import { formatCurrency } from '../../lib/format'

export function NotificationBell() {
  const { reminders, summary, permission, requestPermission, refresh } = useDueReminders()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  const hasItems = summary.total > 0

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={async () => {
          const nextOpen = !open
          setOpen(nextOpen)
          if (nextOpen) {
            if (permission !== 'granted') await requestPermission()
            await refresh()
          }
        }}
        className="relative rounded-xl border border-line-soft bg-elevated/60 p-2.5 text-fog transition hover:border-sky/30 hover:text-sky"
        aria-label="Notificações"
        aria-expanded={open}
      >
        <Bell size={16} />
        {hasItems && (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-sky px-1 text-[10px] font-bold text-ink">
            {summary.total > 9 ? '9+' : summary.total}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="absolute left-0 top-[calc(100%+0.45rem)] z-50 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl shadow-void/40"
          >
            <div className="border-b border-line-soft px-4 py-3">
              <p className="text-sm font-semibold text-snow">Lembretes de hoje</p>
              <p className="mt-0.5 text-xs text-fog">
                {hasItems
                  ? `${summary.payCount} a pagar · ${summary.receiveCount} a receber`
                  : 'Nada pendente para hoje'}
              </p>
            </div>

            <div className="max-h-72 overflow-y-auto p-2 scrollbar-thin">
              {!hasItems ? (
                <div className="flex flex-col items-center gap-2 px-3 py-8 text-center text-fog">
                  <CheckCircle2 size={22} className="text-sky/70" />
                  <p className="text-sm">Sem pagamentos ou recebimentos pendentes hoje.</p>
                </div>
              ) : (
                <ul className="space-y-1">
                  {reminders.map((item) => (
                    <li key={item.id}>
                      <Link
                        to="/financeiro/transacoes"
                        onClick={() => setOpen(false)}
                        className="flex items-start justify-between gap-3 rounded-xl px-3 py-2.5 transition hover:bg-mist/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-snow">{item.description}</p>
                          <p className="mt-0.5 text-[11px] uppercase tracking-wide text-fog">
                            {item.type === 'expense' ? 'A pagar' : 'A receber'}
                          </p>
                        </div>
                        <p
                          className={`shrink-0 text-sm font-semibold ${
                            item.type === 'expense' ? 'money-expense' : 'money-income'
                          }`}
                        >
                          {formatCurrency(Number(item.amount))}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {permission !== 'granted' && (
              <div className="border-t border-line-soft px-4 py-3">
                <button
                  type="button"
                  onClick={() => void requestPermission()}
                  className="w-full rounded-xl bg-sky/90 px-3 py-2.5 text-sm font-semibold text-ink transition hover:bg-baby"
                >
                  Ativar alertas com som
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

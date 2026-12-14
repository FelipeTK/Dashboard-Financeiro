import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { playNotificationChime } from '../lib/notificationSound'
import {
  listDueRemindersForToday,
  type DueReminder,
} from '../services/financeApi'

const STORAGE_KEY = 'prisma-due-notified'

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function readNotifiedIds() {
  try {
    const raw = sessionStorage.getItem(`${STORAGE_KEY}:${todayKey()}`)
    if (!raw) return new Set<string>()
    return new Set(JSON.parse(raw) as string[])
  } catch {
    return new Set<string>()
  }
}

function writeNotifiedIds(ids: Set<string>) {
  sessionStorage.setItem(`${STORAGE_KEY}:${todayKey()}`, JSON.stringify([...ids]))
}

function formatMoney(amount: number) {
  return amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

async function showBrowserNotification(reminders: DueReminder[]) {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return

  const pay = reminders.filter((item) => item.type === 'expense')
  const receive = reminders.filter((item) => item.type === 'income')

  const parts: string[] = []
  if (pay.length) parts.push(`${pay.length} a pagar`)
  if (receive.length) parts.push(`${receive.length} a receber`)

  const body =
    reminders.length === 1
      ? `${reminders[0].type === 'expense' ? 'Pagar' : 'Receber'}: ${reminders[0].description} (${formatMoney(Number(reminders[0].amount))})`
      : `Hoje você tem ${parts.join(' e ')}.`

  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    if (registration?.showNotification) {
      await registration.showNotification('Prisma Nexus — lembretes do dia', {
        body,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: `prisma-due-${todayKey()}`,
      })
      return
    }
  } catch {
    // fallback below
  }

  new Notification('Prisma Nexus — lembretes do dia', {
    body,
    icon: '/icons/icon-192.png',
    tag: `prisma-due-${todayKey()}`,
  })
}

export function useDueReminders() {
  const { user, configured } = useAuth()
  const [reminders, setReminders] = useState<DueReminder[]>([])
  const [loading, setLoading] = useState(false)
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default',
  )
  const armedRef = useRef(false)

  const refresh = useCallback(async () => {
    if (!configured || !user) {
      setReminders([])
      return [] as DueReminder[]
    }

    setLoading(true)
    try {
      const rows = await listDueRemindersForToday()
      setReminders(rows)
      return rows
    } catch {
      setReminders([])
      return [] as DueReminder[]
    } finally {
      setLoading(false)
    }
  }, [configured, user])

  const notifyNew = useCallback(async (rows: DueReminder[]) => {
    if (!rows.length) return

    const notified = readNotifiedIds()
    const fresh = rows.filter((row) => !notified.has(row.id))
    if (!fresh.length) return

    fresh.forEach((row) => notified.add(row.id))
    writeNotifiedIds(notified)

    await playNotificationChime()
    await showBrowserNotification(fresh)
  }, [])

  const requestPermission = useCallback(async () => {
    if (typeof Notification === 'undefined') return 'denied' as NotificationPermission
    const next = await Notification.requestPermission()
    setPermission(next)
    armedRef.current = true
    const rows = await refresh()
    if (next === 'granted') await notifyNew(rows)
    return next
  }, [notifyNew, refresh])

  useEffect(() => {
    if (!configured || !user) return

    let cancelled = false

    const run = async () => {
      const rows = await refresh()
      if (cancelled) return
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        await notifyNew(rows)
      }
    }

    void run()

    const interval = window.setInterval(() => {
      void run()
    }, 5 * 60 * 1000)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void run()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelled = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [configured, user, refresh, notifyNew])

  const summary = useMemo(() => {
    const pay = reminders.filter((item) => item.type === 'expense')
    const receive = reminders.filter((item) => item.type === 'income')
    return {
      payCount: pay.length,
      receiveCount: receive.length,
      total: reminders.length,
    }
  }, [reminders])

  return {
    reminders,
    loading,
    permission,
    summary,
    refresh,
    requestPermission,
  }
}

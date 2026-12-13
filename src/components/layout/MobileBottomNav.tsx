import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronRight,
  LayoutDashboard,
  MoreHorizontal,
  Target,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { APP_SETTINGS_ITEM, NAV_ITEMS, type NavItem } from '../../config/navigation'

type TabDef = {
  id: string
  label: string
  path?: string
  icon: LucideIcon
  match?: (pathname: string) => boolean
  action?: 'more'
}

const TABS: TabDef[] = [
  {
    id: 'visao-geral',
    label: 'Visão geral',
    path: '/financeiro/visao-geral',
    icon: LayoutDashboard,
    match: (pathname) =>
      pathname === '/' ||
      pathname === '/financeiro' ||
      pathname === '/financeiro/visao-geral',
  },
  {
    id: 'transacoes',
    label: 'Transações',
    path: '/financeiro/transacoes',
    icon: ArrowLeftRight,
    match: (pathname) => pathname.startsWith('/financeiro/transacoes'),
  },
  {
    id: 'planejamento',
    label: 'Planejamento',
    path: '/planejamento/objetivos',
    icon: Target,
    match: (pathname) => pathname.startsWith('/planejamento'),
  },
  {
    id: 'mais',
    label: 'Mais',
    icon: MoreHorizontal,
    action: 'more',
  },
]

function isItemActive(pathname: string, item: NavItem) {
  if (item.children?.length) {
    return pathname === item.path || pathname.startsWith(`${item.path}/`)
  }
  return item.path === '/' ? pathname === '/' : pathname === item.path || pathname.startsWith(`${item.path}/`)
}

export function MobileBottomNav() {
  const location = useLocation()
  const navigate = useNavigate()
  const [moreOpen, setMoreOpen] = useState(false)
  const [activeSection, setActiveSection] = useState<NavItem | null>(null)

  const mainTopics = useMemo(() => {
    return [...NAV_ITEMS, APP_SETTINGS_ITEM]
  }, [])

  const closeMore = () => {
    setMoreOpen(false)
    setActiveSection(null)
  }

  const openMore = () => {
    setActiveSection(null)
    setMoreOpen(true)
  }

  const visibleItems = activeSection?.children?.length ? activeSection.children : mainTopics
  const title = activeSection ? activeSection.label : 'Mais opções'

  return (
    <>
      <nav className="mobile-tabbar z-40 shrink-0 border-t border-line-soft bg-surface lg:hidden">
        <div className="grid h-16 grid-cols-4 px-1">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const active = tab.match?.(location.pathname) ?? false

            if (tab.action === 'more') {
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={openMore}
                  className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-medium transition touch-manipulation ${
                    moreOpen ? 'text-sky' : 'text-fog'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      moreOpen ? 'bg-sky/15 text-sky' : ''
                    }`}
                  >
                    <Icon size={20} strokeWidth={moreOpen ? 2.25 : 1.85} />
                  </span>
                  {tab.label}
                </button>
              )
            }

            return (
              <NavLink
                key={tab.id}
                to={tab.path!}
                end={tab.path === '/'}
                onClick={closeMore}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-medium transition touch-manipulation ${
                  active ? 'text-sky' : 'text-fog'
                }`}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    active ? 'bg-sky/15 text-sky' : ''
                  }`}
                >
                  <Icon size={20} strokeWidth={active ? 2.25 : 1.85} />
                </span>
                {tab.label}
              </NavLink>
            )
          })}
        </div>
      </nav>

      <AnimatePresence>
        {moreOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Fechar mais opções"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeMore}
              className="fixed inset-0 z-40 bg-void/70 lg:hidden"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 34 }}
              className="fixed inset-x-0 bottom-0 z-50 max-h-[78dvh] overflow-hidden rounded-t-3xl border border-line-soft bg-surface shadow-2xl lg:hidden"
            >
              <div className="flex items-center justify-between gap-2 border-b border-line-soft px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  {activeSection && (
                    <button
                      type="button"
                      onClick={() => setActiveSection(null)}
                      className="rounded-xl p-2 text-fog transition hover:bg-mist/50 hover:text-snow"
                      aria-label="Voltar"
                    >
                      <ArrowLeft size={18} />
                    </button>
                  )}
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-lg font-bold text-snow">{title}</h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeMore}
                  className="rounded-xl p-2 text-fog transition hover:bg-mist/50 hover:text-snow"
                  aria-label="Fechar"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="overflow-y-auto px-3 py-3 pb-[max(1rem,env(safe-area-inset-bottom))] scrollbar-thin">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeSection?.id ?? 'root'}
                    initial={{ opacity: 0, x: activeSection ? 16 : -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: activeSection ? -16 : 16 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-1.5"
                  >
                    {visibleItems.map((item) => {
                      const Icon = item.icon
                      const hasChildren = Boolean(item.children?.length)
                      const active = isItemActive(location.pathname, item)

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (hasChildren) {
                              setActiveSection(item)
                              return
                            }
                            closeMore()
                            navigate(item.path)
                          }}
                          className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition touch-manipulation ${
                            active
                              ? 'border-sky/40 bg-sky/15 text-sky'
                              : 'border-line-soft bg-elevated/40 text-fog hover:border-sky/30 hover:text-snow'
                          }`}
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              active ? 'bg-sky/20' : 'bg-panel'
                            }`}
                          >
                            <Icon size={18} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-snow">
                              {item.label}
                            </span>
                            {hasChildren && (
                              <span className="mt-0.5 block text-xs text-fog">
                                {item.children!.length} opções
                              </span>
                            )}
                          </span>
                          {hasChildren ? (
                            <ChevronRight size={16} className="shrink-0 text-fog" />
                          ) : null}
                        </button>
                      )
                    })}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}

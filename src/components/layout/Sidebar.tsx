import { AnimatePresence, motion } from 'framer-motion'
import { Menu, PanelLeftClose, Settings, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { APP_SHORT_NAME, APP_SUBTITLE } from '../../config/brand'
import { BrandMark } from '../brand/BrandMark'
import { NAV_ITEMS } from '../../config/navigation'
import { useSidebar } from '../../context/SidebarContext'
import { SidebarNavItem } from './SidebarNavItem'

type SidebarProps = {
  variant?: 'desktop' | 'mobile'
}

export function Sidebar({ variant = 'desktop' }: SidebarProps) {
  const { collapsed, toggleCollapsed, closeMobile } = useSidebar()
  const isMobile = variant === 'mobile'
  const isCollapsed = isMobile ? false : collapsed

  return (
    <motion.aside
      initial={false}
      animate={isMobile ? { width: '100%' } : { width: isCollapsed ? 84 : 260 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
      className={`relative z-40 flex h-full min-h-0 w-full flex-col overflow-hidden border-r border-line-soft ${
        isMobile ? 'bg-panel' : 'bg-panel/90 backdrop-blur-xl'
      }`}
    >
      {!isMobile && (
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(126,184,255,0.12),transparent_55%)]" />
      )}

      <div
        className={`relative flex h-16 shrink-0 items-center px-4 ${
          isCollapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {isCollapsed && !isMobile ? (
          <button
            type="button"
            onClick={toggleCollapsed}
            className="rounded-xl transition hover:opacity-90 active:scale-95"
            aria-label="Expandir menu"
          >
            <BrandMark size="md" />
          </button>
        ) : (
          <div className="flex min-w-0 items-center gap-3">
            <motion.div layout className="shrink-0">
              <BrandMark size="md" />
            </motion.div>

            <AnimatePresence initial={false}>
              {!isCollapsed && (
                <motion.div
                  key="brand"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.2 }}
                  className="min-w-0"
                >
                  <p className="truncate font-display text-sm font-bold tracking-wide text-snow">
                    {APP_SHORT_NAME}
                  </p>
                  <p className="truncate text-[11px] font-medium uppercase tracking-[0.18em] text-fog">
                    {APP_SUBTITLE}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={closeMobile}
            className="rounded-lg p-2 text-fog transition hover:bg-mist/60 hover:text-snow"
            aria-label="Fechar menu"
          >
            <X size={18} />
          </button>
        ) : (
          !isCollapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="shrink-0 rounded-lg p-2 text-fog transition hover:bg-mist/60 hover:text-sky"
              aria-label="Retrair menu"
            >
              <PanelLeftClose size={18} />
            </button>
          )
        )}
      </div>

      <nav className="relative mt-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-3 pb-4 scrollbar-thin">
        <p
          className={`mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-fog/70 ${
            isCollapsed ? 'text-center' : ''
          }`}
        >
          {isCollapsed ? '···' : 'Menu'}
        </p>

        {NAV_ITEMS.map((item, index) => (
          <SidebarNavItem
            key={item.id}
            item={item}
            index={index}
            isCollapsed={isCollapsed}
            isMobile={isMobile}
          />
        ))}
      </nav>

      <div className="relative shrink-0 border-t border-line-soft p-3">
        <NavLink
          to="/configuracoes"
          onClick={isMobile ? closeMobile : undefined}
          className="group relative block"
        >
          {({ isActive }) => (
            <div
              className={`relative flex min-h-11 items-center gap-3 overflow-hidden rounded-xl px-3 py-3 transition-colors ${
                isActive ? 'bg-sky/15 text-baby' : 'text-fog hover:bg-mist/50 hover:text-cloud'
              } ${isCollapsed ? 'justify-center px-0' : ''}`}
            >
              {isActive && (
                <motion.span
                  layoutId={isMobile ? 'nav-settings-mobile' : 'nav-settings'}
                  className="absolute inset-0 rounded-xl border border-sky/25 bg-gradient-to-r from-sky/20 via-sky/10 to-transparent"
                  transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                />
              )}

              <span
                className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition ${
                  isActive
                    ? 'bg-sky/20 text-baby'
                    : 'bg-elevated/80 text-fog group-hover:text-sky'
                }`}
              >
                <Settings size={18} strokeWidth={isActive ? 2.25 : 1.75} />
              </span>

              <AnimatePresence initial={false}>
                {!isCollapsed && (
                  <motion.span
                    key="settings-label"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    className="relative z-10 truncate text-sm font-medium tracking-wide"
                  >
                    Configurações
                  </motion.span>
                )}
              </AnimatePresence>

              {isCollapsed && (
                <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs font-medium text-snow opacity-0 shadow-xl transition group-hover:opacity-100 lg:block">
                  Configurações
                </span>
              )}
            </div>
          )}
        </NavLink>
      </div>
    </motion.aside>
  )
}

export function MobileMenuButton() {
  const { toggleMobile } = useSidebar()

  return (
    <button
      type="button"
      onClick={toggleMobile}
      className="rounded-xl border border-line-soft bg-elevated/70 p-2.5 text-fog transition hover:border-sky/30 hover:text-sky lg:hidden"
      aria-label="Abrir menu"
    >
      <Menu size={18} />
    </button>
  )
}

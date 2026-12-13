import { AnimatePresence, motion } from 'framer-motion'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { COMPANY_LEGAL_NAME } from '../../config/brand'
import { Header } from './Header'
import { MobileBottomNav } from './MobileBottomNav'
import { Sidebar } from './Sidebar'

export function AppShell() {
  const location = useLocation()

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-surface text-snow lg:flex-row lg:bg-ink">
      <div className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block" aria-hidden>
        <div className="absolute -left-24 -top-28 h-80 w-80 rounded-full bg-sky/20 blur-3xl animate-aurora" />
        <div
          className="absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-cobalt/25 blur-3xl animate-aurora"
          style={{ animationDelay: '-6s' }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--color-line)_55%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--color-line)_55%,transparent)_1px,transparent_1px)] bg-[size:48px_48px] opacity-35" />
      </div>

      <div className="relative z-20 hidden h-full lg:block">
        <Sidebar variant="desktop" />
      </div>

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Header />

        <main className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain bg-ink scrollbar-thin max-lg:pb-[calc(4rem+env(safe-area-inset-bottom,0px)+3px)] max-lg:pt-[calc(3.5rem+env(safe-area-inset-top,0px))]">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto flex min-h-full w-full max-w-6xl flex-col overflow-x-hidden px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8"
            >
              <div className="flex min-h-0 flex-1 flex-col pb-8 lg:pb-10">
                <Outlet />
              </div>
              <footer className="mt-auto hidden border-t border-line-soft pb-8 pt-6 lg:block">
                <p className="text-center text-xs text-fog">
                  © {new Date().getFullYear()} {COMPANY_LEGAL_NAME}. Todos os direitos
                  reservados.
                </p>
                <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs text-fog">
                  <Link to="/termos" className="transition hover:text-sky">
                    Termos de Uso
                  </Link>
                  <span aria-hidden className="text-line">
                    ·
                  </span>
                  <Link to="/privacidade" className="transition hover:text-sky">
                    Política de Privacidade
                  </Link>
                </p>
              </footer>
            </motion.div>
          </AnimatePresence>
        </main>

        <MobileBottomNav />
      </div>
    </div>
  )
}

import { AnimatePresence, motion } from 'framer-motion'
import { CornerDownLeft, Search, X } from 'lucide-react'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { searchNavItems, type FlatNavItem } from '../../config/navigation'

function useIsDesktopSearch(minWidth = 1024) {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(`(min-width: ${minWidth}px)`).matches : true,
  )

  useEffect(() => {
    const media = window.matchMedia(`(min-width: ${minWidth}px)`)
    const onChange = () => setDesktop(media.matches)
    onChange()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [minWidth])

  return desktop
}

export function SearchBar() {
  const navigate = useNavigate()
  const desktop = useIsDesktopSearch()
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  const results = useMemo(() => searchNavItems(query), [query])
  const panelOpen = desktop ? open : mobileOpen

  useEffect(() => {
    setActiveIndex(0)
  }, [query, panelOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (desktop) {
          inputRef.current?.focus()
          setOpen(true)
        } else {
          setMobileOpen(true)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [desktop])

  useEffect(() => {
    if (!desktop || !open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [desktop, open])

  useEffect(() => {
    if (!mobileOpen) return
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.clearTimeout(timer)
      document.body.style.overflow = previousOverflow
    }
  }, [mobileOpen])

  const closeMobile = () => {
    setMobileOpen(false)
    setQuery('')
    setOpen(false)
  }

  const goTo = (item: FlatNavItem) => {
    navigate(item.path)
    setQuery('')
    setOpen(false)
    setMobileOpen(false)
    inputRef.current?.blur()
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!panelOpen && event.key !== 'Escape') {
      if (desktop) setOpen(true)
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(results.length - 1, 0)))
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((prev) => Math.max(prev - 1, 0))
    }
    if (event.key === 'Enter' && results[activeIndex]) {
      event.preventDefault()
      goTo(results[activeIndex])
    }
    if (event.key === 'Escape') {
      if (desktop) {
        setOpen(false)
        setQuery('')
        inputRef.current?.blur()
      } else {
        closeMobile()
      }
    }
  }

  const resultsList = (
    <ul className="max-h-64 overflow-auto p-2 scrollbar-thin">
      {results.length === 0 && (
        <li className="px-3 py-6 text-center text-sm text-fog">Nenhum menu encontrado</li>
      )}

      {results.map((item, index) => {
        const Icon = item.icon
        const active = index === activeIndex
        return (
          <li key={item.id}>
            <button
              type="button"
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => goTo(item)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                active ? 'bg-sky/15 text-baby' : 'text-cloud hover:bg-mist/40'
              }`}
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  active ? 'bg-sky/20 text-baby' : 'bg-elevated text-fog'
                }`}
              >
                <Icon size={16} />
              </span>
              <span className="flex-1">
                <span className="block text-sm font-medium">{item.label}</span>
                <span className="block text-xs text-fog">
                  {item.parentLabel ? `${item.parentLabel} · ${item.path}` : item.path}
                </span>
              </span>
              {active && <CornerDownLeft size={14} className="text-sky" />}
            </button>
          </li>
        )
      })}
    </ul>
  )

  if (!desktop) {
    return (
      <>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-xl border border-line-soft bg-elevated/60 p-2.5 text-fog transition hover:border-sky/30 hover:text-sky touch-manipulation"
          aria-label="Buscar"
        >
          <Search size={16} />
        </button>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              className="fixed inset-0 z-[120] flex flex-col bg-ink/40 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <button
                type="button"
                aria-label="Fechar busca"
                className="absolute inset-0"
                onClick={closeMobile}
              />
              <motion.div
                initial={{ y: -18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -12, opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="relative z-10 border-b border-line-soft bg-surface px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] shadow-xl"
              >
                <div className="flex items-center gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-sky/40 bg-elevated px-3 glow-sky">
                    <Search size={16} className="shrink-0 text-sky" />
                    <input
                      ref={inputRef}
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      onKeyDown={onKeyDown}
                      placeholder="Buscar menus..."
                      aria-label="Buscar itens de menu"
                      className="h-11 w-full bg-transparent text-base text-snow placeholder:text-fog/70 outline-none"
                    />
                    {query ? (
                      <button
                        type="button"
                        onClick={() => {
                          setQuery('')
                          inputRef.current?.focus()
                        }}
                        className="rounded-md p-1 text-fog transition hover:bg-mist/70 hover:text-snow"
                        aria-label="Limpar busca"
                      >
                        <X size={14} />
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={closeMobile}
                    className="shrink-0 rounded-xl px-3 py-2.5 text-sm font-medium text-fog transition hover:text-snow"
                  >
                    Cancelar
                  </button>
                </div>

                <div className="mt-3 overflow-hidden rounded-2xl border border-line-soft bg-panel">
                  <div className="border-b border-line-soft px-3 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-fog">
                    Navegação rápida
                  </div>
                  {resultsList}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    )
  }

  return (
    <div ref={containerRef} className="relative w-full max-w-sm">
      <motion.div
        layout
        className={`group relative flex items-center gap-2 rounded-xl border bg-elevated/70 px-3 transition-all ${
          open ? 'border-sky/40 glow-sky' : 'border-line-soft hover:border-line'
        }`}
      >
        <Search
          size={16}
          className={`shrink-0 transition ${open ? 'text-sky' : 'text-fog group-hover:text-cloud'}`}
        />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Buscar menus..."
          aria-label="Buscar itens de menu"
          className="h-10 w-full bg-transparent text-sm text-snow placeholder:text-fog/70 outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              inputRef.current?.focus()
            }}
            className="rounded-md p-1 text-fog transition hover:bg-mist/70 hover:text-snow"
            aria-label="Limpar busca"
          >
            <X size={14} />
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-line-soft bg-panel px-1.5 py-0.5 text-[10px] font-medium text-fog sm:inline">
            ⌘K
          </kbd>
        )}
      </motion.div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute right-0 top-[calc(100%+0.6rem)] z-50 w-[min(100vw-2rem,22rem)] overflow-hidden rounded-2xl border border-line bg-surface/95 shadow-2xl shadow-void/50 backdrop-blur-xl"
          >
            <div className="border-b border-line-soft px-3 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-fog">
              Navegação rápida
            </div>
            {resultsList}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type FormModalProps = {
  open: boolean
  onClose: () => void
  title: string
  eyebrow?: string
  children: ReactNode
  maxWidthClassName?: string
}

export function FormModal({
  open,
  onClose,
  title,
  eyebrow = 'Cadastro',
  children,
  maxWidthClassName = 'max-w-2xl',
}: FormModalProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [open, onClose])

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[200] flex h-[100dvh] w-screen items-end justify-center bg-void/75 p-3 backdrop-blur-sm sm:items-center sm:p-4"
          style={{ top: 0, left: 0, right: 0, bottom: 0 }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
            className={`flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl ${maxWidthClassName}`}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-line-soft px-5 py-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-sky">
                  {eyebrow}
                </p>
                <h2 className="font-display text-xl font-bold text-snow">{title}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-2 text-fog transition hover:bg-mist/60 hover:text-snow"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>
            <div className="overflow-y-auto p-5 scrollbar-thin">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

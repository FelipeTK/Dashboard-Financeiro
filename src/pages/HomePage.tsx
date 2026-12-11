import { motion } from 'framer-motion'
import { APP_NAME } from '../config/brand'
import { useAuth } from '../context/AuthContext'

export function HomePage() {
  const { profile, user } = useAuth()
  const rawName = profile?.full_name || user?.email?.split('@')[0] || 'usuário'
  const displayName = rawName.trim().split(/\s+/)[0] || 'usuário'

  return (
    <section className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden py-10 text-center">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute left-1/2 top-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky/10 blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 22 }}
        className="relative max-w-full px-2"
      >
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="relative mb-4 text-[11px] font-medium uppercase tracking-[0.22em] text-sky"
        >
          {APP_NAME}
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, duration: 0.5 }}
          className="relative font-display text-4xl font-semibold tracking-[-0.03em] sm:text-5xl md:text-6xl"
        >
          <span className="text-gradient">Bem-vindo(a), {displayName}</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.32 }}
          className="relative mx-auto mt-5 max-w-md text-sm leading-relaxed text-fog sm:text-base"
        >
          <span className="lg:hidden">
            Use a barra inferior ou a busca para navegar pela plataforma.
          </span>
          <span className="hidden lg:inline">
            Use o menu lateral ou a busca no topo para navegar pelas interfaces da plataforma.
          </span>
        </motion.p>

        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.45, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto mt-8 h-px w-40 origin-center bg-gradient-to-r from-transparent via-sky to-transparent"
        />
      </motion.div>
    </section>
  )
}

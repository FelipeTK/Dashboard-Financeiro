import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BrandMark } from '../../components/brand/BrandMark'
import { APP_NAME } from '../../config/brand'
import { useAuth } from '../../context/AuthContext'

type Section = {
  title: string
  paragraphs: string[]
}

type LegalDocumentPageProps = {
  title: string
  updatedAt: string
  intro: string
  sections: Section[]
}

export function LegalDocumentPage({
  title,
  updatedAt,
  intro,
  sections,
}: LegalDocumentPageProps) {
  const { user } = useAuth()
  const backTo = user ? '/configuracoes' : '/auth'
  const backLabel = user ? 'Voltar às configurações' : 'Voltar ao login'

  return (
    <div className="min-h-dvh bg-ink px-4 py-8 sm:px-6">
      <div
        className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,color-mix(in_srgb,var(--color-line)_40%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_srgb,var(--color-line)_40%,transparent)_1px,transparent_1px)] bg-[size:48px_48px] opacity-15"
        aria-hidden
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative mx-auto w-full max-w-3xl"
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <BrandMark size="md" showWordmark stacked className="[&_img]:shadow-none" />
          <Link
            to={backTo}
            className="inline-flex items-center gap-2 rounded-xl border border-line-soft bg-surface px-3 py-2 text-sm text-fog transition hover:border-sky/40 hover:text-snow"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>
        </div>

        <article className="rounded-3xl border border-line-soft bg-surface p-6 shadow-xl shadow-black/10 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky">{APP_NAME}</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-snow sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-fog">Última atualização: {updatedAt}</p>
          <p className="mt-6 text-sm leading-relaxed text-cloud">{intro}</p>

          <div className="mt-8 space-y-8">
            {sections.map((section, index) => (
              <section key={section.title}>
                <h2 className="font-display text-lg font-semibold text-snow">
                  {index + 1}. {section.title}
                </h2>
                <div className="mt-3 space-y-3">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph} className="text-sm leading-relaxed text-fog">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </article>
      </motion.div>
    </div>
  )
}

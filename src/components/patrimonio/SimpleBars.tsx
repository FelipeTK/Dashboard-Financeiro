import { motion } from 'framer-motion'
import { formatCurrency } from '../../lib/format'

type Point = {
  label: string
  value: number
  secondary?: number
}

export function SimpleBars({
  title,
  points,
  tone = 'sky',
}: {
  title: string
  points: Point[]
  tone?: 'sky' | 'emerald' | 'amber'
}) {
  const max = Math.max(1, ...points.map((point) => Math.max(point.value, point.secondary ?? 0)))
  const toneClass =
    tone === 'emerald' ? 'bg-emerald-400' : tone === 'amber' ? 'bg-amber-400' : 'bg-sky'

  return (
    <div className="rounded-2xl border border-line-soft bg-elevated/40 p-4">
      <p className="mb-4 text-sm font-medium text-snow">{title}</p>
      {points.length === 0 ? (
        <p className="text-sm text-fog">Sem dados suficientes ainda.</p>
      ) : (
        <div className="space-y-3">
          {points.map((point) => (
            <div key={point.label}>
              <div className="mb-1 flex justify-between gap-2 text-xs">
                <span className="text-fog">{point.label}</span>
                <span className="text-cloud">{formatCurrency(point.value)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-mist/70">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(point.value / max) * 100}%` }}
                  className={`h-full rounded-full ${toneClass}`}
                />
              </div>
              {point.secondary !== undefined && (
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-mist/50">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(point.secondary / max) * 100}%` }}
                    className="h-full rounded-full bg-rose-300/80"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

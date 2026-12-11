import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import {
  FrequencyPeriodSelect,
  type FrequencyPreset,
} from './FrequencyPeriodSelect'
import { LoadingState } from '../ui/LoadingState'
import { useAsyncData } from '../../hooks/useAsyncData'
import { formatCurrency } from '../../lib/format'
import { periodRange, type FinancePeriod } from '../../lib/period'
import { getSpendingFrequency, type SpendingFrequencyItem } from '../../services/financeApi'

type SpendingFrequencyChartProps = {
  period: FinancePeriod
}

function toISODate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function rangeForPreset(preset: Exclude<FrequencyPreset, 'custom'>) {
  const end = new Date()
  end.setHours(12, 0, 0, 0)
  const start = new Date(end)
  if (preset === '7d') start.setDate(start.getDate() - 6)
  if (preset === '30d') start.setDate(start.getDate() - 29)
  if (preset === '1y') start.setFullYear(start.getFullYear() - 1)
  return { start: toISODate(start), end: toISODate(end) }
}

function daysBetweenInclusive(startISO: string, endISO: string) {
  const start = new Date(`${startISO}T12:00:00`)
  const end = new Date(`${endISO}T12:00:00`)
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1
}

function granularityLabel(start: string, end: string) {
  const span = daysBetweenInclusive(start, end)
  if (span <= 45) return 'Dias com lançamento'
  if (span <= 180) return 'Semanas com lançamento'
  return 'Meses com lançamento'
}

function pickAxisLabels(items: SpendingFrequencyItem[], maxLabels = 6) {
  if (items.length <= maxLabels) return items.map((item) => item.key)
  const labels = new Set<string>()
  const last = items.length - 1
  for (let i = 0; i < maxLabels; i += 1) {
    const index = Math.round((i * last) / (maxLabels - 1))
    labels.add(items[index].key)
  }
  return [...labels]
}

function niceAxisMax(value: number) {
  if (value <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const normalized = value / magnitude
  const nice =
    normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return nice * magnitude
}

function compactAxisLabel(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}k`
  return String(Math.round(value))
}

function SpendingFrequencyLineChart({ items }: { items: SpendingFrequencyItem[] }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const [mouse, setMouse] = useState({ x: 0, y: 0 })
  const width = 640
  const height = 220
  const padding = { top: 16, right: 16, bottom: 36, left: 48 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom

  const maxAmount = niceAxisMax(Math.max(1, ...items.map((item) => item.amount)))
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    ratio,
    value: maxAmount * ratio,
    y: padding.top + chartHeight * (1 - ratio),
  }))
  const axisKeys = pickAxisLabels(items)

  const points = items.map((item, index) => {
    const x =
      items.length === 1
        ? padding.left + chartWidth / 2
        : padding.left + (index / (items.length - 1)) * chartWidth
    const y = padding.top + chartHeight - (item.amount / maxAmount) * chartHeight
    return { ...item, x, y }
  })

  const hovered = points.find((point) => point.key === hoveredKey) ?? null

  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ')

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padding.top + chartHeight).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padding.top + chartHeight).toFixed(1)} Z`
      : ''

  const updateMouse = (event: ReactMouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    setMouse({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    })
  }

  return (
    <div ref={containerRef} className="relative overflow-visible">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full"
        role="img"
        aria-label="Frequência de gastos"
        onMouseLeave={() => setHoveredKey(null)}
      >
        {yTicks.map((tick) => (
          <g key={tick.ratio}>
            <line
              x1={padding.left}
              x2={padding.left + chartWidth}
              y1={tick.y}
              y2={tick.y}
              stroke="currentColor"
              className="text-line-soft"
              strokeWidth={1}
            />
            <text
              x={padding.left - 8}
              y={tick.y + 3}
              textAnchor="end"
              className="fill-fog text-[10px]"
            >
              {compactAxisLabel(tick.value)}
            </text>
          </g>
        ))}

        {areaPath ? <path d={areaPath} fill="currentColor" className="text-rose-400/15" /> : null}

        {linePath ? (
          <path
            d={linePath}
            fill="none"
            stroke="currentColor"
            className="text-rose-400"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {points.map((point) => {
          const active = hoveredKey === point.key
          return (
            <g key={point.key}>
              <circle
                cx={point.x}
                cy={point.y}
                r={16}
                className="fill-transparent"
                onMouseEnter={(event) => {
                  setHoveredKey(point.key)
                  updateMouse(event)
                }}
                onMouseMove={updateMouse}
                onMouseLeave={() => setHoveredKey(null)}
                style={{ cursor: 'pointer' }}
              />
              <circle
                cx={point.x}
                cy={point.y}
                r={active ? 5.5 : 3.5}
                className={active ? 'fill-baby' : 'fill-rose-400'}
                pointerEvents="none"
              />
            </g>
          )
        })}

        {points
          .filter((point) => axisKeys.includes(point.key))
          .map((point) => (
            <text
              key={`label-${point.key}`}
              x={point.x}
              y={height - 10}
              textAnchor="middle"
              className="fill-fog text-[10px]"
            >
              {point.label}
            </text>
          ))}
      </svg>

      <AnimatePresence>
        {hovered ? (
          <div
            className="pointer-events-none absolute z-20"
            style={{
              left: mouse.x,
              top: mouse.y - 12,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <motion.div
              key={hovered.key}
              initial={{ opacity: 0, y: 10, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className="rounded-lg border border-line bg-surface px-2.5 py-1.5 shadow-xl shadow-void/30"
            >
              <p className="text-[11px] font-medium text-snow">{hovered.label}</p>
              <p className="text-xs font-semibold text-rose-300">
                {formatCurrency(hovered.amount)}
              </p>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

export function SpendingFrequencyChart({ period }: SpendingFrequencyChartProps) {
  const monthRange = periodRange(period)
  const [preset, setPreset] = useState<FrequencyPreset>('30d')
  const [customStart, setCustomStart] = useState(monthRange.start)
  const [customEnd, setCustomEnd] = useState(monthRange.end)

  const { start, end } = useMemo(() => {
    if (preset === 'custom') {
      return { start: customStart, end: customEnd }
    }
    return rangeForPreset(preset)
  }, [preset, customStart, customEnd])

  const rangeValid = Boolean(start && end && start <= end)
  const { data, loading, error } = useAsyncData(
    async () => {
      if (!rangeValid) return []
      return getSpendingFrequency(start, end)
    },
    [start, end, rangeValid],
  )
  const items = data ?? []

  const totalCount = items.reduce((sum, item) => sum + item.count, 0)
  const grain = rangeValid ? granularityLabel(start, end) : ''

  return (
    <div className="rounded-2xl border border-line-soft bg-elevated/40 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-snow">Frequência de gastos</h2>
          <p className="text-xs text-fog">
            {grain}
            {rangeValid ? ` · ${totalCount} lançamento${totalCount === 1 ? '' : 's'}` : ''}
          </p>
        </div>
        <div className="w-full min-w-[12rem] sm:w-52">
          <FrequencyPeriodSelect
            preset={preset}
            start={customStart}
            end={customEnd}
            onPresetChange={(next) => setPreset(next)}
            onCustomChange={({ start: nextStart, end: nextEnd }) => {
              setCustomStart(nextStart)
              setCustomEnd(nextEnd)
              setPreset('custom')
            }}
          />
        </div>
      </div>

      {!rangeValid ? (
        <p className="text-sm text-fog">Informe um período válido.</p>
      ) : loading ? (
        <LoadingState variant="inline" label="Atualizando gráfico" className="py-10 justify-center w-full" />
      ) : error ? (
        <p className="text-sm text-rose-300">{error}</p>
      ) : totalCount === 0 ? (
        <p className="text-sm text-fog">Sem despesas no período.</p>
      ) : (
        <SpendingFrequencyLineChart items={items} />
      )}
    </div>
  )
}

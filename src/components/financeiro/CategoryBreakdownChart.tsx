import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { formatCurrency } from '../../lib/format'
import type { CategoryBreakdownItem } from '../../services/financeApi'
import type { MoneyFlow } from '../../types/database'

type CategoryBreakdownChartProps = {
  income: CategoryBreakdownItem[]
  expense: CategoryBreakdownItem[]
}

type Slice = CategoryBreakdownItem & {
  startAngle: number
  endAngle: number
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const angle = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  }
}

function describeArc(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  startAngle: number,
  endAngle: number,
) {
  const sweep = Math.max(endAngle - startAngle, 0.001)

  // Arco de 360° (ex.: uma única receita) não renderiza em SVG — usa anel completo.
  if (sweep >= 359.9) {
    return [
      `M ${cx + outer} ${cy}`,
      `A ${outer} ${outer} 0 1 1 ${cx - outer} ${cy}`,
      `A ${outer} ${outer} 0 1 1 ${cx + outer} ${cy}`,
      `M ${cx + inner} ${cy}`,
      `A ${inner} ${inner} 0 1 0 ${cx - inner} ${cy}`,
      `A ${inner} ${inner} 0 1 0 ${cx + inner} ${cy}`,
      'Z',
    ].join(' ')
  }

  const largeArc = sweep > 180 ? 1 : 0
  const outerStart = polarToCartesian(cx, cy, outer, endAngle)
  const outerEnd = polarToCartesian(cx, cy, outer, startAngle)
  const innerStart = polarToCartesian(cx, cy, inner, startAngle)
  const innerEnd = polarToCartesian(cx, cy, inner, endAngle)

  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outer} ${outer} 0 ${largeArc} 0 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerStart.x} ${innerStart.y}`,
    `A ${inner} ${inner} 0 ${largeArc} 1 ${innerEnd.x} ${innerEnd.y}`,
    'Z',
  ].join(' ')
}

function sliceCentroid(cx: number, cy: number, radius: number, startAngle: number, endAngle: number) {
  const mid = (startAngle + endAngle) / 2
  return polarToCartesian(cx, cy, radius, mid)
}

export function CategoryBreakdownChart({ income, expense }: CategoryBreakdownChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [flow, setFlow] = useState<MoneyFlow>('expense')
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [mouse, setMouse] = useState({ x: 0, y: 0 })

  const items = flow === 'expense' ? expense : income
  const total = useMemo(
    () => items.reduce((sum, item) => sum + item.amount, 0),
    [items],
  )

  const slices = useMemo(() => {
    let cursor = 0
    return items.map((item) => {
      const startAngle = cursor
      const sweep = item.share * 360
      cursor += sweep
      return {
        ...item,
        startAngle,
        endAngle: startAngle + sweep,
      } satisfies Slice
    })
  }, [items])

  const hovered = slices.find((slice) => slice.categoryId === hoveredId) ?? null

  const size = 240
  const cx = size / 2
  const cy = size / 2
  const outerRadius = 92
  const innerRadius = 56

  const updateMouse = (event: ReactMouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    setMouse({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    })
  }

  return (
    <div className="rounded-2xl border border-line-soft bg-elevated/40 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-snow">Por categoria</h2>
          <p className="text-xs text-fog">Distribuição do mês selecionado</p>
        </div>
        <div className="inline-flex rounded-xl border border-line-soft bg-panel p-1">
          {(
            [
              { id: 'expense' as const, label: 'Despesas' },
              { id: 'income' as const, label: 'Receitas' },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                setFlow(option.id)
                setHoveredId(null)
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                flow === option.id ? 'bg-sky/20 text-baby' : 'text-fog hover:text-snow'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-fog">Sem lançamentos neste filtro.</p>
      ) : (
        <div ref={containerRef} className="relative flex justify-center overflow-visible py-2">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="h-56 w-56"
            role="img"
            aria-label="Distribuição por categoria"
            onMouseLeave={() => setHoveredId(null)}
          >
            {slices.map((slice, index) => {
              const active = hoveredId === slice.categoryId
              const dimmed = hoveredId !== null && !active
              const mid = sliceCentroid(
                cx,
                cy,
                (outerRadius + innerRadius) / 2,
                slice.startAngle,
                slice.endAngle,
              )
              const offsetX = active ? (mid.x - cx) * 0.12 : 0
              const offsetY = active ? (mid.y - cy) * 0.12 : 0

              return (
                <motion.path
                  key={`${flow}-${slice.categoryId}`}
                  d={describeArc(
                    cx,
                    cy,
                    outerRadius,
                    innerRadius,
                    slice.startAngle,
                    slice.endAngle,
                  )}
                  fill={slice.color}
                  fillRule="evenodd"
                  initial={{ opacity: 0, scale: 0.78 }}
                  animate={{
                    opacity: dimmed ? 0.28 : 1,
                    scale: active ? 1.05 : 1,
                    x: offsetX,
                    y: offsetY,
                  }}
                  transition={{
                    opacity: { duration: 0.18 },
                    scale: { type: 'spring', stiffness: 380, damping: 22 },
                    x: { type: 'spring', stiffness: 380, damping: 22 },
                    y: { type: 'spring', stiffness: 380, damping: 22 },
                    delay: index * 0.05,
                  }}
                  style={{ transformOrigin: `${cx}px ${cy}px`, cursor: 'pointer' }}
                  onMouseEnter={(event) => {
                    setHoveredId(slice.categoryId)
                    updateMouse(event)
                  }}
                  onMouseMove={updateMouse}
                  onMouseLeave={() => setHoveredId(null)}
                />
              )
            })}

            <circle cx={cx} cy={cy} r={innerRadius - 2} className="fill-elevated" />
            <text
              x={cx}
              y={cy - 6}
              textAnchor="middle"
              className="fill-fog text-[10px] uppercase tracking-wide"
            >
              Total
            </text>
            <text
              x={cx}
              y={cy + 12}
              textAnchor="middle"
              className="fill-snow text-[12px] font-semibold"
            >
              {formatCurrency(total)}
            </text>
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
                  key={hovered.categoryId}
                  initial={{ opacity: 0, y: 10, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                  className="min-w-[9.5rem] rounded-lg border border-line bg-surface px-2.5 py-1.5 shadow-xl shadow-void/30"
                >
                  <div className="mb-1 flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: hovered.color }}
                    />
                    <p className="truncate text-[11px] font-medium text-snow">{hovered.name}</p>
                  </div>
                  <p className="text-xs font-semibold text-baby">
                    {Math.round(hovered.share * 100)}%
                  </p>
                  <p className="text-xs font-semibold text-rose-300">
                    {formatCurrency(hovered.amount)}
                  </p>
                </motion.div>
              </div>
            ) : null}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
